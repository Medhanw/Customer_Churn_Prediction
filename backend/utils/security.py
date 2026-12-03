import re
import uuid
from pathlib import Path
from fastapi import HTTPException, UploadFile
from backend.config import ALLOWED_DATASET_EXTENSIONS, MAX_UPLOAD_SIZE_BYTES, MAX_UPLOAD_SIZE_MB

def sanitize_filename(filename: str) -> str:
    if not filename:
        return f"dataset_{uuid.uuid4().hex[:8]}.csv"
    base = Path(filename).name
    cleaned = re.sub(r"[^A-Za-z0-9._-]", "_", base)
    cleaned = cleaned.strip("._")
    if not cleaned:
        cleaned = f"dataset_{uuid.uuid4().hex[:8]}.csv"
    return cleaned[:120]

async def read_and_validate_upload(file: UploadFile) -> tuple[bytes, str, str]:
    if not file or not file.filename:
        raise HTTPException(status_code=400, detail="No file provided.")

    safe_name = sanitize_filename(file.filename)
    ext = Path(safe_name).suffix.lower()

    if ext not in ALLOWED_DATASET_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported file type '{ext}'. Allowed formats: CSV, XLSX, XLS."
        )

    contents = await file.read()
    if not contents or len(contents) == 0:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")

    if len(contents) > MAX_UPLOAD_SIZE_BYTES:
        raise HTTPException(
            status_code=413,
            detail=f"File exceeds maximum allowed size of {MAX_UPLOAD_SIZE_MB} MB."
        )

    return contents, safe_name, ext

def resolve_user_storage_path(base_dir: Path, user_id: int, stored_filename: str) -> Path:
    user_dir = (base_dir / f"user_{user_id}").resolve()
    user_dir.mkdir(parents=True, exist_ok=True)
    target = (user_dir / Path(stored_filename).name).resolve()
    if user_dir not in target.parents and target != user_dir:
        raise HTTPException(status_code=403, detail="Invalid storage path.")
    return target
