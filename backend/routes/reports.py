import io
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Response
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session

from backend.database import get_db
from backend.models.db_models import ReportRecord, User
from backend.schemas import ReportGenerateRequest, ReportRecordResponse
from backend.services.auth_service import get_current_user
from backend.services.dataset_service import dataset_service
from backend.services.dynamic_analytics_service import dynamic_analytics_service
from backend.services.report_service import report_service

router = APIRouter(prefix="/reports", tags=["Reports & Exports"])

def _require_processed_dataset(db: Session, dataset_id: Optional[int], user_id: int):
    if dataset_id is None:
        raise HTTPException(
            status_code=400,
            detail="A processed dataset must be selected before generating or downloading reports.",
        )
    ds = dataset_service.get_user_dataset(db, dataset_id, user_id)
    if (ds.processing_status or "processed") != "processed":
        raise HTTPException(
            status_code=400,
            detail=f"Dataset '{ds.name}' has not completed processing (status: {ds.processing_status}).",
        )
    return ds

@router.get("/history", response_model=List[ReportRecordResponse])
def list_report_history(
    dataset_id: Optional[int] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if dataset_id is None:
        return []
    # Verify dataset ownership
    dataset_service.get_user_dataset(db, dataset_id, current_user.id)
    return (
        db.query(ReportRecord)
        .filter(
            ReportRecord.owner_id == current_user.id,
            ReportRecord.dataset_id == dataset_id,
        )
        .order_by(ReportRecord.created_at.desc())
        .all()
    )

@router.post("/generate", response_model=ReportRecordResponse)
def generate_and_save_report(
    payload: ReportGenerateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    ds = _require_processed_dataset(db, payload.dataset_id, current_user.id)
    dyn = dynamic_analytics_service.compute_full_analytics(ds)
    model_eval = dataset_service.get_or_compute_evaluation(db, ds)

    rtype = payload.report_type
    title = payload.title or f"{ds.name} - {rtype.replace('_', ' ').title()}"

    if rtype == "pdf_analytics":
        content = report_service.generate_dynamic_pdf(
            dataset_name=ds.name,
            kpis=dyn["kpis"],
            categorical_sections=dyn["categorical_analyses"],
            insights=dyn["insights"],
            quality_warnings=dyn["quality_warnings"],
            model_evaluation=model_eval if model_eval.get("available") else None,
        )
        ext = "pdf"
    elif rtype == "csv_summary":
        csv_text = report_service.generate_analytics_summary_csv(
            dataset_name=ds.name,
            kpis=dyn["kpis"],
            categorical_sections=dyn["categorical_analyses"],
            insights=dyn["insights"],
        )
        content = csv_text.encode("utf-8")
        ext = "csv"
    elif rtype == "csv_segments":
        csv_text = report_service.generate_segment_csv(dyn["categorical_analyses"])
        content = csv_text.encode("utf-8")
        ext = "csv"
    elif rtype == "csv_churn":
        df = dataset_service.load_dataset_df(ds)
        csv_text = report_service.generate_customers_csv(df)
        content = csv_text.encode("utf-8")
        ext = "csv"
    else:
        raise HTTPException(status_code=400, detail=f"Unsupported report_type '{rtype}'.")

    record = report_service.save_report_record(
        db=db,
        owner_id=current_user.id,
        dataset_id=ds.id,
        dataset_name=ds.name,
        report_type=rtype,
        title=title,
        content_bytes=content,
        ext=ext,
    )
    return record

@router.get("/{report_id}/download")
def download_saved_report(
    report_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    record, content = report_service.get_user_report_file(db, report_id, current_user.id)
    is_pdf = record.stored_filename.lower().endswith(".pdf")
    media_type = "application/pdf" if is_pdf else "text/csv"
    ext = "pdf" if is_pdf else "csv"
    safe_dl = f"retainly_report_{record.id}.{ext}"
    return StreamingResponse(
        io.BytesIO(content),
        media_type=media_type,
        headers={"Content-Disposition": f"attachment; filename={safe_dl}"},
    )

@router.get("/download/customers")
def download_customers_csv(
    dataset_id: Optional[int] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    ds = _require_processed_dataset(db, dataset_id, current_user.id)
    df = dataset_service.load_dataset_df(ds)
    csv_content = report_service.generate_customers_csv(df)
    return Response(
        content=csv_content,
        media_type="text/csv",
        headers={"Content-Disposition": f"attachment; filename=retainly_dataset_{ds.id}_export.csv"},
    )

@router.get("/download/analytics")
def download_analytics_csv(
    dataset_id: Optional[int] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    ds = _require_processed_dataset(db, dataset_id, current_user.id)
    dyn = dynamic_analytics_service.compute_full_analytics(ds)
    csv_content = report_service.generate_analytics_summary_csv(
        dataset_name=ds.name,
        kpis=dyn["kpis"],
        categorical_sections=dyn["categorical_analyses"],
        insights=dyn["insights"],
    )
    return Response(
        content=csv_content,
        media_type="text/csv",
        headers={"Content-Disposition": f"attachment; filename=retainly_analytics_{ds.id}.csv"},
    )

@router.get("/generate-pdf")
def generate_pdf_report(
    dataset_id: Optional[int] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    ds = _require_processed_dataset(db, dataset_id, current_user.id)
    dyn = dynamic_analytics_service.compute_full_analytics(ds)
    model_eval = dataset_service.get_or_compute_evaluation(db, ds)
    pdf_bytes = report_service.generate_dynamic_pdf(
        dataset_name=ds.name,
        kpis=dyn["kpis"],
        categorical_sections=dyn["categorical_analyses"],
        insights=dyn["insights"],
        quality_warnings=dyn["quality_warnings"],
        model_evaluation=model_eval if model_eval.get("available") else None,
    )
    return StreamingResponse(
        io.BytesIO(pdf_bytes),
        media_type="application/pdf",
        headers={"Content-Disposition": f"attachment; filename=retainly_report_{ds.id}.pdf"},
    )
