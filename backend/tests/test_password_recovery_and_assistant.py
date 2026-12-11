import email as email_pkg
import json
import re
import socket
import threading
import uuid
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import List

import httpx
import pandas as pd
import pytest
from fastapi import HTTPException, Response
from pydantic import ValidationError
from starlette.requests import Request

from backend import config
from backend.database import SessionLocal, init_db
from backend.models.db_models import PasswordResetToken, User
from backend.routes.assistant import (
    assistant_status,
    chat_with_assistant,
    create_conversation,
    delete_conversation,
    get_conversation,
    list_conversations,
    rename_conversation,
)
from backend.routes.auth import (
    forgot_password,
    login,
    register,
    reset_password,
    validate_reset_token,
)
from backend.routes.datasets import upload_dataset
from backend.schemas import (
    AssistantChatRequest,
    AssistantConversationCreate,
    AssistantConversationUpdate,
    ForgotPasswordRequest,
    ResetPasswordRequest,
    UserLoginRequest,
    UserRegisterRequest,
)
from backend.services.assistant_tools import assistant_tools
from backend.services.auth_service import get_current_user
from backend.services.llm_service import llm_service
from backend.services.rate_limit_service import rate_limiter


def _run_coro(coro):
    try:
        coro.send(None)
    except StopIteration as exc:
        return exc.value
    raise RuntimeError("Coroutine yielded unexpectedly")


class _BytesUploadFile:
    def __init__(self, content: bytes, filename: str):
        self._content = content
        self.filename = filename

    async def read(self) -> bytes:
        return self._content


class _LocalSMTPSink:
    """Minimal RFC-5321 SMTP capture server on localhost for genuine SMTP delivery tests."""

    def __init__(self):
        self.messages: List[str] = []
        self.sock = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
        self.sock.bind(("127.0.0.1", 0))
        self.sock.listen(5)
        self.port = self.sock.getsockname()[1]
        self._stop = threading.Event()
        self._thread = threading.Thread(target=self._serve, daemon=True)
        self._thread.start()

    def _serve(self):
        self.sock.settimeout(0.2)
        while not self._stop.is_set():
            try:
                conn, _ = self.sock.accept()
            except socket.timeout:
                continue
            except OSError:
                break
            with conn:
                conn.sendall(b"220 localhost RetainlyTestSMTP\r\n")
                buf = b""
                in_data = False
                data_lines: List[bytes] = []
                while True:
                    chunk = conn.recv(4096)
                    if not chunk:
                        break
                    buf += chunk
                    while b"\r\n" in buf:
                        line, buf = buf.split(b"\r\n", 1)
                        if in_data:
                            if line == b".":
                                in_data = False
                                self.messages.append(b"\r\n".join(data_lines).decode("utf-8", errors="replace"))
                                data_lines = []
                                conn.sendall(b"250 OK\r\n")
                            else:
                                data_lines.append(line[1:] if line.startswith(b"..") else line)
                        else:
                            upper = line.upper()
                            if upper.startswith(b"EHLO") or upper.startswith(b"HELO"):
                                conn.sendall(b"250-localhost\r\n250 OK\r\n")
                            elif upper.startswith(b"MAIL FROM") or upper.startswith(b"RCPT TO"):
                                conn.sendall(b"250 OK\r\n")
                            elif upper == b"DATA":
                                in_data = True
                                conn.sendall(b"354 End data with <CR><LF>.<CR><LF>\r\n")
                            elif upper == b"QUIT":
                                conn.sendall(b"221 Bye\r\n")
                                break
                            else:
                                conn.sendall(b"250 OK\r\n")

    def close(self):
        self._stop.set()
        try:
            self.sock.close()
        except Exception:
            pass
        self._thread.join(timeout=2)


def _extract_reset_token_from_mime(raw_mime: str) -> str:
    msg = email_pkg.message_from_string(raw_mime)
    assert msg["Subject"] == "Reset Your Retainly Password"
    bodies = []
    for part in msg.walk():
        if part.get_content_type() in {"text/plain", "text/html"}:
            bodies.append(part.get_payload(decode=True).decode("utf-8", errors="replace"))
    combined = "\n".join(bodies)
    m = re.search(r"/reset-password\?token=([A-Za-z0-9_\-]+)", combined)
    assert m, "Expected reset-password link with token in email body"
    return m.group(1)


def _make_auth_request(token: str) -> Request:
    scope = {
        "type": "http",
        "method": "GET",
        "path": "/auth/me",
        "headers": [(b"authorization", f"Bearer {token}".encode("latin-1"))],
    }
    return Request(scope)


@pytest.fixture(scope="module")
def test_users():
    init_db()
    db = SessionLocal()
    uid = uuid.uuid4().hex[:8]
    u1 = register(
        UserRegisterRequest(
            full_name="Analyst Alpha",
            email=f"alpha_{uid}@example.com",
            password="Password123",
            confirm_password="Password123",
            accept_terms=True,
        ),
        response=Response(),
        db=db,
    )
    u2 = register(
        UserRegisterRequest(
            full_name="Analyst Beta",
            email=f"beta_{uid}@example.com",
            password="Password123",
            confirm_password="Password123",
            accept_terms=True,
        ),
        response=Response(),
        db=db,
    )
    yield db, u1, u2
    db.close()


def test_full_smtp_password_recovery_security_and_rate_limiting(test_users):
    db, u1_reg, _ = test_users
    user = u1_reg["user"]
    initial_jwt = u1_reg["access_token"]

    sink = _LocalSMTPSink()
    orig = {
        "EMAIL_PROVIDER": config.EMAIL_PROVIDER,
        "EMAIL_FROM_ADDRESS": config.EMAIL_FROM_ADDRESS,
        "SMTP_HOST": config.SMTP_HOST,
        "SMTP_PORT": config.SMTP_PORT,
        "SMTP_USERNAME": config.SMTP_USERNAME,
        "SMTP_PASSWORD": config.SMTP_PASSWORD,
        "SMTP_USE_TLS": config.SMTP_USE_TLS,
        "SMTP_USE_SSL": config.SMTP_USE_SSL,
        "RESEND_API_KEY": config.RESEND_API_KEY,
        "RATE_MAX": config.PASSWORD_RESET_RATE_LIMIT_MAX,
    }
    rate_limiter.reset("fp_")
    try:
        config.EMAIL_PROVIDER = "smtp"
        config.EMAIL_FROM_ADDRESS = "security@retainly.local"
        config.SMTP_HOST = "127.0.0.1"
        config.SMTP_PORT = sink.port
        config.SMTP_USERNAME = ""
        config.SMTP_PASSWORD = ""
        config.SMTP_USE_TLS = False
        config.SMTP_USE_SSL = False
        config.RESEND_API_KEY = ""
        config.PASSWORD_RESET_RATE_LIMIT_MAX = 4

        # 1. Registered email delivers genuine MIME email via SMTP
        res_reg = forgot_password(ForgotPasswordRequest(email=user.email), db=db)
        assert res_reg["email_dispatched"] is True
        assert "dev_reset_token" not in res_reg
        assert len(sink.messages) == 1
        token_1 = _extract_reset_token_from_mime(sink.messages[0])

        # 2. Unregistered email returns identical response without sending email (anti-enumeration)
        res_unreg = forgot_password(ForgotPasswordRequest(email="nobody_registered@example.com"), db=db)
        assert res_unreg == res_reg
        assert len(sink.messages) == 1

        # 3. Invalid email format rejected by schema
        with pytest.raises(ValidationError):
            ForgotPasswordRequest(email="not-an-email")

        # 4. Multiple reset requests invalidate earlier outstanding tokens
        forgot_password(ForgotPasswordRequest(email=user.email), db=db)
        assert len(sink.messages) == 2
        token_2 = _extract_reset_token_from_mime(sink.messages[1])
        assert token_1 != token_2

        with pytest.raises(HTTPException) as stale_exc:
            validate_reset_token(token=token_1, db=db)
        assert stale_exc.value.status_code == 400

        # 5. Latest link passes validation & invalid token is rejected
        assert validate_reset_token(token=token_2, db=db)["valid"] is True
        with pytest.raises(HTTPException) as bad_tok_exc:
            validate_reset_token(token="invalid_token_xyz_12345", db=db)
        assert bad_tok_exc.value.status_code == 400

        # 6. Password confirmation mismatch rejected
        with pytest.raises(HTTPException) as mismatch_exc:
            reset_password(
                ResetPasswordRequest(
                    token=token_2,
                    new_password="NewStrong123",
                    confirm_password="Different123",
                ),
                response=Response(),
                db=db,
            )
        assert mismatch_exc.value.status_code == 400

        # 7. Successful reset updates password, consumes token, revokes existing sessions
        ok = reset_password(
            ResetPasswordRequest(
                token=token_2,
                new_password="NewStrong987",
                confirm_password="NewStrong987",
            ),
            response=Response(),
            db=db,
        )
        assert "successfully updated" in ok["message"]

        # Pre-reset JWT rejected
        with pytest.raises(HTTPException) as old_sess:
            get_current_user(_make_auth_request(initial_jwt), db=db)
        assert old_sess.value.status_code == 401

        # Token reuse rejected
        with pytest.raises(HTTPException) as reuse_exc:
            reset_password(
                ResetPasswordRequest(
                    token=token_2,
                    new_password="AnotherPass111",
                    confirm_password="AnotherPass111",
                ),
                response=Response(),
                db=db,
            )
        assert reuse_exc.value.status_code == 400

        # Old password fails, new password succeeds
        with pytest.raises(HTTPException) as old_login_exc:
            login(UserLoginRequest(email=user.email, password="Password123"), response=Response(), db=db)
        assert old_login_exc.value.status_code == 401

        new_login = login(UserLoginRequest(email=user.email, password="NewStrong987"), response=Response(), db=db)
        assert new_login["user"].id == user.id

        # 8. Expired token rejection
        forgot_password(ForgotPasswordRequest(email=user.email), db=db)
        token_3 = _extract_reset_token_from_mime(sink.messages[2])
        latest_row = db.query(PasswordResetToken).filter(PasswordResetToken.user_id == user.id, PasswordResetToken.used == False).first()  # noqa: E712
        latest_row.expires_at = datetime.now(timezone.utc) - timedelta(minutes=5)
        db.commit()

        with pytest.raises(HTTPException) as exp_exc:
            reset_password(
                ResetPasswordRequest(
                    token=token_3,
                    new_password="ExpiredTest123",
                    confirm_password="ExpiredTest123",
                ),
                response=Response(),
                db=db,
            )
        assert exp_exc.value.status_code == 400

        # 9. Rate limit enforces 429 on rapid repeated calls
        forgot_password(ForgotPasswordRequest(email=user.email), db=db)
        with pytest.raises(HTTPException) as rl_exc:
            forgot_password(ForgotPasswordRequest(email=user.email), db=db)
        assert rl_exc.value.status_code == 429

        # 10. Provider failure (closed SMTP port) returns 503 and leaves no active token
        rate_limiter.reset("fp_")
        config.SMTP_PORT = 1
        with pytest.raises(HTTPException) as fail_exc:
            forgot_password(ForgotPasswordRequest(email=user.email), db=db)
        assert fail_exc.value.status_code == 503
        active_tokens = db.query(PasswordResetToken).filter(
            PasswordResetToken.user_id == user.id,
            PasswordResetToken.used == False,  # noqa: E712
        ).count()
        assert active_tokens == 0
    finally:
        sink.close()
        rate_limiter.reset("fp_")
        config.EMAIL_PROVIDER = orig["EMAIL_PROVIDER"]
        config.EMAIL_FROM_ADDRESS = orig["EMAIL_FROM_ADDRESS"]
        config.SMTP_HOST = orig["SMTP_HOST"]
        config.SMTP_PORT = orig["SMTP_PORT"]
        config.SMTP_USERNAME = orig["SMTP_USERNAME"]
        config.SMTP_PASSWORD = orig["SMTP_PASSWORD"]
        config.SMTP_USE_TLS = orig["SMTP_USE_TLS"]
        config.SMTP_USE_SSL = orig["SMTP_USE_SSL"]
        config.RESEND_API_KEY = orig["RESEND_API_KEY"]
        config.PASSWORD_RESET_RATE_LIMIT_MAX = orig["RATE_MAX"]


def test_ai_assistant_tools_ground_truth_and_multi_schema(test_users):
    db, u1_reg, u2_reg = test_users
    user1 = u1_reg["user"]
    user2 = u2_reg["user"]

    telco_path = Path(__file__).resolve().parent.parent.parent / "Data" / "customer_churn_cleaned.csv"
    df_telco = pd.read_csv(telco_path)
    up_telco = _BytesUploadFile(telco_path.read_bytes(), "telco_assistant_test.csv")
    ds1_id = _run_coro(upload_dataset(file=up_telco, name="Telco Ground Truth", db=db, current_user=user1))["dataset"]["id"]

    from backend.services.dataset_service import dataset_service
    ds1 = dataset_service.get_user_dataset(db, ds1_id, user1.id)

    # Verify exact Pandas ground truth calculations through assistant_tools
    rate_res, _ = assistant_tools.execute_tool("get_churn_rate", {}, db, ds1)
    expected_churned = int((df_telco["Churn"] == "Yes").sum())
    expected_rate = round((expected_churned / len(df_telco)) * 100, 2)
    assert rate_res["total_customers"] == 7043
    assert rate_res["churned_customers"] == expected_churned
    assert rate_res["churn_rate_pct"] == expected_rate

    contract_res, _ = assistant_tools.execute_tool("get_churn_by_segment", {"column": "Contract"}, db, ds1)
    assert contract_res["highest_churn_segment"]["segment"] == "Month-to-month"

    mc_res, _ = assistant_tools.execute_tool("get_numerical_comparison", {"column": "MonthlyCharges"}, db, ds1)
    expected_ch_mc = round(float(df_telco.loc[df_telco["Churn"] == "Yes", "MonthlyCharges"].mean()), 2)
    assert mc_res["churned"]["mean"] == expected_ch_mc

    tenure_cnt_res, _ = assistant_tools.execute_tool(
        "get_customer_counts",
        {"threshold_column": "tenure", "operator": "<", "threshold_value": 12},
        db,
        ds1,
    )
    assert tenure_cnt_res["matching_customers"] == int((df_telco["tenure"] < 12).sum())

    chart_res, chart_spec = assistant_tools.execute_tool(
        "generate_chart_data",
        {"chart_type": "grouped_bar", "x_column": "Contract", "metric": "churn_vs_retained"},
        db,
        ds1,
    )
    assert chart_res["chart_generated"] is True
    assert chart_spec["chart_type"] == "grouped_bar"
    assert len(chart_spec["data"]) == 3

    insights_res, _ = assistant_tools.execute_tool("get_business_insights", {"limit": 3}, db, ds1)
    assert len(insights_res["insights"]) == 3

    ml_res, _ = assistant_tools.execute_tool("get_model_prediction_summary", {}, db, ds1)
    assert ml_res["available"] is True
    assert ml_res["model_evaluation"]["evaluation_sample_count"] == 7043

    # Alternative schema CSV (different column names, incompatible with Telco ML)
    alt_csv = (
        "Customer_ID,Age,Subscription_Type,Monthly_Spending,Attrition_Status\n"
        "C1,28,Basic,29.5,Yes\n"
        "C2,41,Pro,79.0,No\n"
        "C3,33,Basic,35.0,Yes\n"
        "C4,52,Enterprise,199.0,No\n"
    ).encode("utf-8")
    ds2_id = _run_coro(
        upload_dataset(file=_BytesUploadFile(alt_csv, "saas_alt.csv"), name="Alt SaaS", db=db, current_user=user1)
    )["dataset"]["id"]
    ds2 = dataset_service.get_user_dataset(db, ds2_id, user1.id)
    snap2 = assistant_tools.get_context_snapshot(ds2)
    decls2 = {t["name"] for t in assistant_tools.get_tool_declarations(snap2)}
    assert snap2["has_churn_target"] is True
    assert "get_model_prediction_summary" not in decls2

    seg_alt, _ = assistant_tools.execute_tool("get_churn_by_segment", {"column": "Subscription_Type"}, db, ds2)
    assert seg_alt["highest_churn_segment"]["segment"] == "Basic"
    assert seg_alt["highest_churn_segment"]["churn_rate"] == 100.0

    # Dataset without churn target omits churn-rate tools cleanly
    nolabel_csv = "Account,Region,Seats\nA1,US,10\nA2,EU,25\n".encode("utf-8")
    ds3_id = _run_coro(
        upload_dataset(file=_BytesUploadFile(nolabel_csv, "nolabel.csv"), name="No Target", db=db, current_user=user1)
    )["dataset"]["id"]
    ds3 = dataset_service.get_user_dataset(db, ds3_id, user1.id)
    snap3 = assistant_tools.get_context_snapshot(ds3)
    decls3 = {t["name"] for t in assistant_tools.get_tool_declarations(snap3)}
    assert snap3["has_churn_target"] is False
    assert "get_churn_rate" not in decls3

    # Unconfigured LLM must fail clearly with 503 rather than faking responses
    orig_g, orig_o, orig_p = config.GEMINI_API_KEY, config.OPENAI_API_KEY, config.LLM_PROVIDER
    config.GEMINI_API_KEY = ""
    config.OPENAI_API_KEY = ""
    config.LLM_PROVIDER = "auto"
    try:
        st = assistant_status(dataset_id=ds1_id, db=db, current_user=user1)
        assert st["configured"] is False
        with pytest.raises(HTTPException) as no_llm_exc:
            chat_with_assistant(
                AssistantChatRequest(dataset_id=ds1_id, message="What is the churn rate?"),
                db=db,
                current_user=user1,
            )
        assert no_llm_exc.value.status_code == 503

        # Simulate real OpenAI/Gemini HTTP tool-calling protocol via httpx.MockTransport
        turn_counter = {"n": 0}

        def _mock_handler(request: httpx.Request) -> httpx.Response:
            turn_counter["n"] += 1
            if turn_counter["n"] == 1:
                return httpx.Response(
                    200,
                    json={
                        "choices": [{
                            "message": {
                                "role": "assistant",
                                "content": None,
                                "tool_calls": [
                                    {
                                        "id": "call_1",
                                        "type": "function",
                                        "function": {"name": "get_churn_rate", "arguments": "{}"},
                                    },
                                    {
                                        "id": "call_2",
                                        "type": "function",
                                        "function": {
                                            "name": "generate_chart_data",
                                            "arguments": json.dumps({
                                                "chart_type": "grouped_bar",
                                                "x_column": "Contract",
                                                "metric": "churn_vs_retained",
                                            }),
                                        },
                                    },
                                ],
                            }
                        }]
                    },
                )
            # Second HTTP round inspects actual tool outputs fed back to the LLM
            payload_sent = json.loads(request.content.decode("utf-8"))
            tool_msgs = [m for m in payload_sent["messages"] if m.get("role") == "tool"]
            tool_1_data = json.loads(tool_msgs[0]["content"])
            assert tool_1_data["churn_rate_pct"] == expected_rate
            return httpx.Response(
                200,
                json={
                    "choices": [{
                        "message": {
                            "role": "assistant",
                            "content": f"Direct answer: The observed churn rate is {tool_1_data['churn_rate_pct']}% across {tool_1_data['total_customers']} customers.",
                        }
                    }]
                },
            )

        config.LLM_PROVIDER = "openai"
        config.OPENAI_API_KEY = "test-openai-key"
        llm_service._transport = httpx.MockTransport(_mock_handler)

        chat_res = chat_with_assistant(
            AssistantChatRequest(dataset_id=ds1_id, message="What is the churn rate and show contract churn?"),
            db=db,
            current_user=user1,
        )
        assert str(expected_rate) in chat_res["assistant_message"]["content"]
        assert len(chat_res["charts"]) == 1
        assert len(chat_res["tool_calls"]) == 2
        conv_id = chat_res["conversation"]["id"]

        # Conversation persistence + rename + dataset isolation
        listed = list_conversations(dataset_id=ds1_id, db=db, current_user=user1)
        assert any(c["id"] == conv_id for c in listed)

        renamed = rename_conversation(conv_id, AssistantConversationUpdate(title="Telco Contract Churn"), db=db, current_user=user1)
        assert renamed["title"] == "Telco Contract Churn"

        loaded = get_conversation(conv_id, db=db, current_user=user1)
        assert len(loaded["messages"]) == 2
        assert len(loaded["messages"][1]["charts"]) == 1

        # Reject appending Dataset 2 message into Dataset 1 conversation
        with pytest.raises(HTTPException) as mix_exc:
            chat_with_assistant(
                AssistantChatRequest(dataset_id=ds2_id, conversation_id=conv_id, message="Overview?"),
                db=db,
                current_user=user1,
            )
        assert mix_exc.value.status_code == 409

        # Cross-user isolation checks
        with pytest.raises(HTTPException) as iso_conv:
            get_conversation(conv_id, db=db, current_user=user2)
        assert iso_conv.value.status_code == 403

        with pytest.raises(HTTPException) as iso_ds:
            create_conversation(AssistantConversationCreate(dataset_id=ds1_id), db=db, current_user=user2)
        assert iso_ds.value.status_code == 403

        # LLM provider rate-limit error (429) propagated cleanly
        llm_service._transport = httpx.MockTransport(lambda req: httpx.Response(429, json={"error": "rate limit"}))
        with pytest.raises(HTTPException) as llm_rl_exc:
            chat_with_assistant(
                AssistantChatRequest(dataset_id=ds1_id, conversation_id=conv_id, message="Hello?"),
                db=db,
                current_user=user1,
            )
        assert llm_rl_exc.value.status_code == 429

        # Verify Gemini 404 model auto-discovery + AI Studio AQ. routing
        captured_urls = []

        def _mock_gemini_discovery(request: httpx.Request) -> httpx.Response:
            u = str(request.url)
            captured_urls.append(u)
            if u.endswith(f"/v1beta/models/{config.GEMINI_MODEL}:generateContent"):
                return httpx.Response(404, json={"error": {"message": "Model not found"}})
            if u.endswith("/v1beta/models"):
                return httpx.Response(
                    200,
                    json={
                        "models": [
                            {"name": f"models/{config.GEMINI_MODEL}", "supportedGenerationMethods": ["generateContent"]},
                            {"name": "models/gemini-3.5-flash-lite", "supportedGenerationMethods": ["generateContent"]},
                        ]
                    },
                )
            return httpx.Response(
                200,
                json={
                    "candidates": [{
                        "content": {
                            "role": "model",
                            "parts": [{"text": "Observed dataset has 7043 rows."}],
                        }
                    }]
                },
            )

        config.LLM_PROVIDER = "gemini"
        config.GEMINI_API_KEY = "AQ.MockAIStudioKey"
        llm_service._resolved_gemini_model.clear()
        llm_service._transport = httpx.MockTransport(_mock_gemini_discovery)
        v_res = chat_with_assistant(
            AssistantChatRequest(dataset_id=ds1_id, conversation_id=conv_id, message="How many rows?"),
            db=db,
            current_user=user1,
        )
        assert "7043" in v_res["assistant_message"]["content"]
        assert any("gemini-3.5-flash-lite:generateContent" in u for u in captured_urls)

        # Delete conversation
        delete_conversation(conv_id, db=db, current_user=user1)
        assert all(c["id"] != conv_id for c in list_conversations(dataset_id=ds1_id, db=db, current_user=user1))
    finally:
        llm_service._transport = None
        config.GEMINI_API_KEY = orig_g
        config.OPENAI_API_KEY = orig_o
        config.LLM_PROVIDER = orig_p
        rate_limiter.reset("assistant_user:")
