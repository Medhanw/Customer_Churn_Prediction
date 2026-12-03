import io
from pathlib import Path
import pandas as pd
from fastapi import APIRouter, Depends, File, HTTPException, UploadFile

from backend.models.db_models import User
from backend.schemas import (
    BatchPredictionResponse,
    CustomerPredictionRequest,
    CustomerPredictionResponse,
)
from backend.services.auth_service import get_current_user
from backend.services.model_service import model_service

router = APIRouter(tags=["Machine Learning Predictions"])

@router.get("/model-info")
def model_info(current_user: User = Depends(get_current_user)):
    """Return algorithm architecture metadata without claiming dataset-specific evaluation metrics."""
    try:
        return {
            "model_name": "Gradient Boosting",
            "algorithm": "GradientBoostingClassifier (scikit-learn 1.6.1)",
            "n_features": len(model_service.feature_columns),
            "raw_features_required": 19,
            "engineered_features": 7,
            "hyperparameters": {
                "n_estimators": 200,
                "learning_rate": 0.05,
                "max_depth": 2,
                "random_state": 42,
            },
            "note": "Dataset-specific evaluation metrics are computed dynamically per uploaded dataset via /datasets/{id}/model-evaluation.",
        }
    except Exception:
        raise HTTPException(status_code=500, detail="Failed to retrieve model metadata.")

@router.post("/predict", response_model=CustomerPredictionResponse)
def predict_churn(
    customer: CustomerPredictionRequest,
    current_user: User = Depends(get_current_user),
):
    try:
        return model_service.predict_single(customer.customer_id, customer.features)
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Prediction failed: {str(e)}")

@router.post("/predict/batch", response_model=BatchPredictionResponse)
async def predict_batch(
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
):
    if not file.filename:
        raise HTTPException(status_code=400, detail="No file uploaded.")
    ext = Path(file.filename).suffix.lower()
    if ext not in {".csv", ".xlsx", ".xls"}:
        raise HTTPException(status_code=400, detail="Invalid file format. Please upload a CSV or Excel file.")

    try:
        contents = await file.read()
        if ext == ".csv":
            df_input = pd.read_csv(io.BytesIO(contents))
        elif ext == ".xlsx":
            df_input = pd.read_excel(io.BytesIO(contents), engine="openpyxl")
        else:
            df_input = pd.read_excel(io.BytesIO(contents), engine="xlrd")
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Error reading uploaded file: {str(e)}")

    if df_input.empty:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")

    try:
        summary, predictions, errors = model_service.predict_batch(df_input)
        return {
            "summary": summary,
            "predictions": predictions,
            "errors": errors,
        }
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Batch prediction processing failed: {str(e)}")
