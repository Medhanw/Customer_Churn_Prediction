from typing import Annotated, Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from backend.database import get_db
from backend.models.db_models import User
from backend.services.auth_service import get_current_user
from backend.services.dataset_service import dataset_service
from backend.services.dynamic_analytics_service import dynamic_analytics_service

router = APIRouter(tags=["Analytics & Customer Directory"])

@router.get("/analytics/overview")
def get_overview_kpis(
    dataset_id: Optional[int] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if dataset_id is None:
        return {
            "dataset_selected": False,
            "total_customers": 0,
            "churned_customers": 0,
            "active_customers": 0,
            "churn_rate": 0.0,
            "has_churn_target": False,
            "has_model_predictions": False,
            "dataset_name": None,
        }
    ds = dataset_service.get_user_dataset(db, dataset_id, current_user.id)
    dyn = dynamic_analytics_service.compute_full_analytics(ds)
    k = dyn["kpis"]
    return {
        "dataset_selected": True,
        "total_customers": k["total_customers"],
        "churned_customers": k["churned_customers"] or 0,
        "active_customers": k["active_customers"] if k["active_customers"] is not None else k["total_customers"],
        "churn_rate": k["churn_rate"] or 0.0,
        "avg_monthly_charges": k["avg_charge"],
        "avg_tenure_months": k["avg_tenure"],
        "has_churn_target": k["has_churn_target"],
        "has_model_predictions": False,
        "dataset_name": ds.name,
    }

@router.get("/retention/insights")
def get_retention_insights(
    dataset_id: Optional[int] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if dataset_id is None:
        return {
            "dataset_selected": False,
            "dataset_name": None,
            "insights": [],
        }
    ds = dataset_service.get_user_dataset(db, dataset_id, current_user.id)
    dyn = dynamic_analytics_service.compute_full_analytics(ds)
    return {
        "dataset_selected": True,
        "dataset_name": ds.name,
        "insights": dyn["insights"],
    }

@router.get("/customers")
def get_customers(
    dataset_id: Optional[int] = None,
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 15,
    search: Optional[str] = None,
    churn_status: Optional[str] = None,
    sort_by: Optional[str] = None,
    sort_order: str = "asc",
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if dataset_id is None:
        raise HTTPException(
            status_code=400,
            detail="No dataset selected. Please upload or select a dataset first.",
        )
    ds = dataset_service.get_user_dataset(db, dataset_id, current_user.id)
    return dynamic_analytics_service.get_dataset_directory(
        dataset=ds,
        page=page,
        page_size=page_size,
        search=search,
        churn_status=churn_status,
        sort_by=sort_by,
        sort_order=sort_order,
    )
