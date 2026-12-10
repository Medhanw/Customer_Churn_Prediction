from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy.orm import Session

from backend.database import get_db
from backend.models.db_models import Dataset, User
from backend.schemas import (
    PasswordChangeRequest,
    UserPreferencesRequest,
    UserProfileUpdateRequest,
    UserResponse,
)
from backend.services.auth_service import (
    create_access_token,
    get_current_user,
    hash_password,
    set_auth_cookie,
    verify_password,
)

router = APIRouter(prefix="/users", tags=["Users"])

@router.get("/profile", response_model=UserResponse)
def get_profile(current_user: User = Depends(get_current_user)):
    return current_user

@router.put("/profile", response_model=UserResponse)
def update_profile(
    payload: UserProfileUpdateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if payload.full_name is not None:
        current_user.full_name = payload.full_name.strip()
    if payload.organization is not None:
        current_user.organization = payload.organization.strip()
    if payload.role is not None:
        current_user.role = payload.role.strip()
    if payload.active_dataset_id is not None:
        ds = db.query(Dataset).filter(
            Dataset.id == payload.active_dataset_id,
            Dataset.owner_id == current_user.id,
        ).first()
        if not ds:
            raise HTTPException(status_code=404, detail="Selected dataset not found or unauthorized.")
        current_user.active_dataset_id = payload.active_dataset_id

    db.commit()
    db.refresh(current_user)
    return current_user

@router.put("/preferences", response_model=UserResponse)
def update_preferences(
    payload: UserPreferencesRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if payload.active_dataset_id is None:
        current_user.active_dataset_id = None
    else:
        ds = db.query(Dataset).filter(
            Dataset.id == payload.active_dataset_id,
            Dataset.owner_id == current_user.id,
        ).first()
        if not ds:
            raise HTTPException(status_code=404, detail="Dataset not found or access denied.")
        current_user.active_dataset_id = payload.active_dataset_id

    db.commit()
    db.refresh(current_user)
    return current_user

@router.put("/password")
def change_password(
    payload: PasswordChangeRequest,
    response: Response,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if payload.new_password != payload.confirm_password:
        raise HTTPException(status_code=400, detail="New passwords do not match.")
    if not verify_password(payload.current_password, current_user.hashed_password):
        raise HTTPException(status_code=400, detail="Current password is incorrect.")

    current_user.hashed_password = hash_password(payload.new_password)
    current_user.token_version = int(current_user.token_version or 0) + 1
    db.commit()
    db.refresh(current_user)
    token, expire_minutes = create_access_token(
        current_user.id,
        current_user.email,
        remember_me=False,
        token_version=int(current_user.token_version or 0),
    )
    set_auth_cookie(response, token, expire_minutes)
    return {
        "message": "Password updated successfully.",
        "access_token": token,
    }
