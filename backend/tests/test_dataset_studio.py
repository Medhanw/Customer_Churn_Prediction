import io
import uuid
from pathlib import Path
import pandas as pd
import pytest
from fastapi import HTTPException, Response

from backend.database import SessionLocal, init_db
from backend.routes.analytics import get_overview_kpis
from backend.routes.auth import get_me, register
from backend.routes.datasets import (
    check_dataset_model_compatibility,
    delete_dataset,
    get_dataset_analytics,
    get_dataset_details,
    get_dataset_directory_rows,
    get_dataset_model_evaluation,
    list_datasets,
    update_dataset_mapping,
    upload_dataset,
)
from backend.routes.reports import (
    download_saved_report,
    generate_and_save_report,
    list_report_history,
)
from backend.routes.users import update_preferences
from backend.schemas import (
    DatasetMappingUpdate,
    ReportGenerateRequest,
    UserPreferencesRequest,
    UserRegisterRequest,
)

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

@pytest.fixture(scope="module")
def two_users():
    init_db()
    db = SessionLocal()
    uid = uuid.uuid4().hex[:8]
    u1 = register(
        UserRegisterRequest(
            full_name="Owner One",
            email=f"owner1_{uid}@example.com",
            password="Password123",
            confirm_password="Password123",
            accept_terms=True,
        ),
        response=Response(),
        db=db,
    )["user"]
    u2 = register(
        UserRegisterRequest(
            full_name="Owner Two",
            email=f"owner2_{uid}@example.com",
            password="Password123",
            confirm_password="Password123",
            accept_terms=True,
        ),
        response=Response(),
        db=db,
    )["user"]
    yield db, u1, u2
    db.close()

def test_compatible_telco_and_second_dataset_dynamic_model_evaluation(two_users):
    """TEST 2, TEST 3, TEST 6, TEST 7, TEST 8: Upload original Telco CSV + second compatible CSV, verify dynamic evaluation & switching."""
    db, user1, user2 = two_users

    telco_path = Path(__file__).resolve().parent.parent.parent / "Data" / "customer_churn_cleaned.csv"
    telco_bytes = telco_path.read_bytes()

    # Upload 1: Full Telco dataset (7,043 rows)
    up_telco = _BytesUploadFile(telco_bytes, "telco_full.csv")
    res1 = _run_coro(upload_dataset(file=up_telco, name="Telco Full", db=db, current_user=user1))
    ds1_id = res1["dataset"]["id"]
    assert res1["dataset"]["is_telco_compatible"] is True

    eval1 = get_dataset_model_evaluation(ds1_id, db=db, current_user=user1)
    assert eval1["available"] is True
    assert eval1["evaluation_sample_count"] == 7043
    assert eval1["metrics"]["roc_auc"] is not None
    assert eval1["confusion_matrix"]["tn"] + eval1["confusion_matrix"]["fp"] + eval1["confusion_matrix"]["fn"] + eval1["confusion_matrix"]["tp"] == 7043

    # Upload 2: Second compatible dataset (subset of high-churn month-to-month slice -> distinct metrics!)
    df_full = pd.read_csv(telco_path)
    df_sub = df_full[df_full["Contract"] == "Month-to-month"].head(250).copy()
    sub_bytes = df_sub.to_csv(index=False).encode("utf-8")
    up_sub = _BytesUploadFile(sub_bytes, "telco_m2m_subset.csv")
    res2 = _run_coro(upload_dataset(file=up_sub, name="Telco M2M Subset", db=db, current_user=user1))
    ds2_id = res2["dataset"]["id"]

    eval2 = get_dataset_model_evaluation(ds2_id, db=db, current_user=user1)
    assert eval2["available"] is True
    assert eval2["evaluation_sample_count"] == 250
    assert eval2["dataset_name"] == "Telco M2M Subset"
    # Metrics MUST reflect the second dataset, not reuse ds1 metrics
    assert eval2["metrics"]["accuracy"] != eval1["metrics"]["accuracy"]

    # Switch active dataset preference & verify state restoration (TEST 6 & TEST 8)
    pref1 = update_preferences(UserPreferencesRequest(active_dataset_id=ds1_id), db=db, current_user=user1)
    assert pref1.active_dataset_id == ds1_id
    assert get_me(current_user=user1).active_dataset_id == ds1_id
    ov1 = get_overview_kpis(dataset_id=ds1_id, db=db, current_user=user1)
    assert ov1["total_customers"] == 7043

    pref2 = update_preferences(UserPreferencesRequest(active_dataset_id=ds2_id), db=db, current_user=user1)
    assert pref2.active_dataset_id == ds2_id
    ov2 = get_overview_kpis(dataset_id=ds2_id, db=db, current_user=user1)
    assert ov2["total_customers"] == 250

    # Generate PDF report for ds2 & verify report history isolation per dataset & user (TEST 5 & TEST 7)
    rep2 = generate_and_save_report(
        ReportGenerateRequest(dataset_id=ds2_id, report_type="pdf_analytics", title="M2M Report"),
        db=db,
        current_user=user1,
    )
    assert len(list_report_history(dataset_id=ds2_id, db=db, current_user=user1)) == 1
    assert len(list_report_history(dataset_id=ds1_id, db=db, current_user=user1)) == 0

    with pytest.raises(HTTPException) as rep_cross:
        download_saved_report(report_id=rep2.id, db=db, current_user=user2)
    assert rep_cross.value.status_code == 403

    # Cleanup
    update_preferences(UserPreferencesRequest(active_dataset_id=None), db=db, current_user=user1)
    delete_dataset(ds1_id, db=db, current_user=user1)
    delete_dataset(ds2_id, db=db, current_user=user1)

def test_unlabeled_and_incompatible_datasets_and_isolation(two_users):
    """TEST 4 & TEST 7: Unlabeled dataset works for exploratory analytics, marks model evaluation unavailable, uses ROW-n fallback IDs."""
    db, user1, user2 = two_users

    # CSV without churn target and without customer ID column
    unlabeled_csv = (
        "Plan,MonthlySpend,TenureMonths\n"
        "Basic,29.5,3\n"
        "Pro,79.0,24\n"
        "Enterprise,150.0,48\n"
        "Basic,35.0,5\n"
    ).encode("utf-8")

    up_unlabeled = _BytesUploadFile(unlabeled_csv, "unlabeled_accounts.csv")
    uploaded = _run_coro(upload_dataset(file=up_unlabeled, name="Unlabeled Accounts", db=db, current_user=user1))
    ds_id = uploaded["dataset"]["id"]

    # Cross-user access blocked
    with pytest.raises(HTTPException) as cross_exc:
        get_dataset_details(dataset_id=ds_id, db=db, current_user=user2)
    assert cross_exc.value.status_code == 403
    assert len(list_datasets(db=db, current_user=user2)) == 0

    # General analytics work without churn labels
    ana = get_dataset_analytics(dataset_id=ds_id, db=db, current_user=user1)
    assert ana["kpis"]["has_churn_target"] is False
    assert ana["kpis"]["total_customers"] == 4

    # Model evaluation must report unavailable with exact message
    eval_res = get_dataset_model_evaluation(dataset_id=ds_id, db=db, current_user=user1)
    assert eval_res["available"] is False
    assert "Model evaluation unavailable" in eval_res["reason"]

    # Customer directory uses fallback ROW-n identifiers and hides churn labels
    dir_res = get_dataset_directory_rows(dataset_id=ds_id, page=1, page_size=10, db=db, current_user=user1)
    assert dir_res["has_churn_target"] is False
    assert dir_res["rows"][0]["_display_id"] == "ROW-1"

    # Excel (.xlsx) with Attrition target but incompatible schema -> reports missing columns cleanly
    df_xlsx = pd.DataFrame({
        "client_id": ["E1", "E2", "E3", "E4"],
        "region": ["East", "West", "East", "West"],
        "spend": [100, 200, 150, 300],
        "is_churned": [1, 0, 0, 1],
    })
    xlsx_buf = io.BytesIO()
    df_xlsx.to_excel(xlsx_buf, index=False, engine="openpyxl")
    up_xlsx = _BytesUploadFile(xlsx_buf.getvalue(), "excel_clients.xlsx")
    xlsx_res = _run_coro(upload_dataset(file=up_xlsx, name="Excel Test", db=db, current_user=user1))
    xlsx_id = xlsx_res["dataset"]["id"]

    eval_xlsx = get_dataset_model_evaluation(dataset_id=xlsx_id, db=db, current_user=user1)
    assert eval_xlsx["available"] is False
    assert eval_xlsx["status"] == "incompatible_schema"
    assert len(eval_xlsx["missing_columns"]) == 19

    # Report generation for unlabeled/incompatible dataset works without fabricating model metrics
    rep_pdf = generate_and_save_report(
        ReportGenerateRequest(dataset_id=ds_id, report_type="pdf_analytics", title="Exploratory PDF"),
        db=db,
        current_user=user1,
    )
    assert rep_pdf.dataset_id == ds_id

    # Invalid mapping or empty/invalid upload checks
    bad_file = _BytesUploadFile(b"hello", "script.exe")
    with pytest.raises(HTTPException) as bad_ext:
        _run_coro(upload_dataset(file=bad_file, db=db, current_user=user1))
    assert bad_ext.value.status_code == 400

    empty_file = _BytesUploadFile(b"", "empty.csv")
    with pytest.raises(HTTPException) as empty_exc:
        _run_coro(upload_dataset(file=empty_file, db=db, current_user=user1))
    assert empty_exc.value.status_code == 400

    # Cleanup
    delete_dataset(ds_id, db=db, current_user=user1)
    delete_dataset(xlsx_id, db=db, current_user=user1)
