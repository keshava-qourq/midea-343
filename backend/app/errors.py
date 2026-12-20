"""Error codes the API returns, one constant per error.

Each is `(code, http_status, message)`, used by a route's `responses=` so the OpenAPI
document and the generated client agree on what callers can expect, and by handlers so
every caller of a given error gets the same code and message.
"""

from dataclasses import dataclass

from fastapi import HTTPException


@dataclass(frozen=True)
class ApiError:
    code: str
    status: int
    message: str


class ApiException(HTTPException):
    """Raise an ApiError directly; the body sent to the caller is exactly `{code,
    message}`, matching `ErrorResponse` and the `responses=` a route declares for it."""

    def __init__(self, error: ApiError, message: str | None = None) -> None:
        detail = {"code": error.code, "message": message or error.message}
        super().__init__(status_code=error.status, detail=detail)


USERNAME_TAKEN = ApiError(
    code="USERNAME_TAKEN",
    status=409,
    message="This username is already taken.",
)

EMAIL_IN_USE = ApiError(
    code="EMAIL_IN_USE",
    status=409,
    message="This email is already in use.",
)

INVALID_CREDENTIALS = ApiError(
    code="INVALID_CREDENTIALS",
    status=401,
    message="Incorrect email or password.",
)
"""Returned by POST /auth/login for a wrong password, an unregistered email or a banned
account's correct credentials alike (AC-006, NFR-004): the message never reveals which
of those it was, matching the single error response the API spec documents for this
route."""

AUTH_REQUIRED = ApiError(
    code="AUTH_REQUIRED",
    status=401,
    message="Sign in to continue.",
)
"""Returned when a request has no valid, unexpired session token (AC-007, AC-008)."""

RESET_TOKEN_INVALID = ApiError(
    code="RESET_TOKEN_INVALID",
    status=400,
    message="This password reset link is invalid, expired or already used. Request a new one.",
)
"""Returned by POST /auth/password-reset/confirm for a token that is unknown, expired or
already used alike (AC-012, NFR-005): the caller is prompted to request a new reset
email."""

INVALID_PHOTO_FILE = ApiError(
    code="INVALID_PHOTO_FILE",
    status=400,
    message="Only JPG and PNG files up to 5MB are allowed.",
)
"""Returned by POST /photos for a file that is not JPG/PNG or is larger than 5MB alike
(AC-020): the message states the allowed formats and size limit either way."""

PHOTO_NOT_FOUND = ApiError(
    code="PHOTO_NOT_FOUND",
    status=404,
    message="This photo does not exist or is no longer available.",
)
"""Returned by GET /photos/{id} when the photo was removed or its owner has been
banned."""

USER_NOT_FOUND = ApiError(
    code="USER_NOT_FOUND",
    status=404,
    message="This user does not exist.",
)
"""Returned by GET /users/{username} and GET /users/{username}/photos when no user has
this username (AC-016, TC-061)."""

PHOTO_DELETE_FORBIDDEN = ApiError(
    code="PHOTO_DELETE_FORBIDDEN",
    status=403,
    message="You can only delete your own photos.",
)
"""Returned by DELETE /photos/{id} when the caller does not own the photo (AC-024)."""

INVALID_AVATAR_FILE = ApiError(
    code="INVALID_AVATAR_FILE",
    status=400,
    message="Only JPG and PNG files up to 5MB are allowed.",
)
"""Returned by POST /me/avatar for a file that is not JPG/PNG or is larger than the
allowed size alike (AC-013, TC-042, TC-043): the message states the allowed formats and
size limit either way."""

NOT_FOLLOWING = ApiError(
    code="NOT_FOLLOWING",
    status=400,
    message="You are not following this user.",
)
"""Returned by DELETE /users/{username}/follow when the caller does not currently follow
that user (AC-026, TC-091)."""

COMMENT_NOT_FOUND = ApiError(
    code="COMMENT_NOT_FOUND",
    status=404,
    message="This comment does not exist or has already been deleted.",
)
"""Returned by DELETE /comments/{id} when no such comment exists."""

COMMENT_DELETE_FORBIDDEN = ApiError(
    code="COMMENT_DELETE_FORBIDDEN",
    status=403,
    message="You can only delete your own comments or comments on your own photos.",
)
"""Returned by DELETE /comments/{id} when the caller is neither the comment's author nor
the photo's owner (AC-036, TC-102)."""

CANNOT_REPORT_OWN_CONTENT = ApiError(
    code="CANNOT_REPORT_OWN_CONTENT",
    status=403,
    message="You cannot report your own photo or comment.",
)
"""Returned by POST /reports when the caller created the photo or comment they are
trying to report (TC-130, TC-131)."""

REPORT_NOT_FOUND = ApiError(
    code="REPORT_NOT_FOUND",
    status=404,
    message="This report does not exist or has already been resolved.",
)
"""Returned by POST /admin/moderation/{report_id}/remove when no such unresolved report
exists."""

ACCOUNT_BANNED = ApiError(
    code="ACCOUNT_BANNED",
    status=403,
    message="This account has been banned.",
)
"""Returned by POST /auth/login when the account's credentials are correct but it has
been banned (AC-051, TC-146): unlike a wrong password or an unregistered email, this
tells the caller specifically that their account is banned."""
