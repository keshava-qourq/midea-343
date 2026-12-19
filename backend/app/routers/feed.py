"""GET /feed.

Home feed of photos from followed users, newest first (AC-005: a signed-in user's
session grants access to this route). The follow/photo feature this story depends on
is not wired up yet, so every caller currently sees the empty-state: that is exactly
right for a user who follows no one, which the architecture spec calls out by name.
"""

from typing import Annotated

from fastapi import APIRouter, Depends

from app.api_model import ApiModel
from app.auth import current_user
from app.models import User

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
def get_feed(user: Annotated[User, Depends(current_user)]) -> FeedResponse:
    """The signed-in caller's home feed (AC-005). Empty until photos and follows exist."""
    return FeedResponse(items=[], next_cursor=None)
