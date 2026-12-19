"""GET /notifications: the signed-in caller's in-app notifications.

US-010 records a notification for the photo's owner when someone else likes it
(AC-031); US-011 records one when someone else comments on it (AC-034); US-014 adds one
when someone else follows the recipient (AC-042), and requires the list to be ordered
newest first and marked read once viewed (AC-043), with no notification ever created
for the recipient's own actions (AC-044).
"""

from typing import Annotated

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session as DbSession

from app.auth import current_user
from app.database import get_db
from app.errors import AUTH_REQUIRED
from app.models import User
from app.schemas import NotificationListResponse, NotificationResponse
from app.services import list_notifications_for_recipient

router = APIRouter(tags=["Notifications"])


@router.get(
    "/notifications",
    response_model=NotificationListResponse,
    responses={401: {"description": AUTH_REQUIRED.message}},
)
def list_notifications(
    user: Annotated[User, Depends(current_user)],
    db: Annotated[DbSession, Depends(get_db)],
) -> NotificationListResponse:
    """Every notification addressed to the caller, newest first, marked as read once
    this call has returned them (AC-042, AC-043)."""
    notifications = list_notifications_for_recipient(db, user.id)
    items = []
    for notification in notifications:
        actor = db.get(User, notification.actor_id)
        items.append(
            NotificationResponse(
                id=notification.id,
                type=notification.type,
                actor_username=(actor.username or actor.email) if actor else "",
                photo_id=notification.photo_id,
                is_read=notification.is_read,
                created_at=notification.created_at.isoformat(),
            )
        )
    return NotificationListResponse(items=items)
