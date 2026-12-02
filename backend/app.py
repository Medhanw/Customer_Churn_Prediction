from fastapi import FastAPI, HTTPException, UploadFile, File, Query, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from typing import Dict, Any, List, Optional
import io
import pandas as pd

from backend.schemas import (
    CustomerPredictionRequest,
    CustomerPredictionResponse,
    BatchPredictionResponse,
    OverviewKPIs
)
from backend.services.model_service import model_service
from backend.services.analytics_service import analytics_service
from backend.services.report_service import report_service

# ==========================================
# 1. INITIALIZE API
# ==========================================

app = FastAPI(
    title="ChurnIQ – Customer Churn Prediction & Retention Analytics Platform",
    description="Enterprise Machine Learning and Retention Intelligence Engine",
    version="2.1.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Allows all origins for local and network access
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"]
)

# ==========================================
# 2. SYSTEM & HEALTH ENDPOINTS
# ==========================================

@app.get("/")
def home():
    return {
        "message": "ChurnIQ API is operational",
        "platform": "ChurnIQ – Intelligent Retention Platform",
        "status": "Running",
        "model": "Loaded",
        "total_features": len(model_service.feature_columns),
        "total_dataset_records": len(analytics_service.df)
    }

@app.get("/health")
def health_check():
    return {
        "status": "Healthy",
        "model_loaded": model_service.model is not None,
        "dataset_loaded": len(analytics_service.df) > 0,
        "total_records": len(analytics_service.df)
    }

@app.get("/model-info")
def model_info():
    try:
        return model_service.get_metadata()
    except Exception as e:
        raise HTTPException(status_code=500, detail="Failed to retrieve model metadata.")

# ==========================================
# 3. PREDICTION ENDPOINTS
# ==========================================

@app.post("/predict", response_model=CustomerPredictionResponse)
def predict_churn(customer: CustomerPredictionRequest):
    try:
        return model_service.predict_single(customer.customer_id, customer.features)
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Prediction failed: {str(e)}")

@app.post("/predict/batch", response_model=BatchPredictionResponse)
async def predict_batch(file: UploadFile = File(...)):
    if not file.filename.endswith(".csv"):
        raise HTTPException(status_code=400, detail="Invalid file format. Please upload a CSV file.")

    try:
        contents = await file.read()
        df_input = pd.read_csv(io.BytesIO(contents))
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Error reading CSV file: {str(e)}")

    if df_input.empty:
        raise HTTPException(status_code=400, detail="Uploaded CSV file is empty.")

    try:
        summary, predictions, errors = model_service.predict_batch(df_input)
        return {
            "summary": summary,
            "predictions": predictions,
            "errors": errors
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Batch prediction processing failed: {str(e)}")

# ==========================================
# 4. ANALYTICS ENDPOINTS
# ==========================================

@app.get("/analytics/overview", response_model=OverviewKPIs)
def get_overview_kpis(
    contract: Optional[str] = None,
    internet_service: Optional[str] = None,
    payment_method: Optional[str] = None,
    tenure_group: Optional[str] = None
):
    try:
        return analytics_service.get_overview_kpis(
            contract=contract,
            internet_service=internet_service,
            payment_method=payment_method,
            tenure_group=tenure_group
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to calculate overview KPIs: {str(e)}")

@app.get("/analytics/churn-distribution")
def get_churn_distribution(
    contract: Optional[str] = None,
    internet_service: Optional[str] = None,
    payment_method: Optional[str] = None,
    tenure_group: Optional[str] = None
):
    try:
        return analytics_service.get_churn_distribution(
            contract=contract,
            internet_service=internet_service,
            payment_method=payment_method,
            tenure_group=tenure_group
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to calculate churn distribution: {str(e)}")

@app.get("/analytics/contract")
def get_churn_by_contract(
    internet_service: Optional[str] = None,
    payment_method: Optional[str] = None,
    tenure_group: Optional[str] = None
):
    try:
        return analytics_service.get_churn_by_contract(
            internet_service=internet_service,
            payment_method=payment_method,
            tenure_group=tenure_group
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to calculate churn by contract: {str(e)}")

@app.get("/analytics/tenure")
def get_churn_by_tenure(
    contract: Optional[str] = None,
    internet_service: Optional[str] = None,
    payment_method: Optional[str] = None
):
    try:
        return analytics_service.get_churn_by_tenure(
            contract=contract,
            internet_service=internet_service,
            payment_method=payment_method
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to calculate churn by tenure: {str(e)}")

@app.get("/analytics/internet-service")
def get_churn_by_internet_service(
    contract: Optional[str] = None,
    payment_method: Optional[str] = None,
    tenure_group: Optional[str] = None
):
    try:
        return analytics_service.get_churn_by_internet_service(
            contract=contract,
            payment_method=payment_method,
            tenure_group=tenure_group
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to calculate churn by internet service: {str(e)}")

@app.get("/analytics/payment-method")
def get_churn_by_payment_method(
    contract: Optional[str] = None,
    internet_service: Optional[str] = None,
    tenure_group: Optional[str] = None
):
    try:
        return analytics_service.get_churn_by_payment_method(
            contract=contract,
            internet_service=internet_service,
            tenure_group=tenure_group
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to calculate churn by payment method: {str(e)}")

@app.get("/analytics/monthly-charges")
def get_monthly_charges_distribution(
    contract: Optional[str] = None,
    internet_service: Optional[str] = None
):
    try:
        return analytics_service.get_monthly_charges_distribution(
            contract=contract,
            internet_service=internet_service
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to calculate charges distribution: {str(e)}")

@app.get("/analytics/risk-distribution")
def get_risk_distribution():
    try:
        return analytics_service.get_risk_distribution()
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to calculate risk distribution: {str(e)}")

@app.get("/analytics/customer-segments")
def get_customer_segments():
    try:
        return analytics_service.get_customer_segments_analysis()
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to calculate customer segments: {str(e)}")

@app.get("/retention/insights")
def get_retention_insights():
    try:
        return analytics_service.get_retention_insights()
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to generate retention insights: {str(e)}")

# ==========================================
# 5. CUSTOMER DIRECTORY ENDPOINTS
# ==========================================

@app.get("/customers")
def get_customers(
    page: int = 1,
    page_size: int = 10,
    search: Optional[str] = None,
    contract: Optional[str] = None,
    internet_service: Optional[str] = None,
    payment_method: Optional[str] = None,
    churn_status: Optional[str] = None,
    risk_category: Optional[str] = None,
    sort_by: str = "customerID",
    sort_order: str = "asc"
):
    try:
        return analytics_service.get_customers(
            page=page,
            page_size=page_size,
            search=search,
            contract=contract,
            internet_service=internet_service,
            payment_method=payment_method,
            churn_status=churn_status,
            risk_category=risk_category,
            sort_by=sort_by,
            sort_order=sort_order
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to retrieve customer records: {str(e)}")

@app.get("/customers/{customer_id}")
def get_customer_details(customer_id: str):
    try:
        record = analytics_service.get_customer_by_id(customer_id)
        if not record:
            raise HTTPException(status_code=404, detail=f"Customer ID '{customer_id}' not found.")
        return record
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error looking up customer: {str(e)}")

# ==========================================
# 6. REPORTS & EXPORT ENDPOINTS
# ==========================================

@app.get("/reports/download/customers")
def download_customers_csv(
    contract: Optional[str] = Query(None),
    internet_service: Optional[str] = Query(None),
    payment_method: Optional[str] = Query(None),
    churn_status: Optional[str] = Query(None),
    risk_category: Optional[str] = Query(None)
):
    try:
        filtered = analytics_service._filter_df(
            contract=contract,
            internet_service=internet_service,
            payment_method=payment_method,
            churn_status=churn_status,
            risk_category=risk_category
        )
        csv_content = report_service.generate_customers_csv(filtered)
        return Response(
            content=csv_content,
            media_type="text/csv",
            headers={"Content-Disposition": "attachment; filename=churniq_customers_export.csv"}
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Export failed: {str(e)}")

@app.get("/reports/download/analytics")
def download_analytics_csv():
    try:
        kpis = analytics_service.get_overview_kpis()
        contract_data = analytics_service.get_churn_by_contract()
        risk_data = analytics_service.get_risk_distribution()
        csv_content = report_service.generate_analytics_summary_csv(kpis, contract_data, risk_data)
        return Response(
            content=csv_content,
            media_type="text/csv",
            headers={"Content-Disposition": "attachment; filename=churniq_analytics_summary.csv"}
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Export failed: {str(e)}")

@app.get("/reports/generate-pdf")
def generate_pdf_report():
    try:
        kpis = analytics_service.get_overview_kpis()
        model_info = model_service.get_metadata()
        contract_data = analytics_service.get_churn_by_contract()
        risk_data = analytics_service.get_risk_distribution()
        insights = analytics_service.get_retention_insights()

        pdf_bytes = report_service.generate_executive_pdf(
            kpis=kpis,
            model_info=model_info,
            contract_data=contract_data,
            risk_data=risk_data,
            insights=insights
        )

        return StreamingResponse(
            io.BytesIO(pdf_bytes),
            media_type="application/pdf",
            headers={"Content-Disposition": "inline; filename=churniq_executive_retention_report.pdf"}
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"PDF generation failed: {str(e)}")

# ==========================================
# 7. STANDALONE SERVER EXECUTION
# ==========================================

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("backend.app:app", host="127.0.0.1", port=8000, reload=False)

