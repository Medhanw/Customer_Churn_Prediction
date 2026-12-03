from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy.orm import Session

from backend.config import ENVIRONMENT
from backend.database import get_db
from backend.models.db_models import User
from backend.schemas import (
    AuthTokenResponse,
    ForgotPasswordRequest,
    ResetPasswordRequest,
    UserLoginRequest,
    UserRegisterRequest,
    UserResponse,
)
from backend.services.auth_service import (
    clear_auth_cookie,
    create_access_token,
    create_password_reset_token,
    get_current_user,
    hash_password,
    reset_password_with_token,
    set_auth_cookie,
    verify_password,
)

router = APIRouter(prefix="/auth", tags=["Authentication"])

@router.post("/register", response_model=AuthTokenResponse, status_code=status.HTTP_201_CREATED)
def register(payload: UserRegisterRequest, response: Response, db: Session = Depends(get_db)):
    if payload.password != payload.confirm_password:
        raise HTTPException(status_code=400, detail="Passwords do not match.")

    email_norm = payload.email.strip().lower()
    existing = db.query(User).filter(User.email == email_norm).first()
    if existing:
        raise HTTPException(status_code=409, detail="An account with this email already exists.")

    user = User(
        full_name=payload.full_name.strip(),
        email=email_norm,
        hashed_password=hash_password(payload.password),
        organization=(payload.organization or "").strip(),
        role="Analytics Member",
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    token, expire_minutes = create_access_token(user.id, user.email, remember_me=False)
    set_auth_cookie(response, token, expire_minutes)

    return {
        "access_token": token,
        "token_type": "bearer",
        "expires_in_minutes": expire_minutes,
        "user": user,
    }

@router.post("/login", response_model=AuthTokenResponse)
def login(payload: UserLoginRequest, response: Response, db: Session = Depends(get_db)):
    email_norm = payload.email.strip().lower()
    user = db.query(User).filter(User.email == email_norm).first()
    if not user or not verify_password(payload.password, user.hashed_password):
        raise HTTPException(status_code=401, detail="Invalid email or password.")

    if not user.is_active:
        raise HTTPException(status_code=403, detail="This account has been deactivated.")

    token, expire_minutes = create_access_token(user.id, user.email, remember_me=payload.remember_me)
    set_auth_cookie(response, token, expire_minutes)

    return {
        "access_token": token,
        "token_type": "bearer",
        "expires_in_minutes": expire_minutes,
        "user": user,
    }

@router.post("/logout")
def logout(response: Response):
    clear_auth_cookie(response)
    return {"message": "Signed out successfully."}

@router.get("/me", response_model=UserResponse)
def get_me(current_user: User = Depends(get_current_user)):
    return current_user

@router.post("/forgot-password")
def forgot_password(payload: ForgotPasswordRequest, db: Session = Depends(get_db)):
    email_norm = payload.email.strip().lower()
    user = db.query(User).filter(User.email == email_norm).first()

    if not user:
        return {
            "message": "If an account exists for that email, reset instructions apply. Note: SMTP email delivery is not configured in this environment.",
            "email_sent": False,
            "development_mode": ENVIRONMENT == "development",
            "dev_reset_token": None,
        }

    raw_token = create_password_reset_token(db, user)
    if ENVIRONMENT == "development":
        return {
            "message": "Email delivery is not configured in local development mode. Use the generated development reset token below (valid for 30 minutes).",
            "email_sent": False,
            "development_mode": True,
            "dev_reset_token": raw_token,
        }

    return {
        "message": "Password reset requested. Email delivery is not configured on this server; contact an administrator for token reset.",
        "email_sent": False,
        "development_mode": False,
        "dev_reset_token": None,
    }

@router.post("/reset-password")
def reset_password(payload: ResetPasswordRequest, db: Session = Depends(get_db)):
    if payload.new_password != payload.confirm_password:
        raise HTTPException(status_code=400, detail="Passwords do not match.")

    reset_password_with_token(db, payload.token.strip(), payload.new_password)
    return {"message": "Password has been reset successfully. You may now sign in."}
