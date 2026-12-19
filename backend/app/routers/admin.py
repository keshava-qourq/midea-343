"""POST /admin/users/{id}/ban, and the moderation queue endpoints (US-016).

Admin-only: ban a user, which ends their active sessions immediately (NFR-003) and
makes their correct credentials refused at the next login with the same generic
invalid-credentials error as a wrong password (AC-006). Admin-only also: list the
reported photos and comments in the moderation queue with their reason and reporter
count (AC-047), denied to any non-admin (AC-048, NFR-006); and remove a reported item
everywhere and resolve its report (AC-049).
"""

from typing import Annotated

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session as DbSession

from app.api_model import ApiModel
from app.auth import current_admin, revoke_all_sessions
from app.database import get_db
from app.errors import REPORT_NOT_FOUND, USER_NOT_FOUND, ApiException
from app.models import User
from app.schemas import (
    ErrorResponse,
    ModerationQueueItem,
    ModerationQueueResponse,
    ModerationRemoveResponse,
)
from app.services import get_report_or_404, list_moderation_queue, resolve_report

router = APIRouter(prefix="/admin", tags=["Admin"])


class BanUserResponse(ApiModel):
    message: str = "User banned."


@router.post(
    "/users/{id}/ban",
    response_model=BanUserResponse,
    responses={
        USER_NOT_FOUND.status: {"model": ErrorResponse, "description": USER_NOT_FOUND.message},
    },
)
def ban_user(
    id: str,
    admin: Annotated[User, Depends(current_admin)],
    db: Annotated[DbSession, Depends(get_db)],
) -> BanUserResponse:
    """Ban the user named by `id`, ending every active session of theirs (NFR-003),
    blocking their further sign-in (AC-051) and hiding their content from public views
    (AC-050). Denied to a non-admin caller by `current_admin` (AC-052, NFR-006)."""
    user = db.get(User, id)
    if user is None:
        raise ApiException(USER_NOT_FOUND)
    user.banned = True
    revoke_all_sessions(db, user)
    db.commit()
    return BanUserResponse()


@router.get("/moderation/queue", response_model=ModerationQueueResponse)
def get_moderation_queue(
    admin: Annotated[User, Depends(current_admin)],
    db: Annotated[DbSession, Depends(get_db)],
) -> ModerationQueueResponse:
    """List every unresolved reported photo and comment, with its reason and reporter
    count, for admin review (AC-047). Denied to a non-admin caller by `current_admin`
    (AC-048, NFR-006)."""
    entries = list_moderation_queue(db)
    items = [
        ModerationQueueItem(
            report_id=entry.report_id,
            target_type=entry.target_type,
            photo_id=entry.photo_id,
            comment_id=entry.comment_id,
            reason=entry.reason,
            reporter_count=entry.reporter_count,
            created_at=entry.created_at.isoformat(),
        )
        for entry in entries
    ]
    return ModerationQueueResponse(items=items)


@router.post(
    "/moderation/{report_id}/remove",
    response_model=ModerationRemoveResponse,
    responses={
        REPORT_NOT_FOUND.status: {
            "model": ErrorResponse,
            "description": REPORT_NOT_FOUND.message,
        },
    },
)
def remove_reported_content(
    report_id: str,
    admin: Annotated[User, Depends(current_admin)],
    db: Annotated[DbSession, Depends(get_db)],
) -> ModerationRemoveResponse:
    """Remove the content named by the report `report_id` everywhere in the app and
    resolve the report (AC-049). Denied to a non-admin caller by `current_admin`
    (AC-048, NFR-006)."""
    report = get_report_or_404(db, report_id)
    resolve_report(db, report)
    return ModerationRemoveResponse(report_id=report_id)
