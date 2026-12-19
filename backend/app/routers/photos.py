"""POST /photos, GET /photos/{id}, and the plain routes that serve a photo's bytes.

Upload stores the original in Amazon S3 and returns right away with a processing
status (AC-019, AC-022); a background job generates a thumbnail and strips EXIF
location metadata without making the caller wait (NFR-008). A file that is not JPG or
PNG, or that is larger than 5MB, is rejected before anything is stored (AC-020). The
stored and displayed image never carries EXIF GPS/location data (AC-021, NFR-007).
"""

from datetime import UTC, datetime
from typing import Annotated
from uuid import uuid4

from fastapi import APIRouter, Depends, File, Form, UploadFile
from fastapi.responses import Response
from sqlalchemy.orm import Session as DbSession

from app.auth import current_user
from app.database import get_db
from app.errors import INVALID_PHOTO_FILE, PHOTO_DELETE_FORBIDDEN, PHOTO_NOT_FOUND, ApiException
from app.models import Photo, User
from app.schemas import (
    CAPTION_MAX_LENGTH,
    CommentResponse,
    ErrorResponse,
    LikeToggleResponse,
    PhotoDeleteResponse,
    PhotoResponse,
    PhotoUploadResponse,
)
from app.services import (
    PHOTO_STATUS_PROCESSING,
    ensure_photo_owner,
    has_liked,
    likes_count,
    list_comments_for_photo,
    load_photo_object,
    remove_photo,
    schedule_photo_processing,
    store_photo_object,
    toggle_like,
    validate_photo_upload,
)

router = APIRouter(tags=["Photos"])


def _photo_url(photo_id: str) -> str:
    return f"/photos/{photo_id}/image"


def _thumbnail_url(photo_id: str) -> str | None:
    return f"/photos/{photo_id}/thumbnail"


def _to_response(
    photo: Photo, owner: User, db: DbSession, viewer: User | None = None
) -> PhotoResponse:
    comments = list_comments_for_photo(db, photo.id)
    comment_responses = [
        CommentResponse(
            id=comment.id,
            photo_id=comment.photo_id,
            author_username=comment.author.username or comment.author.email,
            text=comment.text,
            created_at=comment.created_at.isoformat(),
            can_delete=viewer is not None
            and (str(comment.author_id) == str(viewer.id) or str(photo.owner_id) == str(viewer.id)),
        )
        for comment in comments
    ]
    return PhotoResponse(
        id=photo.id,
        owner_username=owner.username or owner.email,
        caption=photo.caption,
        status=photo.status,
        photo_url=_photo_url(photo.id),
        thumbnail_url=_thumbnail_url(photo.id) if photo.thumbnail_key else None,
        likes_count=likes_count(db, photo.id),
        comments_count=len(comment_responses),
        comments=comment_responses,
        created_at=photo.created_at.isoformat(),
        can_delete=viewer is not None and str(viewer.id) == str(photo.owner_id),
        liked_by_me=viewer is not None and has_liked(db, photo.id, viewer.id),
    )


@router.post(
    "/photos",
    response_model=PhotoUploadResponse,
    status_code=202,
    responses={
        INVALID_PHOTO_FILE.status: {
            "model": ErrorResponse,
            "description": INVALID_PHOTO_FILE.message,
        },
    },
)
def upload_photo(
    user: Annotated[User, Depends(current_user)],
    db: Annotated[DbSession, Depends(get_db)],
    file: Annotated[UploadFile, File()],
    caption: Annotated[str, Form(max_length=CAPTION_MAX_LENGTH)],
) -> PhotoUploadResponse:
    """Accept a JPG/PNG of 5MB or smaller with `caption`, store the original in S3, and
    enqueue the thumbnail/EXIF-stripping job (AC-019, AC-020, AC-022)."""
    data = file.file.read()
    ext = validate_photo_upload(file.content_type, data)
    photo_id = str(uuid4())
    content_type = (file.content_type or "").lower()
    original_key = f"originals/{photo_id}.{ext}"
    created_at = datetime.now(UTC)
    photo = Photo(
        id=photo_id,
        owner_id=str(user.id),
        caption=caption,
        status=PHOTO_STATUS_PROCESSING,
        content_type=content_type,
        original_key=original_key,
        thumbnail_key=None,
        exif_stripped=False,
        created_at=created_at,
    )
    store_photo_object(original_key, data, content_type)
    db.add(photo)
    db.commit()
    db.refresh(photo)
    schedule_photo_processing(db, photo.id)
    return PhotoUploadResponse(
        id=photo.id,
        status=photo.status,
        caption=photo.caption,
        created_at=photo.created_at.isoformat(),
    )


@router.get(
    "/photos/{id}",
    response_model=PhotoResponse,
    responses={
        PHOTO_NOT_FOUND.status: {
            "model": ErrorResponse,
            "description": PHOTO_NOT_FOUND.message,
        },
    },
)
def get_photo(
    id: str, user: Annotated[User, Depends(current_user)], db: Annotated[DbSession, Depends(get_db)]
) -> PhotoResponse:
    """The full-size photo named by `id`, with its caption, likes and comments, and its
    processing status (AC-019, AC-022); 404 when it was removed or its owner is banned."""
    photo = db.get(Photo, id)
    if photo is None:
        raise ApiException(PHOTO_NOT_FOUND)
    owner = db.get(User, photo.owner_id)
    if owner is None or owner.banned:
        raise ApiException(PHOTO_NOT_FOUND)
    return _to_response(photo, owner, db, user)


@router.delete(
    "/photos/{id}",
    response_model=PhotoDeleteResponse,
    responses={
        PHOTO_NOT_FOUND.status: {
            "model": ErrorResponse,
            "description": PHOTO_NOT_FOUND.message,
        },
        PHOTO_DELETE_FORBIDDEN.status: {
            "model": ErrorResponse,
            "description": PHOTO_DELETE_FORBIDDEN.message,
        },
    },
)
def delete_photo(
    id: str, user: Annotated[User, Depends(current_user)], db: Annotated[DbSession, Depends(get_db)]
) -> PhotoDeleteResponse:
    """Remove the photo named by `id` along with its thumbnail, likes and comments, so
    it no longer appears in any grid, feed, or explore page (AC-023); forbidden for
    anyone other than its owner (AC-024)."""
    photo = db.get(Photo, id)
    if photo is None:
        raise ApiException(PHOTO_NOT_FOUND)
    ensure_photo_owner(photo, user)
    remove_photo(db, photo)
    return PhotoDeleteResponse(id=id)


@router.post(
    "/photos/{id}/like",
    response_model=LikeToggleResponse,
    responses={
        PHOTO_NOT_FOUND.status: {
            "model": ErrorResponse,
            "description": PHOTO_NOT_FOUND.message,
        },
    },
)
def toggle_photo_like(
    id: str, user: Annotated[User, Depends(current_user)], db: Annotated[DbSession, Depends(get_db)]
) -> LikeToggleResponse:
    """Toggle the caller's like on the photo named by `id` (AC-031, AC-032): idempotent
    per user (AC-033), and notifies the photo owner only when a new like is recorded
    (AC-031)."""
    photo = db.get(Photo, id)
    if photo is None:
        raise ApiException(PHOTO_NOT_FOUND)
    owner = db.get(User, photo.owner_id)
    if owner is None or owner.banned:
        raise ApiException(PHOTO_NOT_FOUND)
    liked, count = toggle_like(db, photo, user)
    return LikeToggleResponse(id=photo.id, liked=liked, likes_count=count)


@router.get("/photos/{id}/image", include_in_schema=False)
def get_photo_image(id: str, db: Annotated[DbSession, Depends(get_db)]) -> Response:
    """The full-size, EXIF-stripped image bytes `photo_url` points at (AC-021).

    Served with no login: an `<img>` tag sends no Authorization header, so this checks
    only that the photo exists and its owner is not banned, the same check GET
    /photos/{id} makes before showing it."""
    photo = db.get(Photo, id)
    if photo is None:
        raise ApiException(PHOTO_NOT_FOUND)
    owner = db.get(User, photo.owner_id)
    if owner is None or owner.banned:
        raise ApiException(PHOTO_NOT_FOUND)
    return Response(content=load_photo_object(photo.original_key), media_type=photo.content_type)


@router.get("/photos/{id}/thumbnail", include_in_schema=False)
def get_photo_thumbnail(id: str, db: Annotated[DbSession, Depends(get_db)]) -> Response:
    """The thumbnail bytes `thumbnail_url` points at, once processing has completed.

    Served with no login: an `<img>` tag sends no Authorization header, so this checks
    only that the photo exists and its owner is not banned."""
    photo = db.get(Photo, id)
    if photo is None or photo.thumbnail_key is None:
        raise ApiException(PHOTO_NOT_FOUND)
    owner = db.get(User, photo.owner_id)
    if owner is None or owner.banned:
        raise ApiException(PHOTO_NOT_FOUND)
    return Response(content=load_photo_object(photo.thumbnail_key), media_type=photo.content_type)
