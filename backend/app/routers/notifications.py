"""GET /notifications: the signed-in caller's in-app notifications.

US-010 records a notification for the photo's owner when someone else likes it
(AC-031); US-011 records one when someone else comments on it (AC-034). This lists
them for the recipient, newest first, so an owner can see who liked or commented on
their photos.
"""

from typing import Annotated

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session as DbSession

from app.api_model import ApiModel
from app.auth import current_user
from app.database import get_db
from app.models import User
from app.services import list_notifications_for_recipient

router = APIRouter(tags=["Notifications"])


class NotificationResponse(ApiModel):
    """One in-app notification: what happened, who did it, and on which photo, if any
    (AC-031, AC-034)."""

    id: str
    type: str
    actor_username: str
    photo_id: str | None = None
    is_read: bool = False
    created_at: str


class NotificationListResponse(ApiModel):
    """What GET /notifications returns: every notification addressed to the caller,
    newest first."""

    items: list[NotificationResponse] = []


@router.get("/notifications", response_model=NotificationListResponse)
def list_notifications(
    user: Annotated[User, Depends(current_user)],
    db: Annotated[DbSession, Depends(get_db)],
) -> NotificationListResponse:
    """Every notification addressed to the caller, newest first (AC-031, AC-034)."""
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
