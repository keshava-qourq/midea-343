"""POST /auth/signup: create an account and sign the new user in.

Validates the request (blank fields and an invalid email format are already rejected by
`SignupRequest`, AC-004), enforces unique email and username (AC-002, AC-003), hashes the
password (NFR-002) and signs the new user in immediately (AC-001).
"""

from typing import Annotated

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.auth import USER_ROLE, create_user, find_user, find_user_by_username, issue_token
from app.database import get_db
from app.errors import EMAIL_IN_USE, USERNAME_TAKEN, ApiException
from app.schemas import ErrorResponse, SignupRequest, SignupResponse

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

    token = issue_token(user)
    return SignupResponse(token=token, id=user.id, email=user.email, username=user.username or "")
