"""GET/POST /photos/{id}/comments and DELETE /comments/{id}.

A comment is posted with text within the allowed length and appears with its author's
username (AC-034); an empty or over-length comment is rejected as a validation error
before any handler runs (AC-035). A comment may be deleted by its author or by the
owner of the photo it is on (AC-036).
"""

from typing import Annotated

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session as DbSession

from app.auth import current_user
from app.database import get_db
from app.errors import (
    COMMENT_DELETE_FORBIDDEN,
    COMMENT_NOT_FOUND,
    PHOTO_NOT_FOUND,
    ApiException,
)
from app.models import Photo, User
from app.schemas import (
    CommentCreateRequest,
    CommentDeleteResponse,
    CommentListResponse,
    CommentResponse,
    ErrorResponse,
)
from app.services import (
    add_comment,
    delete_comment,
    ensure_comment_delete_allowed,
    get_comment_or_404,
    list_comments_for_photo,
)

router = APIRouter(tags=["Comments"])


def _get_photo_or_404(db: DbSession, photo_id: str) -> Photo:
    photo = db.get(Photo, photo_id)
    if photo is None:
        raise ApiException(PHOTO_NOT_FOUND)
    owner = db.get(User, photo.owner_id)
    if owner is None or owner.banned:
        raise ApiException(PHOTO_NOT_FOUND)
    return photo


def _to_response(comment, user: User, photo: Photo) -> CommentResponse:  # type: ignore[no-untyped-def]
    return CommentResponse(
        id=comment.id,
        photo_id=comment.photo_id,
        author_username=comment.author.username or comment.author.email,
        text=comment.text,
        created_at=comment.created_at.isoformat(),
        can_delete=str(comment.author_id) == str(user.id) or str(photo.owner_id) == str(user.id),
    )


@router.get(
    "/photos/{id}/comments",
    response_model=CommentListResponse,
    responses={
        PHOTO_NOT_FOUND.status: {
            "model": ErrorResponse,
            "description": PHOTO_NOT_FOUND.message,
        },
    },
)
def list_comments(
    id: str,
    user: Annotated[User, Depends(current_user)],
    db: Annotated[DbSession, Depends(get_db)],
) -> CommentListResponse:
    """Every comment on the photo named by `id`, each with its author's username
    (AC-034)."""
    photo = _get_photo_or_404(db, id)
    comments = list_comments_for_photo(db, photo.id)
    return CommentListResponse(items=[_to_response(c, user, photo) for c in comments])


@router.post(
    "/photos/{id}/comments",
    response_model=CommentResponse,
    status_code=201,
    responses={
        PHOTO_NOT_FOUND.status: {
            "model": ErrorResponse,
            "description": PHOTO_NOT_FOUND.message,
        },
    },
)
def add_photo_comment(
    id: str,
    body: CommentCreateRequest,
    user: Annotated[User, Depends(current_user)],
    db: Annotated[DbSession, Depends(get_db)],
) -> CommentResponse:
    """Post a comment within the allowed length on the photo named by `id` (AC-034); the
    comment appears with the caller's username and the photo owner receives an in-app
    notification. Empty or over-length text is rejected before this runs (AC-035)."""
    photo = _get_photo_or_404(db, id)
    comment = add_comment(db, photo, user, body.text)
    return _to_response(comment, user, photo)


@router.delete(
    "/comments/{id}",
    response_model=CommentDeleteResponse,
    responses={
        COMMENT_NOT_FOUND.status: {
            "model": ErrorResponse,
            "description": COMMENT_NOT_FOUND.message,
        },
        COMMENT_DELETE_FORBIDDEN.status: {
            "model": ErrorResponse,
            "description": COMMENT_DELETE_FORBIDDEN.message,
        },
    },
)
def delete_a_comment(
    id: str,
    user: Annotated[User, Depends(current_user)],
    db: Annotated[DbSession, Depends(get_db)],
) -> CommentDeleteResponse:
    """Delete the comment named by `id`, removing it from its photo (AC-036); allowed
    only for the comment's author or the owner of the photo it is on."""
    comment = get_comment_or_404(db, id)
    photo = db.get(Photo, comment.photo_id)
    if photo is None:
        raise ApiException(COMMENT_NOT_FOUND)
    ensure_comment_delete_allowed(comment, photo, user)
    delete_comment(db, comment)
    return CommentDeleteResponse(id=id)
