import pytest
from backend.app import (
    home,
    health_check,
    model_info,
    predict_churn,
    get_overview_kpis,
    get_churn_distribution,
    get_churn_by_contract,
    get_churn_by_tenure,
    get_churn_by_internet_service,
    get_churn_by_payment_method,
    get_monthly_charges_distribution,
    get_risk_distribution,
    get_customer_segments,
    get_retention_insights,
    get_customers,
    get_customer_details,
    download_customers_csv,
    download_analytics_csv,
    generate_pdf_report
)
from backend.schemas import CustomerPredictionRequest
from fastapi import HTTPException

def test_system_endpoints():
    h = home()
    assert h["status"] == "Running"
    assert h["total_features"] == 26
    assert h["total_dataset_records"] == 7043

    hc = health_check()
    assert hc["status"] == "Healthy"
    assert hc["model_loaded"] is True
    assert hc["total_records"] == 7043

def test_model_metadata():
    info = model_info()
    assert info["model_name"] == "Gradient Boosting"
    assert info["n_features"] == 26
    assert info["accuracy"] > 0.75
    assert info["roc_auc"] > 0.80

def test_predict_single_and_zero_tenure():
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
            "TotalCharges": 650.0
        }
    )
    res = predict_churn(req)
    assert res["customer_id"] == "TEST-VALID"
    assert res["prediction"] in [0, 1]
    assert 0 <= res["churn_probability"] <= 100
    assert res["risk_category"] in ["Low", "Medium", "High"]
    assert len(res["retention_recommendations"]) > 0

    # Zero tenure customer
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
            "TotalCharges": 0.0
        }
    )
    res_zero = predict_churn(req_zero)
    assert res_zero["customer_id"] == "TEST-ZERO"
    assert res_zero["risk_category"] == "High"

def test_predict_missing_feature():
    req_invalid = CustomerPredictionRequest(
        customer_id="TEST-FAIL",
        features={"gender": "Male", "SeniorCitizen": 0}
    )
    with pytest.raises(HTTPException) as excinfo:
        predict_churn(req_invalid)
    assert excinfo.value.status_code == 400

def test_analytics_kpis():
    kpis = get_overview_kpis()
    assert kpis["total_customers"] == 7043
    assert kpis["churned_customers"] == 1869
    assert kpis["active_customers"] == 5174
    assert round(kpis["churn_rate"], 2) == 26.54
    assert kpis["high_risk_customers"] == 951

def test_analytics_charts():
    dist = get_churn_distribution()
    assert len(dist) == 2

    contracts = get_churn_by_contract()
    assert len(contracts) == 3

    tenures = get_churn_by_tenure()
    assert len(tenures) == 5

    internet = get_churn_by_internet_service()
    assert len(internet) == 3

    payments = get_churn_by_payment_method()
    assert len(payments) == 4

    charges = get_monthly_charges_distribution()
    assert len(charges) == 5

    risks = get_risk_distribution()
    assert len(risks) == 3

    segments = get_customer_segments()
    assert "senior_citizen" in segments
    assert "tech_support" in segments

    insights = get_retention_insights()
    assert len(insights) >= 5

def test_customer_directory():
    custs = get_customers(page=1, page_size=10)
    assert custs["total_records"] == 7043
    assert len(custs["customers"]) == 10
    first_id = custs["customers"][0]["customer_id"]

    detail = get_customer_details(first_id)
    assert detail["customer_id"] == first_id

    with pytest.raises(HTTPException):
        get_customer_details("INVALID-NONEXISTENT-ID")

def test_reports_generation():
    csv_res = download_customers_csv(contract="Month-to-month")
    assert csv_res.media_type == "text/csv"
    assert len(csv_res.body) > 100

    analytics_csv = download_analytics_csv()
    assert analytics_csv.media_type == "text/csv"

    pdf_res = generate_pdf_report()
    assert pdf_res.media_type == "application/pdf"
