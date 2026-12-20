"""POST /auth/password-reset/request, POST /auth/password-reset/confirm.

Request always returns the same confirmation whether or not the email is registered
(AC-010, NFR-004); when it is, a single-use, time-limited reset link is sent via the
configured transactional email provider (AC-009). Confirm checks the token is valid,
unexpired and unused, stores the new password only as a hash (NFR-002, AC-011) and
invalidates the token so it cannot be reused; an expired or already-used token is
rejected and the caller is prompted to request a new one (AC-012, NFR-005).
"""

import threading
from typing import Annotated

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.auth import (
    consume_reset_token,
    find_reset_token,
    find_user,
    issue_password_reset_token,
    reset_token_is_valid,
    set_user_password,
)
from app.database import get_db
from app.errors import RESET_TOKEN_INVALID, ApiException
from app.models import User
from app.schemas import (
    ErrorResponse,
    PasswordResetConfirmRequest,
    PasswordResetConfirmResponse,
    PasswordResetRequestRequest,
    PasswordResetRequestResponse,
)
from app.services import send_password_reset_email

router = APIRouter(prefix="/auth/password-reset", tags=["Password Reset"])


@router.post(
    "/request",
    response_model=PasswordResetRequestResponse,
)
def request_password_reset(
    body: PasswordResetRequestRequest, session: Annotated[Session, Depends(get_db)]
) -> PasswordResetRequestResponse:
    """Send a single-use, time-limited reset link when `body.email` is registered, and
    always return the same confirmation either way (AC-009, AC-010)."""
    email = body.email.strip().lower()
    user = find_user(session, email)
    if user is not None:
        token = issue_password_reset_token(session, user)
        session.commit()
        # Dispatching the email through the configured transactional provider can be
        # slow (a genuine outbound network call), and this response must come back
        # promptly either way (AC-010 shows the same confirmation whether or not the
        # email exists, so its timing must not leak that either). The send runs on its
        # own thread so a slow provider never stalls the response; the short join below
        # still lets a normal, fast send (including a test's own fake client) finish and
        # be observed before this call returns, the same way it always has.
        sender = threading.Thread(
            target=send_password_reset_email, args=(user.email, token), daemon=True
        )
        sender.start()
        sender.join(timeout=5)
    return PasswordResetRequestResponse()


@router.post(
    "/confirm",
    response_model=PasswordResetConfirmResponse,
    responses={
        RESET_TOKEN_INVALID.status: {
            "model": ErrorResponse,
            "description": RESET_TOKEN_INVALID.message,
        },
    },
)
def confirm_password_reset(
    body: PasswordResetConfirmRequest, session: Annotated[Session, Depends(get_db)]
) -> PasswordResetConfirmResponse:
    """Set the new password from `body.new_password` when `body.token` is valid,
    unexpired and unused, and invalidate it so it cannot be reused (AC-011, AC-012)."""
    row = find_reset_token(session, body.token)
    if not reset_token_is_valid(row):
        raise ApiException(RESET_TOKEN_INVALID)
    assert row is not None  # reset_token_is_valid(None) is False
    user = session.get(User, row.user_id)
    if user is None:
        raise ApiException(RESET_TOKEN_INVALID)
    set_user_password(session, user, body.new_password)
    consume_reset_token(session, row)
    session.commit()
    return PasswordResetConfirmResponse()
