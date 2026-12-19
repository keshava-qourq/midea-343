"""POST /admin/users/{id}/ban.

Admin-only: ban a user, which ends their active sessions immediately (NFR-003) and
makes their correct credentials refused at the next login with the same generic
invalid-credentials error as a wrong password (AC-006).
"""

from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session as DbSession

from app.api_model import ApiModel
from app.auth import current_admin, revoke_all_sessions
from app.database import get_db
from app.models import User

router = APIRouter(prefix="/admin", tags=["Admin"])


class BanUserResponse(ApiModel):
    message: str = "User banned."


@router.post("/users/{id}/ban", response_model=BanUserResponse)
def ban_user(
    id: str,
    admin: Annotated[User, Depends(current_admin)],
    db: Annotated[DbSession, Depends(get_db)],
) -> BanUserResponse:
    """Ban the user named by `id`, ending every active session of theirs (NFR-003)."""
    user = db.get(User, id)
    if user is None:
        raise HTTPException(404, "User not found.")
    user.banned = True
    revoke_all_sessions(db, user)
    db.commit()
    return BanUserResponse()
