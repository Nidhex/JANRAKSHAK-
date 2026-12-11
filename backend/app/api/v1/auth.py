from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from sqlalchemy.orm import Session

from ...core.config import get_settings
from ...core.database import get_db
from ...core.rate_limit import auth_rate_limiter, resend_rate_limiter
from ...models.user import User
from ...schemas.auth import (
    AIConsentHistoryResponse,
    AIConsentRecordResponse,
    LoginRequest,
    LoginResponse,
    MessageResponse,
    RegisterRequest,
    RegisterResponse,
    ResendVerificationRequest,
    UpdateProfileRequest,
    UserProfileResponse,
    VerifyEmailRequest,
    VerifyEmailResponse,
)
from ...services.auth_service import AuthService
from ...services.email_service import get_email_service
from ..deps import AuthSession, get_current_session, get_current_user, verify_csrf_origin

router = APIRouter(prefix="/auth", tags=["Authentication"])


def _client_key(request: Request, prefix: str) -> str:
    host = request.client.host if request.client else "unknown"
    return f"{prefix}:{host}"


@router.post(
    "/register",
    response_model=RegisterResponse,
    status_code=status.HTTP_201_CREATED,
)
def register(
    payload: RegisterRequest,
    request: Request,
    db: Session = Depends(get_db),
) -> RegisterResponse:
    if not auth_rate_limiter.allow(_client_key(request, "register")):
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many registration attempts. Please try again shortly.",
        )

    settings = get_settings()
    service = AuthService(db, get_email_service())
    user = service.register(
        name=payload.name,
        email=payload.email,
        password=payload.password,
    )
    msg = (
        "Account created. Please check your email for a verification link before logging in."
        if settings.EMAIL_VERIFICATION_REQUIRED
        else "Account created successfully. You can now log in."
    )
    return RegisterResponse(
        id=user.id,
        name=user.name,
        email=user.email,
        email_verified=user.email_verified,
        email_verification_required=settings.EMAIL_VERIFICATION_REQUIRED,
        message=msg,
    )


@router.post("/verify-email", response_model=VerifyEmailResponse)
def verify_email(
    payload: VerifyEmailRequest,
    db: Session = Depends(get_db),
) -> VerifyEmailResponse:
    service = AuthService(db, get_email_service())
    user = service.verify_email(raw_token=payload.token)
    return VerifyEmailResponse(
        message="Email verified successfully. You can now log in.",
        email_verified=user.email_verified,
    )


@router.post(
    "/resend-verification",
    response_model=MessageResponse,
    status_code=status.HTTP_202_ACCEPTED,
)
def resend_verification(
    payload: ResendVerificationRequest,
    request: Request,
    db: Session = Depends(get_db),
) -> MessageResponse:
    if not resend_rate_limiter.allow(_client_key(request, "resend")):
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many verification requests. Please wait a few minutes.",
        )

    service = AuthService(db, get_email_service())
    service.resend_verification(email=payload.email)
    return MessageResponse(
        message="If the account exists and is not yet verified, a verification link has been sent."
    )


@router.post("/login", response_model=LoginResponse)
def login(
    payload: LoginRequest,
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
) -> LoginResponse:
    verify_csrf_origin(request)
    if not auth_rate_limiter.allow(_client_key(request, "login")):
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many login attempts. Please try again shortly.",
        )

    settings = get_settings()
    service = AuthService(db, get_email_service())
    user, token = service.authenticate_and_issue_token(
        email=payload.email,
        password=payload.password,
    )

    response.set_cookie(
        key=settings.AUTH_COOKIE_NAME,
        value=token,
        httponly=True,
        secure=settings.COOKIE_SECURE,
        samesite=settings.COOKIE_SAMESITE,
        max_age=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        path="/",
    )

    return LoginResponse(
        message="Logged in successfully.",
        user=UserProfileResponse.model_validate(user),
    )


@router.post("/logout", response_model=MessageResponse)
def logout(
    response: Response,
    session: AuthSession = Depends(get_current_session),
    db: Session = Depends(get_db),
) -> MessageResponse:
    settings = get_settings()
    service = AuthService(db, get_email_service())
    service.logout(jti=session.jti, user_id=session.user.id, exp_ts=session.exp)

    response.delete_cookie(
        key=settings.AUTH_COOKIE_NAME,
        httponly=True,
        secure=settings.COOKIE_SECURE,
        samesite=settings.COOKIE_SAMESITE,
        path="/",
    )
    return MessageResponse(message="Logged out successfully.")


@router.get("/me", response_model=UserProfileResponse)
def get_me(current_user: User = Depends(get_current_user)) -> UserProfileResponse:
    return UserProfileResponse.model_validate(current_user)


@router.patch("/me", response_model=UserProfileResponse)
def update_me(
    payload: UpdateProfileRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> UserProfileResponse:
    service = AuthService(db, get_email_service())
    updated = service.update_profile(
        user=current_user,
        name=payload.name,
        external_ai_consent=payload.external_ai_consent,
        consent_scope=payload.consent_scope,
        preferred_language=payload.preferred_language,
        complaint_checklist_seen=payload.complaint_checklist_seen,
    )
    return UserProfileResponse.model_validate(updated)


@router.get("/me/ai-consent-history", response_model=AIConsentHistoryResponse)
def get_ai_consent_history(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> AIConsentHistoryResponse:
    service = AuthService(db, get_email_service())
    records = service.get_consent_history(current_user.id)
    return AIConsentHistoryResponse(
        items=[AIConsentRecordResponse.model_validate(r) for r in records]
    )
