"""POST /reports.

A signed-in user reports a photo or comment they did not create, optionally with a
reason; the report is recorded and queued for admin review, and the caller sees a
confirmation (AC-045). Reporting the same item again tells the caller it is already
reported, with no duplicate report created (AC-046).
"""

from typing import Annotated

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session as DbSession

from app.auth import current_user
from app.database import get_db
from app.errors import (
    CANNOT_REPORT_OWN_CONTENT,
    COMMENT_NOT_FOUND,
    PHOTO_NOT_FOUND,
)
from app.models import User
from app.schemas import ErrorResponse, ReportCreateRequest, ReportResponse
from app.services import (
    REPORT_TARGET_COMMENT,
    REPORT_TARGET_PHOTO,
    create_report,
    ensure_not_own_content,
    get_report_target_comment,
    get_report_target_photo,
)

router = APIRouter(tags=["Reports"])


@router.post(
    "/reports",
    response_model=ReportResponse,
    status_code=201,
    responses={
        PHOTO_NOT_FOUND.status: {
            "model": ErrorResponse,
            "description": PHOTO_NOT_FOUND.message,
        },
        COMMENT_NOT_FOUND.status: {
            "model": ErrorResponse,
            "description": COMMENT_NOT_FOUND.message,
        },
        CANNOT_REPORT_OWN_CONTENT.status: {
            "model": ErrorResponse,
            "description": CANNOT_REPORT_OWN_CONTENT.message,
        },
    },
)
def report_item(
    body: ReportCreateRequest,
    user: Annotated[User, Depends(current_user)],
    db: Annotated[DbSession, Depends(get_db)],
) -> ReportResponse:
    """Report the photo or comment named by `body`, adding it to the admin moderation
    queue (AC-045); reporting the same item again returns `already_reported=True`
    instead of creating a duplicate (AC-046)."""
    if body.photo_id is not None:
        photo = get_report_target_photo(db, body.photo_id)
        ensure_not_own_content(photo.owner_id, user)
        report, already_reported = create_report(
            db,
            user,
            target_type=REPORT_TARGET_PHOTO,
            photo_id=photo.id,
            comment_id=None,
            reason=body.reason,
        )
    else:
        assert body.comment_id is not None
        comment = get_report_target_comment(db, body.comment_id)
        ensure_not_own_content(comment.author_id, user)
        report, already_reported = create_report(
            db,
            user,
            target_type=REPORT_TARGET_COMMENT,
            photo_id=None,
            comment_id=comment.id,
            reason=body.reason,
        )
    message = (
        "You already reported this item. No further action is needed."
        if already_reported
        else "Report recorded. Thank you."
    )
    return ReportResponse(
        id=report.id,
        target_type=report.target_type,
        photo_id=report.photo_id,
        comment_id=report.comment_id,
        reason=report.reason,
        already_reported=already_reported,
        message=message,
    )
