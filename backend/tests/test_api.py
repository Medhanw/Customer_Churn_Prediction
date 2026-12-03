import io
import uuid
import pytest
from fastapi import HTTPException, Response

from backend.app import health_check, home
from backend.database import SessionLocal, init_db
from backend.models.db_models import User
from backend.routes.analytics import (
    get_customers,
    get_overview_kpis,
    get_retention_insights,
)
from backend.routes.predictions import model_info, predict_batch, predict_churn
from backend.routes.reports import (
    generate_and_save_report,
    list_report_history,
)
from backend.schemas import CustomerPredictionRequest, ReportGenerateRequest
from backend.services.auth_service import hash_password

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
def test_db_and_user():
    init_db()
    db = SessionLocal()
    email = f"ml_tester_{uuid.uuid4().hex[:6]}@example.com"
    user = User(
        full_name="ML Tester",
        email=email,
        hashed_password=hash_password("TestPass123"),
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    yield db, user
    db.close()

def test_system_endpoints():
    h = home()
    assert h["status"] == "Running"
    assert "Retainly" in h["platform"]
    assert h["total_features"] == 26

    hc = health_check()
    assert hc["status"] == "Healthy"
    assert hc["platform"] == "Retainly"
    assert hc["model_loaded"] is True

def test_model_metadata(test_db_and_user):
    _, user = test_db_and_user
    info = model_info(current_user=user)
    assert info["model_name"] == "Gradient Boosting"
    assert info["n_features"] == 26
    assert "hyperparameters" in info

def test_predict_single_and_zero_tenure(test_db_and_user):
    _, user = test_db_and_user
    req = CustomerPredictionRequest(
        customer_id="TEST-VALID",
        features={
            "gender": "Female",
            "SeniorCitizen": 0,
            "Partner": "Yes",
            "Dependents": "No",
            "tenure": 12,
            "PhoneService": "Yes",
            "MultipleLines": "No",
            "InternetService": "DSL",
            "OnlineSecurity": "No",
            "OnlineBackup": "Yes",
            "DeviceProtection": "No",
            "TechSupport": "No",
            "StreamingTV": "No",
            "StreamingMovies": "No",
            "Contract": "Month-to-month",
            "PaperlessBilling": "Yes",
            "PaymentMethod": "Electronic check",
            "MonthlyCharges": 55.5,
            "TotalCharges": 650.0,
        },
    )
    res = predict_churn(req, current_user=user)
    assert res["customer_id"] == "TEST-VALID"
    assert res["prediction"] in [0, 1]
    assert 0 <= res["churn_probability"] <= 100
    assert res["risk_category"] in ["Low", "Medium", "High"]
    assert res["is_estimate"] is True
    assert len(res["retention_recommendations"]) > 0

    req_zero = CustomerPredictionRequest(
        customer_id="TEST-ZERO",
        features={
            "gender": "Male",
            "SeniorCitizen": 0,
            "Partner": "No",
            "Dependents": "No",
            "tenure": 0,
            "PhoneService": "Yes",
            "MultipleLines": "No",
            "InternetService": "Fiber optic",
            "OnlineSecurity": "No",
            "OnlineBackup": "No",
            "DeviceProtection": "No",
            "TechSupport": "No",
            "StreamingTV": "Yes",
            "StreamingMovies": "Yes",
            "Contract": "Month-to-month",
            "PaperlessBilling": "Yes",
            "PaymentMethod": "Electronic check",
            "MonthlyCharges": 95.0,
            "TotalCharges": 0.0,
        },
    )
    res_zero = predict_churn(req_zero, current_user=user)
    assert res_zero["customer_id"] == "TEST-ZERO"
    assert res_zero["risk_category"] == "High"

def test_predict_missing_and_invalid_inputs(test_db_and_user):
    _, user = test_db_and_user
    req_missing = CustomerPredictionRequest(
        customer_id="TEST-FAIL",
        features={"gender": "Male", "SeniorCitizen": 0},
    )
    with pytest.raises(HTTPException) as exc:
        predict_churn(req_missing, current_user=user)
    assert exc.value.status_code == 400

    req_invalid_cat = CustomerPredictionRequest(
        customer_id="TEST-BAD-CAT",
        features={
            "gender": "UnknownGender",
            "SeniorCitizen": 0,
            "Partner": "Yes",
            "Dependents": "No",
            "tenure": 12,
            "PhoneService": "Yes",
            "MultipleLines": "No",
            "InternetService": "DSL",
            "OnlineSecurity": "No",
            "OnlineBackup": "Yes",
            "DeviceProtection": "No",
            "TechSupport": "No",
            "StreamingTV": "No",
            "StreamingMovies": "No",
            "Contract": "Month-to-month",
            "PaperlessBilling": "Yes",
            "PaymentMethod": "Electronic check",
            "MonthlyCharges": 55.5,
            "TotalCharges": 650.0,
        },
    )
    with pytest.raises(HTTPException) as exc2:
        predict_churn(req_invalid_cat, current_user=user)
    assert exc2.value.status_code == 400

def test_batch_prediction_valid_and_incompatible(test_db_and_user):
    _, user = test_db_and_user
    valid_csv = (
        "customerID,gender,SeniorCitizen,Partner,Dependents,tenure,PhoneService,MultipleLines,"
        "InternetService,OnlineSecurity,OnlineBackup,DeviceProtection,TechSupport,StreamingTV,"
        "StreamingMovies,Contract,PaperlessBilling,PaymentMethod,MonthlyCharges,TotalCharges\n"
        "C-1,Female,0,Yes,No,2,Yes,No,Fiber optic,No,No,No,No,Yes,Yes,Month-to-month,Yes,Electronic check,95.0,190.0\n"
        "C-2,Male,0,Yes,Yes,60,Yes,Yes,DSL,Yes,Yes,Yes,Yes,No,No,Two year,No,Credit card (automatic),60.0,3600.0\n"
    ).encode("utf-8")

    up_valid = _BytesUploadFile(valid_csv, "batch.csv")
    res = _run_coro(predict_batch(file=up_valid, current_user=user))
    assert res["summary"]["total_records"] == 2
    assert res["summary"]["valid_records"] == 2
    assert len(res["predictions"]) == 2

    bad_csv = b"customer_id,age,plan\n101,35,basic\n"
    up_bad = _BytesUploadFile(bad_csv, "unrelated.csv")
    with pytest.raises(HTTPException) as exc:
        _run_coro(predict_batch(file=up_bad, current_user=user))
    assert exc.value.status_code == 400
    assert "missing_columns" in exc.value.detail

def test_unselected_dataset_returns_no_stale_data_and_locks_reports(test_db_and_user):
    """TEST 1 & TEST 5: Without an uploaded/selected dataset, no Telco data appears and reports are locked."""
    db, user = test_db_and_user

    ov = get_overview_kpis(dataset_id=None, db=db, current_user=user)
    assert ov["dataset_selected"] is False
    assert ov["total_customers"] == 0

    ins = get_retention_insights(dataset_id=None, db=db, current_user=user)
    assert ins["dataset_selected"] is False
    assert ins["insights"] == []

    with pytest.raises(HTTPException) as dir_exc:
        get_customers(dataset_id=None, db=db, current_user=user)
    assert dir_exc.value.status_code == 400

    assert list_report_history(dataset_id=None, db=db, current_user=user) == []

    with pytest.raises(HTTPException) as rep_exc:
        generate_and_save_report(ReportGenerateRequest(dataset_id=None, report_type="pdf_analytics"), db=db, current_user=user)
    assert rep_exc.value.status_code == 400
