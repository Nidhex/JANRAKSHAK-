from dataclasses import dataclass
from urllib.parse import urlparse

import jwt
from fastapi import Depends, HTTPException, Request, status
from sqlalchemy.orm import Session

from ..core.config import get_settings
from ..core.database import get_db
from ..core.security import decode_access_token
from ..models.user import User
from ..repositories.auth_repository import AuthRepository


@dataclass
class AuthSession:
    user: User
    jti: str
    exp: int


def verify_csrf_origin(request: Request) -> None:
    """Protect cookie-authenticated state-changing requests via Origin/Referer check."""
    if request.method in {"GET", "HEAD", "OPTIONS"}:
        return

    settings = get_settings()
    allowed_origins = set(settings.cors_origins_list)
    origin = request.headers.get("origin")
    if origin:
        if origin not in allowed_origins:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Origin not allowed.",
            )
        return

    referer = request.headers.get("referer")
    if referer:
        parsed = urlparse(referer)
        referer_origin = f"{parsed.scheme}://{parsed.netloc}"
        if referer_origin not in allowed_origins:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Referer origin not allowed.",
            )


def get_current_session(
    request: Request,
    db: Session = Depends(get_db),
) -> AuthSession:
    settings = get_settings()
    token = request.cookies.get(settings.AUTH_COOKIE_NAME)
    if not token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required.",
        )

    verify_csrf_origin(request)

    try:
        payload = decode_access_token(token)
    except jwt.ExpiredSignatureError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Session has expired. Please log in again.",
        )
    except jwt.PyJWTError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid authentication session.",
        )

    jti = str(payload.get("jti", ""))
    user_id = str(payload.get("sub", ""))
    exp = int(payload.get("exp", 0))

    repo = AuthRepository(db)
    if repo.is_jti_revoked(jti):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Session has been logged out. Please log in again.",
        )

    user = repo.get_user_by_id(user_id)
    if not user or not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Account is unavailable.",
        )

    return AuthSession(user=user, jti=jti, exp=exp)


def get_current_user(session: AuthSession = Depends(get_current_session)) -> User:
    return session.user
