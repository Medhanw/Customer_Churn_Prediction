import uuid
from datetime import datetime, timedelta, timezone
import pytest
from fastapi import HTTPException, Response
from starlette.requests import Request

from backend.database import SessionLocal, init_db
from backend.models.db_models import PasswordResetToken, User
from backend.routes.auth import (
    forgot_password,
    get_me,
    login,
    logout,
    register,
    reset_password,
)
from backend.schemas import (
    ForgotPasswordRequest,
    ResetPasswordRequest,
    UserLoginRequest,
    UserRegisterRequest,
)
from backend.services.auth_service import create_access_token, get_current_user

def _make_request(headers=None, cookies=None) -> Request:
    raw_headers = []
    if headers:
        for k, v in headers.items():
            raw_headers.append((k.lower().encode("latin-1"), v.encode("latin-1")))
    if cookies:
        cookie_str = "; ".join(f"{k}={v}" for k, v in cookies.items())
        raw_headers.append((b"cookie", cookie_str.encode("latin-1")))
    scope = {
        "type": "http",
        "method": "GET",
        "path": "/",
        "headers": raw_headers,
    }
    return Request(scope)

@pytest.fixture(scope="module")
def db_session():
    init_db()
    db = SessionLocal()
    yield db
    db.close()

def test_register_login_logout_and_protected_access(db_session):
    uid = uuid.uuid4().hex[:8]
    email = f"auth_{uid}@example.com"
    res_obj = Response()

    reg = register(
        UserRegisterRequest(
            full_name="Test User",
            email=email,
            password="Password123",
            confirm_password="Password123",
            accept_terms=True,
            organization="ChurnIQ QA",
        ),
        response=res_obj,
        db=db_session,
    )
    assert reg["user"].email == email
    assert reg["access_token"]

    # Duplicate email fails with 409
    with pytest.raises(HTTPException) as dup_exc:
        register(
            UserRegisterRequest(
                full_name="Test User",
                email=email,
                password="Password123",
                confirm_password="Password123",
                accept_terms=True,
            ),
            response=Response(),
            db=db_session,
        )
    assert dup_exc.value.status_code == 409

    # Invalid login fails with 401
    with pytest.raises(HTTPException) as bad_login:
        login(
            UserLoginRequest(email=email, password="WrongPassword1"),
            response=Response(),
            db=db_session,
        )
    assert bad_login.value.status_code == 401

    # Valid login succeeds
    login_resp = Response()
    logged = login(
        UserLoginRequest(email=email, password="Password123", remember_me=True),
        response=login_resp,
        db=db_session,
    )
    token = logged["access_token"]

    # Protected dependency accepts Bearer token
    req_bearer = _make_request(headers={"Authorization": f"Bearer {token}"})
    current = get_current_user(req_bearer, db=db_session)
    assert current.email == email
    assert get_me(current_user=current).email == email

    # Protected dependency rejects missing token
    req_anon = _make_request()
    with pytest.raises(HTTPException) as unauth:
        get_current_user(req_anon, db=db_session)
    assert unauth.value.status_code == 401

    # Logout endpoint clears cookie cleanly
    out_resp = Response()
    out_res = logout(response=out_resp)
    assert "Signed out" in out_res["message"]

def test_password_recovery_requires_configured_email_and_resets_via_service(db_session):
    from backend import config
    from backend.services.auth_service import create_password_reset_token

    uid = uuid.uuid4().hex[:8]
    email = f"recover_{uid}@example.com"
    reg = register(
        UserRegisterRequest(
            full_name="Recover User",
            email=email,
            password="Initial123",
            confirm_password="Initial123",
            accept_terms=True,
        ),
        response=Response(),
        db=db_session,
    )
    user = reg["user"]
    old_jwt = reg["access_token"]

    # Without SMTP/Resend configured, endpoint refuses to fake delivery (503)
    prev_host, prev_from = config.SMTP_HOST, config.EMAIL_FROM_ADDRESS
    prev_resend = config.RESEND_API_KEY
    config.SMTP_HOST = ""
    config.EMAIL_FROM_ADDRESS = ""
    config.RESEND_API_KEY = ""
    try:
        with pytest.raises(HTTPException) as uncfg_exc:
            forgot_password(ForgotPasswordRequest(email=email), db=db_session)
        assert uncfg_exc.value.status_code == 503
    finally:
        config.SMTP_HOST = prev_host
        config.EMAIL_FROM_ADDRESS = prev_from
        config.RESEND_API_KEY = prev_resend

    raw_token = create_password_reset_token(db_session, user)

    # Reset password succeeds
    reset_password(
        ResetPasswordRequest(
            token=raw_token,
            new_password="UpdatedPass456",
            confirm_password="UpdatedPass456",
        ),
        response=Response(),
        db=db_session,
    )

    # Pre-reset JWT session is invalidated due to token_version bump
    req_old = _make_request(headers={"Authorization": f"Bearer {old_jwt}"})
    with pytest.raises(HTTPException) as revoked_exc:
        get_current_user(req_old, db=db_session)
    assert revoked_exc.value.status_code == 401

    # Reusing the same token must fail
    with pytest.raises(HTTPException) as reuse_exc:
        reset_password(
            ResetPasswordRequest(
                token=raw_token,
                new_password="AnotherPass789",
                confirm_password="AnotherPass789",
            ),
            response=Response(),
            db=db_session,
        )
    assert reuse_exc.value.status_code == 400

    # Old password fails, new password succeeds
    with pytest.raises(HTTPException) as old_pw_exc:
        login(
            UserLoginRequest(email=email, password="Initial123"),
            response=Response(),
            db=db_session,
        )
    assert old_pw_exc.value.status_code == 401

    logged = login(
        UserLoginRequest(email=email, password="UpdatedPass456"),
        response=Response(),
        db=db_session,
    )
    assert logged["user"].email == email

def test_expired_jwt_rejected(db_session):
    import jwt
    from backend.config import JWT_ALGORITHM, JWT_SECRET_KEY

    expired_payload = {
        "sub": "1",
        "email": "expired@test.local",
        "iat": int((datetime.now(timezone.utc) - timedelta(days=2)).timestamp()),
        "exp": int((datetime.now(timezone.utc) - timedelta(days=1)).timestamp()),
    }
    expired_token = jwt.encode(expired_payload, JWT_SECRET_KEY, algorithm=JWT_ALGORITHM)
    req = _make_request(headers={"Authorization": f"Bearer {expired_token}"})
    with pytest.raises(HTTPException) as exc:
        get_current_user(req, db=db_session)
    assert exc.value.status_code == 401
