"""GET /feed.

Home feed of photos from followed users, newest first (AC-005: a signed-in user's
session grants access to this route; AC-025: following a user makes their photos
eligible for the feed; AC-026: unfollowing removes them again). Empty for a caller who
follows no one, or who follows only users with no photos.
"""

from typing import Annotated

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session as DbSession

from app.api_model import ApiModel
from app.auth import current_user
from app.database import get_db
from app.models import User
from app.services import feed_photos_page

router = APIRouter(tags=["Feed"])


class FeedItem(ApiModel):
    id: str
    photo_url: str
    caption: str
    owner_username: str
    created_at: str


class FeedResponse(ApiModel):
    """What GET /feed returns: the home feed, newest first, or the empty state."""

    items: list[FeedItem] = []
    next_cursor: str | None = None


@router.get("/feed", response_model=FeedResponse)
def get_feed(
    user: Annotated[User, Depends(current_user)],
    db: Annotated[DbSession, Depends(get_db)],
    cursor: str | None = None,
) -> FeedResponse:
    """The signed-in caller's home feed (AC-005): photos from users they follow,
    newest first, eligible from the moment they follow (AC-025) and removed as soon as
    they unfollow (AC-026). Empty until the caller follows someone with photos."""
    photos, next_cursor = feed_photos_page(db, user.id, cursor)
    items = [
        FeedItem(
            id=photo.id,
            photo_url=f"/photos/{photo.id}/image",
            caption=photo.caption,
            owner_username=photo.owner.username or photo.owner.email,
            created_at=photo.created_at.isoformat(),
        )
        for photo in photos
    ]
    return FeedResponse(items=items, next_cursor=next_cursor)
