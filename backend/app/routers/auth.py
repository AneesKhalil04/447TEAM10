from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.auth import CurrentUser
from app.config import Settings, get_settings
from app.db import get_db
from app.models import StaffUser
from app.schemas.auth import LoginRequest, PasswordChange, UserOut
from app.security import SESSION_COOKIE, create_session_token, hash_password, verify_password
from app.services.login_limiter import login_limiter
from app.services.user_service import UserError, change_own_password

router = APIRouter(prefix="/auth", tags=["auth"])

# Checked against when the username is unknown, so both failures take the same time.
_DUMMY_HASH = hash_password("not-a-real-password")


def _set_session_cookie(response: Response, user: StaffUser, settings: Settings) -> None:
    response.set_cookie(
        SESSION_COOKIE,
        create_session_token(user.id, user.session_version, settings),
        max_age=settings.session_hours * 3600,
        httponly=True,
        secure=settings.cookie_secure,
        samesite=settings.cookie_samesite,
    )


@router.post(
    "/login",
    response_model=UserOut,
    responses={429: {"description": "Too many failed attempts; try again later"}},
)
def login(
    credentials: LoginRequest,
    request: Request,
    response: Response,
    db: Annotated[Session, Depends(get_db)],
    settings: Annotated[Settings, Depends(get_settings)],
) -> UserOut:
    """Check a username and password and start an 8-hour session cookie."""
    username = credentials.username.strip().lower()
    address = request.client.host if request.client else "unknown"
    window = settings.login_lockout_minutes * 60
    wait = login_limiter.retry_after(username, address, settings.login_max_failures, window)
    if wait:
        minutes = -(-wait // 60)
        raise HTTPException(
            status.HTTP_429_TOO_MANY_REQUESTS,
            f"Too many failed sign-in attempts. Try again in {minutes} minute(s).",
            headers={"Retry-After": str(wait)},
        )

    user = db.scalar(select(StaffUser).where(StaffUser.username == username))
    password_ok = verify_password(user.password_hash if user else _DUMMY_HASH, credentials.password)
    if user is None or not password_ok or not user.is_active:
        login_limiter.record_failure(username, address, window)
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Incorrect username or password.")

    login_limiter.clear(username, address)
    _set_session_cookie(response, user, settings)
    return UserOut.from_user(user)


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
def logout(response: Response, settings: Annotated[Settings, Depends(get_settings)]) -> None:
    response.delete_cookie(
        SESSION_COOKIE,
        httponly=True,
        secure=settings.cookie_secure,
        samesite=settings.cookie_samesite,
    )


@router.get("/me", response_model=UserOut)
def me(user: CurrentUser) -> UserOut:
    return UserOut.from_user(user)


@router.post("/password", status_code=status.HTTP_204_NO_CONTENT)
def change_password(
    body: PasswordChange,
    response: Response,
    user: CurrentUser,
    db: Annotated[Session, Depends(get_db)],
    settings: Annotated[Settings, Depends(get_settings)],
) -> None:
    """Change your own password. Signs out your other sessions but keeps this one."""
    try:
        change_own_password(db, user, body.current_password, body.new_password)
    except UserError as error:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, str(error)) from error
    _set_session_cookie(response, user, settings)
