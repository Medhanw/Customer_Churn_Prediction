import json
from typing import Annotated, Optional
from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile, status
from sqlalchemy.orm import Session

from backend.database import get_db
from backend.models.db_models import Dataset, DatasetAnalysis, User
from backend.schemas import DatasetMappingUpdate
from backend.services.auth_service import get_current_user
from backend.services.dataset_service import dataset_service
from backend.services.dynamic_analytics_service import dynamic_analytics_service
from backend.services.model_service import model_service
from backend.utils.security import read_and_validate_upload

router = APIRouter(prefix="/datasets", tags=["Dataset Studio"])

def _serialize_dataset(ds: Dataset) -> dict:
    eval_data = {}
    if ds.evaluation_json:
        try:
            eval_data = json.loads(ds.evaluation_json)
        except Exception:
            eval_data = {}
    return {
        "id": ds.id,
        "name": ds.name,
        "original_filename": ds.original_filename,
        "file_type": ds.file_type,
        "file_size_bytes": ds.file_size_bytes,
        "row_count": ds.row_count,
        "column_count": ds.column_count,
        "missing_percentage": ds.missing_percentage,
        "duplicate_count": ds.duplicate_count,
        "processing_status": ds.processing_status or "processed",
        "processing_error": ds.processing_error or "",
        "is_telco_compatible": ds.is_telco_compatible,
        "mapping": json.loads(ds.mapping_json or "{}"),
        "quality_warnings": json.loads(ds.quality_warnings_json or "[]"),
        "evaluation": eval_data,
        "created_at": ds.created_at,
        "updated_at": ds.updated_at,
    }

@router.post("/upload", status_code=status.HTTP_201_CREATED)
async def upload_dataset(
    file: UploadFile = File(...),
    name: Optional[str] = Form(None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    contents, safe_name, ext = await read_and_validate_upload(file)
    dataset = dataset_service.save_uploaded_dataset(
        db=db,
        owner_id=current_user.id,
        contents=contents,
        safe_filename=safe_name,
        ext=ext,
        custom_name=name,
    )
    profile = json.loads(dataset.profile_json or "{}")
    preview = dataset_service.get_preview(dataset, limit=25)
    return {
        "dataset": _serialize_dataset(dataset),
        "profile": profile,
        "preview": preview,
    }

@router.get("")
def list_datasets(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    datasets = (
        db.query(Dataset)
        .filter(Dataset.owner_id == current_user.id)
        .order_by(Dataset.created_at.desc())
        .all()
    )
    return [_serialize_dataset(ds) for ds in datasets]

@router.get("/{dataset_id}")
def get_dataset_details(
    dataset_id: int,
    preview_limit: Annotated[int, Query(ge=5, le=200)] = 50,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    dataset = dataset_service.get_user_dataset(db, dataset_id, current_user.id)
    profile = json.loads(dataset.profile_json or "{}")
    preview = dataset_service.get_preview(dataset, limit=preview_limit)
    return {
        "dataset": _serialize_dataset(dataset),
        "profile": profile,
        "preview": preview,
    }

@router.put("/{dataset_id}/mapping")
def update_dataset_mapping(
    dataset_id: int,
    payload: DatasetMappingUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    dataset = dataset_service.get_user_dataset(db, dataset_id, current_user.id)
    updated = dataset_service.update_mapping(
        db=db,
        dataset=dataset,
        name=payload.name,
        customer_id_col=payload.customer_id_col,
        churn_target_col=payload.churn_target_col,
        positive_label=payload.positive_label,
        negative_label=payload.negative_label,
        numerical_cols=payload.numerical_cols,
        categorical_cols=payload.categorical_cols,
        date_col=payload.date_col,
    )
    profile = json.loads(updated.profile_json or "{}")
    return {
        "dataset": _serialize_dataset(updated),
        "profile": profile,
    }

@router.get("/{dataset_id}/analytics")
def get_dataset_analytics(
    dataset_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    dataset = dataset_service.get_user_dataset(db, dataset_id, current_user.id)
    result = dynamic_analytics_service.compute_full_analytics(dataset)
    result["model_evaluation"] = dataset_service.get_or_compute_evaluation(db, dataset)

    # Save analysis history snapshot
    snapshot = DatasetAnalysis(
        dataset_id=dataset.id,
        owner_id=current_user.id,
        analysis_summary_json=json.dumps(result["kpis"]),
    )
    db.add(snapshot)
    db.commit()

    return result

@router.get("/{dataset_id}/model-evaluation")
def get_dataset_model_evaluation(
    dataset_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    dataset = dataset_service.get_user_dataset(db, dataset_id, current_user.id)
    return dataset_service.get_or_compute_evaluation(db, dataset)

@router.get("/{dataset_id}/directory")
def get_dataset_directory_rows(
    dataset_id: int,
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 15,
    search: Optional[str] = None,
    churn_status: Optional[str] = None,
    sort_by: Optional[str] = None,
    sort_order: str = "asc",
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    dataset = dataset_service.get_user_dataset(db, dataset_id, current_user.id)
    return dynamic_analytics_service.get_dataset_directory(
        dataset=dataset,
        page=page,
        page_size=page_size,
        search=search,
        churn_status=churn_status,
        sort_by=sort_by,
        sort_order=sort_order,
    )

@router.get("/{dataset_id}/model-compatibility")
def check_dataset_model_compatibility(
    dataset_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    dataset = dataset_service.get_user_dataset(db, dataset_id, current_user.id)
    df = dataset_service.load_dataset_df(dataset)
    compatible, missing_cols = dataset_service.check_telco_compatibility(df)
    return {
        "dataset_id": dataset.id,
        "dataset_name": dataset.name,
        "is_compatible": compatible,
        "missing_columns": missing_cols,
        "message": (
            "Dataset contains all 19 required Telco features and is compatible with the trained Gradient Boosting model."
            if compatible
            else f"Incompatible with the Telco Gradient Boosting model. Missing {len(missing_cols)} required feature(s): {', '.join(missing_cols)}."
        ),
    }

@router.post("/{dataset_id}/predict-batch")
def run_model_on_dataset(
    dataset_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    dataset = dataset_service.get_user_dataset(db, dataset_id, current_user.id)
    df = dataset_service.load_dataset_df(dataset)
    compatible, missing_cols = dataset_service.check_telco_compatibility(df)
    if not compatible:
        raise HTTPException(
            status_code=400,
            detail={
                "message": "Dataset is incompatible with the Telco Gradient Boosting model.",
                "missing_columns": missing_cols,
            },
        )
    summary, predictions, errors = model_service.predict_batch(df)
    return {
        "dataset_id": dataset.id,
        "dataset_name": dataset.name,
        "summary": summary,
        "predictions": predictions,
        "errors": errors,
    }

@router.delete("/{dataset_id}")
def delete_dataset(
    dataset_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    dataset = dataset_service.get_user_dataset(db, dataset_id, current_user.id)
    if current_user.active_dataset_id == dataset.id:
        current_user.active_dataset_id = None
        db.commit()
    dataset_service.delete_dataset(db, dataset)
    return {"message": f"Dataset '{dataset.name}' deleted successfully."}
