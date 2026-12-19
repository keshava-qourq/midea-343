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
