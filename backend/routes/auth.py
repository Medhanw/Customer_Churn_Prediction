from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response, status
from sqlalchemy.orm import Session

from backend import config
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
    invalidate_password_reset_token,
    reset_password_with_token,
    set_auth_cookie,
    validate_password_reset_token,
    verify_password,
)
from backend.services.email_service import email_service
from backend.services.rate_limit_service import rate_limiter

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

    token, expire_minutes = create_access_token(
        user.id,
        user.email,
        remember_me=False,
        token_version=int(user.token_version or 0),
    )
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

    token, expire_minutes = create_access_token(
        user.id,
        user.email,
        remember_me=payload.remember_me,
        token_version=int(user.token_version or 0),
    )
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
def forgot_password(
    payload: ForgotPasswordRequest,
    request: Request = None,
    db: Session = Depends(get_db),
):
    email_norm = payload.email.strip().lower()
    client_ip = request.client.host if (request and request.client) else "direct"
    rate_limiter.check_and_record(
        key=f"fp_ip:{client_ip}",
        max_requests=config.PASSWORD_RESET_RATE_LIMIT_MAX * 2,
        window_seconds=config.PASSWORD_RESET_RATE_LIMIT_WINDOW_SECONDS,
        detail="Too many password reset attempts from this client.",
    )
    rate_limiter.check_and_record(
        key=f"fp_email:{email_norm}",
        max_requests=config.PASSWORD_RESET_RATE_LIMIT_MAX,
        window_seconds=config.PASSWORD_RESET_RATE_LIMIT_WINDOW_SECONDS,
        detail="Too many password reset requests for this email address.",
    )

    if not email_service.is_configured():
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Password recovery email delivery is not configured on this server. Configure SMTP or Resend settings to enable reset emails.",
        )

    user = db.query(User).filter(User.email == email_norm).first()

    if user and user.is_active:
        raw_token = create_password_reset_token(db, user)
        req_origin = (request.headers.get("origin") or "").rstrip("/") if request else ""
        base_url = req_origin if req_origin in config.CORS_ORIGINS else config.FRONTEND_BASE_URL
        reset_link = f"{base_url}/reset-password?token={raw_token}"
        delivery = email_service.send_password_reset_email(
            to_email=user.email,
            reset_link=reset_link,
            expire_minutes=config.PASSWORD_RESET_EXPIRE_MINUTES,
        )
        if not delivery.get("sent"):
            invalidate_password_reset_token(db, raw_token)
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="We could not send the password reset email right now. Please try again later.",
            )

    return {
        "message": "If an account exists for this email address, you will receive a password reset link shortly.",
        "email_dispatched": True,
        "expires_in_minutes": config.PASSWORD_RESET_EXPIRE_MINUTES,
    }

@router.get("/reset-password/validate")
def validate_reset_token(
    token: str = Query(..., min_length=10),
    db: Session = Depends(get_db),
):
    validate_password_reset_token(db, token.strip())
    return {"valid": True, "message": "Password reset link is valid."}

@router.post("/reset-password")
def reset_password(
    payload: ResetPasswordRequest,
    response: Response = None,
    db: Session = Depends(get_db),
):
    if payload.new_password != payload.confirm_password:
        raise HTTPException(status_code=400, detail="Passwords do not match.")

    reset_password_with_token(db, payload.token.strip(), payload.new_password)
    if response is not None:
        clear_auth_cookie(response)
    return {
        "message": "Your password has been successfully updated. You can now sign in using your new password."
    }
