"""PATCH /me/profile, POST /me/avatar, and the plain route that serves an avatar's
bytes.

Updating the bio rejects anything over the allowed length with a message stating that
limit (AC-014), as a standard FastAPI 422 validation error raised by
`ProfileUpdateRequest` before this router runs. Uploading an avatar stores a JPG or PNG
within the allowed size in Amazon S3 and updates the caller's avatar reference
(AC-013); a file that is not JPG/PNG or is too large is rejected with
`INVALID_AVATAR_FILE` (TC-042, TC-043), leaving the previous avatar untouched.
"""

from typing import Annotated

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from fastapi.responses import Response
from sqlalchemy.orm import Session as DbSession

from app.auth import current_user, find_user_by_username
from app.database import get_db
from app.errors import INVALID_AVATAR_FILE
from app.models import User
from app.schemas import ErrorResponse, ProfileResponse, ProfileUpdateRequest
from app.services import (
    avatar_url,
    default_avatar_bytes,
    load_photo_object,
    store_photo_object,
    validate_avatar_upload,
)

router = APIRouter(tags=["Profile"])


def _to_response(user: User) -> ProfileResponse:
    return ProfileResponse(
        id=str(user.id),
        username=user.username or user.email,
        bio=user.bio or "",
        avatar_url=avatar_url(user),
        display_name=user.display_name,
    )


@router.get("/me", response_model=ProfileResponse)
def get_me(user: Annotated[User, Depends(current_user)]) -> ProfileResponse:
    """The signed-in caller's own profile (architecture spec `GET /me`): the same shape
    PATCH /me/profile and POST /me/avatar already return, so a client can read back the
    current avatar and bio without changing either first (TC-040, TC-042, TC-043,
    TC-045)."""
    return _to_response(user)


@router.patch("/me/profile", response_model=ProfileResponse)
def update_profile(
    body: ProfileUpdateRequest,
    user: Annotated[User, Depends(current_user)],
    db: Annotated[DbSession, Depends(get_db)],
) -> ProfileResponse:
    """Save the caller's new bio (AC-014) and display name (US-012):
    `ProfileUpdateRequest` has already rejected anything over BIO_MAX_LENGTH or
    DISPLAY_NAME_MAX_LENGTH, stating the limit, before this handler runs."""
    user.bio = body.bio
    user.display_name = body.display_name
    db.commit()
    db.refresh(user)
    return _to_response(user)


@router.post(
    "/me/avatar",
    response_model=ProfileResponse,
    responses={
        INVALID_AVATAR_FILE.status: {
            "model": ErrorResponse,
            "description": INVALID_AVATAR_FILE.message,
        },
    },
)
def upload_avatar(
    user: Annotated[User, Depends(current_user)],
    db: Annotated[DbSession, Depends(get_db)],
    file: Annotated[UploadFile, File()],
) -> ProfileResponse:
    """Store the uploaded JPG/PNG avatar in S3 and update the caller's avatar reference
    (AC-013); a file that is not JPG/PNG or is too large is rejected with
    INVALID_AVATAR_FILE, leaving the previous avatar untouched (TC-042, TC-043)."""
    data = file.file.read()
    ext = validate_avatar_upload(file.content_type, data)
    content_type = (file.content_type or "").lower()
    key = f"avatars/{user.id}.{ext}"
    store_photo_object(key, data, content_type)
    user.avatar_key = key
    user.avatar_content_type = content_type
    db.commit()
    db.refresh(user)
    return _to_response(user)


@router.get("/users/{username}/avatar/image", include_in_schema=False)
def get_avatar_image(username: str, db: Annotated[DbSession, Depends(get_db)]) -> Response:
    """The avatar bytes `avatar_url` points at (AC-013)."""
    target = find_user_by_username(db, username)
    if target is None or not target.avatar_key:
        raise HTTPException(status_code=404, detail="No avatar for this user.")
    return Response(
        content=load_photo_object(target.avatar_key),
        media_type=target.avatar_content_type or "image/jpeg",
    )


@router.get("/static/avatars/default-placeholder.png", include_in_schema=False)
def get_default_avatar_image() -> Response:
    """The default placeholder avatar shown in place of `avatar_url` when a user has
    never uploaded one (AC-015, AC-017, TC-047), served the same way an uploaded
    avatar is: no Authorization header required."""
    return Response(content=default_avatar_bytes(), media_type="image/png")
