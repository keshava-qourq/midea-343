"""POST /auth/signup, POST /auth/login, POST /auth/logout.

Signup validates the request (blank fields and an invalid email format are already
rejected by `SignupRequest`, AC-004), enforces unique email and username (AC-002,
AC-003), hashes the password (NFR-002) and signs the new user in immediately (AC-001).

Login checks the given email and password against the stored account (AC-005), and
refuses a wrong password, an unregistered email or a banned user alike with the same
generic error (AC-006, NFR-004): the response never reveals which of those it was.
Logout ends the caller's current session so it can no longer be used (AC-007).
"""

from typing import Annotated

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.auth import (
    USER_ROLE,
    create_user,
    current_session,
    find_user,
    find_user_by_username,
    issue_session,
    verify_password,
)
from app.database import get_db
from app.errors import (
    ACCOUNT_BANNED,
    AUTH_REQUIRED,
    EMAIL_IN_USE,
    INVALID_CREDENTIALS,
    USERNAME_TAKEN,
    ApiException,
)
from app.models import Session as SessionModel
from app.schemas import (
    ErrorResponse,
    LoginRequest,
    LoginResponse,
    LogoutResponse,
    SignupRequest,
    SignupResponse,
)

router = APIRouter(prefix="/auth", tags=["Auth"])


@router.post(
    "/signup",
    response_model=SignupResponse,
    status_code=201,
    responses={
        USERNAME_TAKEN.status: {"model": ErrorResponse, "description": USERNAME_TAKEN.message},
        EMAIL_IN_USE.status: {"model": ErrorResponse, "description": EMAIL_IN_USE.message},
    },
)
def signup(body: SignupRequest, session: Annotated[Session, Depends(get_db)]) -> SignupResponse:
    """Create the account described by `body` and sign the new user in."""
    email = body.email.strip().lower()
    username = body.username.strip()

    if find_user_by_username(session, username) is not None:
        raise ApiException(USERNAME_TAKEN)
    if find_user(session, email) is not None:
        raise ApiException(EMAIL_IN_USE)

    user = create_user(
        session, email=email, username=username, password=body.password, role=USER_ROLE
    )
    session.commit()

    token = issue_session(session, user)
    session.commit()
    return SignupResponse(token=token, id=user.id, email=user.email, username=user.username or "")


@router.post(
    "/login",
    response_model=LoginResponse,
    responses={
        INVALID_CREDENTIALS.status: {
            "model": ErrorResponse,
            "description": INVALID_CREDENTIALS.message,
        },
        ACCOUNT_BANNED.status: {
            "model": ErrorResponse,
            "description": ACCOUNT_BANNED.message,
        },
    },
)
def login(body: LoginRequest, session: Annotated[Session, Depends(get_db)]) -> LoginResponse:
    """Check credentials and issue a new session token (AC-005, AC-006). A wrong
    password and an unregistered email both raise the same `INVALID_CREDENTIALS`, so the
    response never reveals which of those it was (NFR-004); a banned account's correct
    credentials instead raise `ACCOUNT_BANNED`, which states specifically that the
    account is banned (AC-051, TC-146)."""
    email = body.email.strip().lower()
    user = find_user(session, email)
    if user is None or not verify_password(body.password, user.password_hash or ""):
        raise ApiException(INVALID_CREDENTIALS)
    if user.banned:
        raise ApiException(ACCOUNT_BANNED)

    token = issue_session(session, user)
    session.commit()
    return LoginResponse(token=token)


@router.post(
    "/logout",
    response_model=LogoutResponse,
    responses={
        AUTH_REQUIRED.status: {"model": ErrorResponse, "description": AUTH_REQUIRED.message},
    },
)
def logout(
    row: Annotated[SessionModel, Depends(current_session)],
    session: Annotated[Session, Depends(get_db)],
) -> LogoutResponse:
    """End the caller's current session (AC-007): the token that was used to reach this
    route no longer grants access afterwards."""
    session.delete(row)
    session.commit()
    return LogoutResponse()
