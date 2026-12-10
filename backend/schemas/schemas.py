from datetime import datetime
from typing import Dict, Any, List, Optional
from pydantic import BaseModel, Field, EmailStr, field_validator

# ==========================================
# AUTHENTICATION & USER SCHEMAS
# ==========================================

class UserRegisterRequest(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=120)
    email: EmailStr
    password: str = Field(..., min_length=8, max_length=128)
    confirm_password: str = Field(..., min_length=8, max_length=128)
    accept_terms: bool = True
    organization: Optional[str] = ""

    @field_validator("accept_terms")
    @classmethod
    def check_terms(cls, v: bool) -> bool:
        if not v:
            raise ValueError("You must accept the terms of service.")
        return v

    @field_validator("password")
    @classmethod
    def check_password_strength(cls, v: str) -> str:
        if not any(c.isalpha() for c in v) or not any(c.isdigit() for c in v):
            raise ValueError("Password must contain at least one letter and one number.")
        return v

class UserLoginRequest(BaseModel):
    email: EmailStr
    password: str
    remember_me: bool = False

class UserProfileUpdateRequest(BaseModel):
    full_name: Optional[str] = Field(None, min_length=2, max_length=120)
    organization: Optional[str] = Field(None, max_length=120)
    role: Optional[str] = Field(None, max_length=80)
    active_dataset_id: Optional[int] = None

class UserPreferencesRequest(BaseModel):
    active_dataset_id: Optional[int] = None

class PasswordChangeRequest(BaseModel):
    current_password: str
    new_password: str = Field(..., min_length=8, max_length=128)
    confirm_password: str = Field(..., min_length=8, max_length=128)

    @field_validator("new_password")
    @classmethod
    def check_password_strength(cls, v: str) -> str:
        if not any(c.isalpha() for c in v) or not any(c.isdigit() for c in v):
            raise ValueError("Password must contain at least one letter and one number.")
        return v

class ForgotPasswordRequest(BaseModel):
    email: EmailStr

class ResetPasswordRequest(BaseModel):
    token: str = Field(..., min_length=10)
    new_password: str = Field(..., min_length=8, max_length=128)
    confirm_password: str = Field(..., min_length=8, max_length=128)

    @field_validator("new_password")
    @classmethod
    def check_password_strength(cls, v: str) -> str:
        if not any(c.isalpha() for c in v) or not any(c.isdigit() for c in v):
            raise ValueError("Password must contain at least one letter and one number.")
        return v

class UserResponse(BaseModel):
    id: int
    full_name: str
    email: EmailStr
    role: str
    organization: str
    active_dataset_id: Optional[int] = None
    created_at: datetime

    model_config = {"from_attributes": True}

class AuthTokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_in_minutes: int
    user: UserResponse

# ==========================================
# PREDICTION SCHEMAS (PRESERVED & ENHANCED)
# ==========================================

class CustomerPredictionRequest(BaseModel):
    customer_id: Optional[str] = "NEW-CUSTOMER"
    features: Dict[str, Any]

class CustomerPredictionResponse(BaseModel):
    customer_id: Optional[str]
    prediction: int
    prediction_label: str
    churn_probability: float
    risk_category: str
    model: str = "Gradient Boosting"
    is_estimate: bool = True
    disclaimer: str = "Probabilistic ML estimate based on historical Telco patterns, not a guaranteed outcome."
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

# ==========================================
# ANALYTICS & OVERVIEW SCHEMAS
# ==========================================

class OverviewKPIs(BaseModel):
    total_customers: int
    churned_customers: int
    active_customers: int
    churn_rate: float
    avg_monthly_charges: Optional[float] = None
    avg_total_charges: Optional[float] = None
    high_risk_customers: Optional[int] = None
    medium_risk_customers: Optional[int] = None
    low_risk_customers: Optional[int] = None
    average_predicted_churn_prob: Optional[float] = None
    avg_tenure_months: Optional[float] = None
    mrr_at_risk: Optional[float] = None
    has_churn_target: bool = True
    has_model_predictions: bool = True
    dataset_name: str = "Telco Benchmark Dataset"

# ==========================================
# DATASET STUDIO SCHEMAS
# ==========================================

class DatasetMappingUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=1, max_length=200)
    customer_id_col: Optional[str] = None
    churn_target_col: Optional[str] = None
    positive_label: Optional[str] = None
    negative_label: Optional[str] = None
    numerical_cols: List[str] = []
    categorical_cols: List[str] = []
    date_col: Optional[str] = None

class DatasetSummaryResponse(BaseModel):
    id: int
    name: str
    original_filename: str
    file_type: str
    file_size_bytes: int
    row_count: int
    column_count: int
    missing_percentage: float
    duplicate_count: int
    is_telco_compatible: bool
    mapping: Dict[str, Any]
    quality_warnings: List[Dict[str, Any]]
    created_at: datetime
    updated_at: datetime

# ==========================================
# REPORT RECORD SCHEMAS
# ==========================================

class ReportGenerateRequest(BaseModel):
    dataset_id: Optional[int] = None  # None = Telco Benchmark Reference
    report_type: str = "pdf_analytics"  # pdf_analytics, csv_summary, csv_churn, csv_segments
    title: Optional[str] = None

class ReportRecordResponse(BaseModel):
    id: int
    dataset_id: Optional[int]
    dataset_name: str
    report_type: str
    title: str
    created_at: datetime

    model_config = {"from_attributes": True}


# ==========================================
# AI ASSISTANT SCHEMAS
# ==========================================

class AssistantConversationCreate(BaseModel):
    dataset_id: int
    title: Optional[str] = Field(None, max_length=200)


class AssistantConversationUpdate(BaseModel):
    title: str = Field(..., min_length=1, max_length=200)


class AssistantChatRequest(BaseModel):
    dataset_id: int
    conversation_id: Optional[int] = None
    message: str = Field(..., min_length=1, max_length=2000)
