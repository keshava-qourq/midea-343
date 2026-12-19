"""GET /explore.

Recent public photos from all users, not limited to those the caller follows
(AC-039), excluding any photo removed by moderation or by its owner and any photo
owned by a banned user (AC-040).
"""

from typing import Annotated

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session as DbSession

from app.auth import current_user
from app.database import get_db
from app.errors import AUTH_REQUIRED
from app.models import User
from app.schemas import ExploreResponse
from app.services import explore_photos_page

router = APIRouter(tags=["Explore"])


@router.get(
    "/explore",
    response_model=ExploreResponse,
    responses={401: {"description": AUTH_REQUIRED.message}},
)
def get_explore(
    user: Annotated[User, Depends(current_user)],
    db: Annotated[DbSession, Depends(get_db)],
    cursor: str | None = None,
) -> ExploreResponse:
    """Recent public photos from across the network, newest first (AC-039), excluding
    photos removed by moderation or by their owner and photos owned by banned users
    (AC-040)."""
    from app.routers.photos import _to_response

    photos, next_cursor = explore_photos_page(db, cursor)
    items = [_to_response(photo, photo.owner, db, user) for photo in photos]
    return ExploreResponse(items=items, next_cursor=next_cursor)
