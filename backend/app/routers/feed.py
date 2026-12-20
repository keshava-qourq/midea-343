"""GET /feed.

Home feed of photos from followed users, newest first (AC-028): eligible from the
moment the caller follows someone with photos, and ordered so a newly uploaded photo
from a followed user appears at the top on the next fetch (AC-030). Empty, with a
prompt to find people to follow or visit explore, when the caller follows no one or
those they follow have no photos (AC-029).
"""

from typing import Annotated

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session as DbSession

from app.auth import current_user
from app.database import get_db
from app.errors import AUTH_REQUIRED
from app.models import Photo, User
from app.schemas import FEED_EMPTY_STATE_MESSAGE, FeedItem, FeedResponse
from app.services import feed_photos_page, likes_count, list_comments_for_photo

router = APIRouter(tags=["Feed"])


def _to_feed_item(photo: Photo, db: DbSession) -> FeedItem:
    owner = photo.owner
    return FeedItem(
        id=photo.id,
        photo_url=f"/photos/{photo.id}/image",
        thumbnail_url=f"/photos/{photo.id}/thumbnail" if photo.thumbnail_key else None,
        caption=photo.caption,
        owner_username=owner.username or owner.email,
        likes_count=likes_count(db, photo.id),
        comments_count=len(list_comments_for_photo(db, photo.id)),
        created_at=photo.created_at.isoformat(),
    )


@router.get(
    "/feed",
    response_model=FeedResponse,
    responses={401: {"description": AUTH_REQUIRED.message}},
)
def get_feed(
    user: Annotated[User, Depends(current_user)],
    db: Annotated[DbSession, Depends(get_db)],
    cursor: str | None = None,
) -> FeedResponse:
    """The signed-in caller's home feed, newest first (AC-028, AC-030); an empty `items`
    list with `empty_state_message` set when the caller follows no one, or those they
    follow have no photos (AC-029)."""
    photos, next_cursor = feed_photos_page(db, user.id, cursor)
    items = [_to_feed_item(photo, db) for photo in photos]
    return FeedResponse(
        items=items,
        empty_state_message=None if items else FEED_EMPTY_STATE_MESSAGE,
        next_cursor=next_cursor,
    )
