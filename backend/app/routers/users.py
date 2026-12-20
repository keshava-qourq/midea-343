"""GET /users/{username} and GET /users/{username}/photos.

Public profile: avatar, bio, follower/following counts, and -- only for the signed-in
owner looking at their own profile -- edit-profile and delete-photo permission flags
(AC-016, AC-018). Paginated photo grid for a user, newest first, with an empty-state
when they have not uploaded any photos (AC-016, AC-017). Both are public: an anonymous
caller may view them, so the session token on the request, if any, is only used to
decide the own-profile flags, never to refuse the request.
"""

from datetime import UTC, datetime
from typing import Annotated

from fastapi import APIRouter, Depends
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session as DbSession

from app.auth import SESSION_LIFETIME, current_user, find_session_by_token
from app.database import get_db
from app.errors import AUTH_REQUIRED, NOT_FOLLOWING, USER_NOT_FOUND
from app.models import User
from app.schemas import (
    SEARCH_NO_RESULTS_MESSAGE,
    ErrorResponse,
    FollowResponse,
    PhotoResponse,
    PublicProfileResponse,
    UserPhotosResponse,
    UserSearchResponse,
    UserSearchResult,
)
from app.services import follow_user as follow_user_service
from app.services import (
    followers_count,
    following_count,
    get_user_by_username_or_404,
    has_liked,
    is_own_profile,
    likes_count,
    list_comments_for_photo,
    public_avatar_url,
    search_users,
    user_photos_page,
)
from app.services import unfollow_user as unfollow_user_service

router = APIRouter(tags=["Profiles"])

_optional_bearer = HTTPBearer(auto_error=False)


def optional_current_user(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(_optional_bearer)],
    db: Annotated[DbSession, Depends(get_db)],
) -> User | None:
    """The signed-in caller, or None for an anonymous one or an expired/unknown token.

    Unlike app.auth.current_user, a missing or invalid token is never refused here:
    GET /users/{username} and GET /users/{username}/photos are public (AC-016), and only
    need to know who is asking in order to set the own-profile flags (AC-018).
    """
    if credentials is None:
        return None
    row = find_session_by_token(db, credentials.credentials)
    if row is None:
        return None
    last_seen = row.last_seen_at
    if last_seen.tzinfo is None:
        last_seen = last_seen.replace(tzinfo=UTC)
    if datetime.now(UTC) - last_seen > SESSION_LIFETIME:
        return None
    user = db.get(User, row.user_id)
    if user is None or user.banned:
        return None
    return user


@router.get(
    "/users/{username}",
    response_model=PublicProfileResponse,
    responses={
        USER_NOT_FOUND.status: {
            "model": ErrorResponse,
            "description": USER_NOT_FOUND.message,
        },
    },
)
def get_public_profile(
    username: str,
    viewer: Annotated[User | None, Depends(optional_current_user)],
    db: Annotated[DbSession, Depends(get_db)],
) -> PublicProfileResponse:
    """The public profile named `username`: avatar, bio and follower/following counts
    (AC-016), an empty bio and the default placeholder avatar when neither has ever
    been set (AC-017), 404 when no such user exists (TC-061), and
    `can_edit_profile`/`can_delete_photos` set True only when `viewer` is this same
    user viewing their own profile (AC-018, TC-065, TC-066)."""
    target = get_user_by_username_or_404(db, username)
    is_owner = is_own_profile(viewer, target)
    return PublicProfileResponse(
        id=target.id,
        username=target.username or target.email,
        bio=target.bio or "",
        avatar_url=public_avatar_url(target),
        followers_count=followers_count(db, target.id),
        following_count=following_count(db, target.id),
        can_edit_profile=is_owner,
        can_delete_photos=is_owner,
    )


@router.get(
    "/users/{username}/photos",
    response_model=UserPhotosResponse,
    responses={
        USER_NOT_FOUND.status: {
            "model": ErrorResponse,
            "description": USER_NOT_FOUND.message,
        },
    },
)
def get_user_photos(
    username: str,
    viewer: Annotated[User | None, Depends(optional_current_user)],
    db: Annotated[DbSession, Depends(get_db)],
    cursor: str | None = None,
) -> UserPhotosResponse:
    """The photo grid for `username`, newest first (AC-016), or an empty `items` list
    when they have not uploaded any (AC-017); 404 when no such user exists. Each photo's
    `can_delete` is True only when `viewer` is this same user, the owner, viewing their
    own grid (AC-018, TC-054)."""
    target = get_user_by_username_or_404(db, username)
    owner_name = target.username or target.email
    is_owner = is_own_profile(viewer, target)
    photos, next_cursor = user_photos_page(db, target.id, cursor)
    items = [
        PhotoResponse(
            id=photo.id,
            owner_username=owner_name,
            caption=photo.caption,
            status=photo.status,
            photo_url=f"/photos/{photo.id}/image",
            thumbnail_url=f"/photos/{photo.id}/thumbnail" if photo.thumbnail_key else None,
            likes_count=likes_count(db, photo.id),
            comments_count=len(list_comments_for_photo(db, photo.id)),
            created_at=photo.created_at.isoformat(),
            can_delete=is_owner,
            liked_by_me=viewer is not None and has_liked(db, photo.id, viewer.id),
        )
        for photo in photos
    ]
    return UserPhotosResponse(items=items, next_cursor=next_cursor)


@router.post(
    "/users/{username}/follow",
    response_model=FollowResponse,
    responses={
        USER_NOT_FOUND.status: {
            "model": ErrorResponse,
            "description": USER_NOT_FOUND.message,
        },
    },
)
def follow_user(
    username: str,
    current: Annotated[User, Depends(current_user)],
    db: Annotated[DbSession, Depends(get_db)],
) -> FollowResponse:
    """Follow `username` instantly, no approval needed (AC-025): the caller follows them
    immediately and their photos become eligible for the caller's home feed. Following
    twice is a no-op, not an error. 404 when no such user exists (TC-088)."""
    target = get_user_by_username_or_404(db, username)
    follow_user_service(db, current, target)
    return FollowResponse(
        username=target.username or target.email,
        is_following=True,
        followers_count=followers_count(db, target.id),
    )


@router.delete(
    "/users/{username}/follow",
    response_model=FollowResponse,
    responses={
        USER_NOT_FOUND.status: {
            "model": ErrorResponse,
            "description": USER_NOT_FOUND.message,
        },
        NOT_FOLLOWING.status: {
            "model": ErrorResponse,
            "description": NOT_FOLLOWING.message,
        },
    },
)
def unfollow_user(
    username: str,
    current: Annotated[User, Depends(current_user)],
    db: Annotated[DbSession, Depends(get_db)],
) -> FollowResponse:
    """Stop following `username` (AC-026): their photos no longer appear in the caller's
    home feed. Rejected when the caller does not currently follow them (TC-091)."""
    target = get_user_by_username_or_404(db, username)
    unfollow_user_service(db, current, target)
    return FollowResponse(
        username=target.username or target.email,
        is_following=False,
        followers_count=followers_count(db, target.id),
    )


@router.get(
    "/search/users",
    response_model=UserSearchResponse,
    responses={
        AUTH_REQUIRED.status: {
            "model": ErrorResponse,
            "description": AUTH_REQUIRED.message,
        },
    },
)
def search_users_endpoint(
    q: str,
    current: Annotated[User, Depends(current_user)],
    db: Annotated[DbSession, Depends(get_db)],
) -> UserSearchResponse:
    """Users whose username or display name matches `q` (AC-037), each with their
    avatar and username so the caller can visit their profile; an empty `items` list
    with `empty_state_message` set when none match (AC-038). Requires a signed-in
    session (TC-108)."""
    matches = search_users(db, q)
    items = [
        UserSearchResult(
            username=match.username or match.email,
            avatar_url=public_avatar_url(match),
        )
        for match in matches
    ]
    return UserSearchResponse(
        items=items,
        empty_state_message=None if items else SEARCH_NO_RESULTS_MESSAGE,
    )
