from pydantic import BaseModel, Field
from typing import Dict, Any, List, Optional

class CustomerPredictionRequest(BaseModel):
    customer_id: Optional[str] = "NEW-CUSTOMER"
    features: Dict[str, Any]

class RetentionRecommendation(BaseModel):
    recommendations: List[str]

class CustomerPredictionResponse(BaseModel):
    customer_id: Optional[str]
    prediction: int
    prediction_label: str
    churn_probability: float
    risk_category: str
    model: str = "Gradient Boosting"
    retention_recommendations: List[str] = []

class BatchPredictionSummary(BaseModel):
    total_records: int
    valid_records: int
    invalid_records: int
    high_risk_count: int
    medium_risk_count: int
    low_risk_count: int
    average_churn_probability: float

class BatchPredictionResponse(BaseModel):
    summary: BatchPredictionSummary
    predictions: List[Dict[str, Any]]
    errors: List[Dict[str, Any]] = []

class OverviewKPIs(BaseModel):
    total_customers: int
    churned_customers: int
    active_customers: int
    churn_rate: float
    avg_monthly_charges: float
    avg_total_charges: float
    high_risk_customers: int
    medium_risk_customers: int
    low_risk_customers: int
    average_predicted_churn_prob: float
    avg_tenure_months: float

class CustomerDetailResponse(BaseModel):
    customer_id: str
    gender: str
    senior_citizen: int
    partner: str
    dependents: str
    tenure: int
    phone_service: str
    multiple_lines: str
    internet_service: str
    online_security: str
    online_backup: str
    device_protection: str
    tech_support: str
    streaming_tv: str
    streaming_movies: str
    contract: str
    paperless_billing: str
    payment_method: str
    monthly_charges: float
    total_charges: float
    actual_churn: Optional[str] = None
    churn_probability: Optional[float] = None
    risk_category: Optional[str] = None
    retention_recommendations: List[str] = []
