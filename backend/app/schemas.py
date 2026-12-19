"""Pydantic request and response models.

One pair per entity in the approved data model, plus the placeholder every
generated route returns until it has been implemented. Every model is an ApiModel,
so its JSON uses camelCase names (app/api_model.py).
"""

import re

from pydantic import Field, field_validator, model_validator

from app.api_model import ApiModel

_EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


class StubResponse(ApiModel):
    """What a generated route returns until someone implements it.

    A stub that returns a typed body rather than raising keeps the service
    startable and its OpenAPI document complete, so the frontend can be built
    against the agreed shape while the handlers are still being written.
    """

    endpoint: str
    status: str = "not_implemented"
    detail: str = "Scaffolded from the approved API spec; no behaviour yet."


class UserCreate(ApiModel):
    email: str
    role: str


class UserRead(ApiModel):
    id: str
    email: str
    role: str


class SignupRequest(ApiModel):
    """Body of POST /auth/signup: the three fields a new account needs.

    Blank fields and an invalid email format are rejected here (AC-004), as a standard
    FastAPI 422 validation error, before any handler runs.
    """

    email: str = Field(min_length=1)
    password: str = Field(min_length=1)
    username: str = Field(min_length=1)

    @field_validator("email")
    @classmethod
    def _valid_email_format(cls, value: str) -> str:
        if not _EMAIL_RE.match(value):
            raise ValueError("Enter a valid email address.")
        return value


class SignupResponse(ApiModel):
    """What POST /auth/signup returns: the signed-in session plus the new profile.

    Never includes the password: AC-001 requires it is stored only as a hash and never
    returned.
    """

    token: str
    id: str
    email: str
    username: str


class LoginRequest(ApiModel):
    """Body of POST /auth/login: the credentials to check (AC-005, AC-006)."""

    email: str = Field(min_length=1)
    password: str = Field(min_length=1)


class LoginResponse(ApiModel):
    """What POST /auth/login returns on success: an opaque session token (AC-005)."""

    token: str


class LogoutResponse(ApiModel):
    """What POST /auth/logout returns once the current session token is revoked (AC-007)."""

    message: str = "Signed out."


class PasswordResetRequestRequest(ApiModel):
    """Body of POST /auth/password-reset/request: the email to send a reset link to, if
    it is registered (AC-009, AC-010)."""

    email: str = Field(min_length=1)


class PasswordResetRequestResponse(ApiModel):
    """What POST /auth/password-reset/request returns: the same confirmation whether or
    not the email is registered, so account existence is never revealed (AC-010,
    NFR-004)."""

    message: str = "If that email is registered, a password reset link has been sent."


class PasswordResetConfirmRequest(ApiModel):
    """Body of POST /auth/password-reset/confirm: the single-use token from the reset
    link, the new password to set, and its confirmation (AC-011, AC-012, TC-029). A
    password shorter than 8 characters, or a `confirm_password` that does not match
    `new_password`, is rejected here, as a standard FastAPI 422 validation error, before
    any handler runs."""

    token: str = Field(min_length=1)
    new_password: str = Field(min_length=8)
    confirm_password: str = Field(min_length=1)

    @model_validator(mode="after")
    def _passwords_match(self) -> "PasswordResetConfirmRequest":
        if self.new_password != self.confirm_password:
            raise ValueError("The new password and its confirmation do not match.")
        return self


class PasswordResetConfirmResponse(ApiModel):
    """What POST /auth/password-reset/confirm returns once the new password has been
    stored as a hash and the token invalidated (AC-011)."""

    message: str = "Your password has been updated."


class ErrorResponse(ApiModel):
    """The body of every error an endpoint in this story returns."""

    code: str
    message: str


BIO_MAX_LENGTH = 1000
"""The longest bio PATCH /me/profile accepts (AC-014); longer is a 422 whose message
states this limit (TC-044)."""


DISPLAY_NAME_MAX_LENGTH = 150
"""The longest display name PATCH /me/profile accepts; longer is a 422 whose message
states this limit. GET /search/users matches a search term against it as well as
against `username` (AC-037)."""


class ProfileUpdateRequest(ApiModel):
    """Body of PATCH /me/profile: the new bio to save (AC-013), and optionally a
    display name (US-012) so the caller can be found by it (AC-037) as well as by their
    username.

    A bio longer than BIO_MAX_LENGTH is rejected here, as a standard FastAPI 422
    validation error whose message states the length limit, before any handler runs
    (AC-014). A display name longer than DISPLAY_NAME_MAX_LENGTH is rejected the same
    way."""

    bio: str = Field(max_length=BIO_MAX_LENGTH)
    display_name: str | None = Field(default=None, max_length=DISPLAY_NAME_MAX_LENGTH)


class ProfileResponse(ApiModel):
    """What PATCH /me/profile and POST /me/avatar return: the caller's own profile with
    its current avatar, bio and display name (AC-013, AC-014). `avatar_url` is None when
    no avatar has ever been uploaded, in which case the public profile shows a default
    placeholder instead (AC-015). `display_name` is None until the caller has set one."""

    id: str
    username: str
    bio: str
    avatar_url: str | None = None
    display_name: str | None = None


CAPTION_MAX_LENGTH = 2200
"""The longest caption POST /photos accepts (AC-019); longer is a 422 (TC-051)."""


class PhotoUploadResponse(ApiModel):
    """What POST /photos returns once the original is stored in S3 (AC-019): the new
    photo's id and its processing status, so the caller can poll GET /photos/{id} until
    the thumbnail and EXIF stripping finish (AC-022, NFR-008, NFR-009)."""

    id: str
    status: str
    caption: str
    created_at: str


class PublicProfileResponse(ApiModel):
    """What GET /users/{username} returns: the public profile anyone may view (AC-016),
    an empty bio and the default placeholder avatar when neither has ever been set
    (AC-017), and `can_edit_profile`/`can_delete_photos` set True only when the caller
    is signed in as this same user viewing their own profile (AC-018, TC-065, TC-066)."""

    id: str
    username: str
    bio: str
    avatar_url: str | None = None
    followers_count: int = 0
    following_count: int = 0
    can_edit_profile: bool = False
    can_delete_photos: bool = False


class CommentResponse(ApiModel):
    """One comment on a photo: its text, its author's username (AC-034), and whether the
    caller may delete it. `can_delete` is True only when the caller is the comment's
    author or the photo's owner (AC-036)."""

    id: str
    photo_id: str
    author_username: str
    text: str
    created_at: str
    can_delete: bool = False


class PhotoResponse(ApiModel):
    """What GET /photos/{id} returns: the full-size photo with its caption, likes and
    comments (AC-019, AC-041), its processing status (AC-022), and a thumbnail once
    processing has completed. The stored and displayed image never carries EXIF
    location data (AC-021, NFR-007). `can_delete` is True only when the caller owns the
    photo (AC-024, TC-038): a non-owner viewing the photo receives no indication they
    may delete it. `comments` lists every comment on the photo, oldest first, so the
    detail view can show them alongside the caption and like count (AC-041, TC-117)."""

    id: str
    owner_username: str
    caption: str
    status: str
    photo_url: str
    thumbnail_url: str | None = None
    likes_count: int = 0
    comments_count: int = 0
    comments: list[CommentResponse] = []
    created_at: str
    can_delete: bool = False
    liked_by_me: bool = False


class UserPhotosResponse(ApiModel):
    """What GET /users/{username}/photos returns: that user's photo grid, newest first
    (AC-016), or an empty `items` list as the empty-state when they have not uploaded
    any photos (AC-017)."""

    items: list[PhotoResponse] = []
    next_cursor: str | None = None


class ExploreResponse(ApiModel):
    """What GET /explore returns: recent public photos from all users, newest first,
    not limited to those the caller follows (AC-039), excluding any photo removed by
    moderation or by its owner and any photo owned by a banned user (AC-040)."""

    items: list[PhotoResponse] = []
    next_cursor: str | None = None


class FollowResponse(ApiModel):
    """What POST /users/{username}/follow and DELETE /users/{username}/follow return:
    the target user's username, whether the caller now follows them (AC-025, AC-026),
    and that user's updated follower count."""

    username: str
    is_following: bool
    followers_count: int = 0


class PhotoDeleteResponse(ApiModel):
    """What DELETE /photos/{id} returns once the photo, its thumbnail, and its likes and
    comments are removed and it no longer appears in any grid, feed, or explore page
    (AC-023)."""

    id: str
    message: str = "Photo deleted."


FEED_EMPTY_STATE_MESSAGE = (
    "Your feed is empty. Find people to follow or visit the explore page to see photos."
)
"""Shown by GET /feed when the caller follows no one, or those they follow have no
photos (AC-029): prompts them to find people to follow or visit explore."""


class LikeToggleResponse(ApiModel):
    """What POST /photos/{id}/like returns: the toggled state of the caller's like on
    this photo and the photo's updated like count (AC-031, AC-032, AC-033). `liked` is
    True when the call recorded a new like (owner is notified) and False when it
    removed a like the caller had already made; liking the same photo repeatedly only
    ever counts one like from the caller."""

    id: str
    liked: bool
    likes_count: int = 0


class FeedItem(ApiModel):
    """One photo in the home feed (AC-028): the photo, its caption, its uploader, and
    like and comment controls."""

    id: str
    photo_url: str
    thumbnail_url: str | None = None
    caption: str
    owner_username: str
    likes_count: int = 0
    comments_count: int = 0
    created_at: str


class FeedResponse(ApiModel):
    """What GET /feed returns: the caller's home feed, newest first (AC-028, AC-030), or
    an empty `items` list with `empty_state_message` set when the caller follows no one,
    or those they follow have no photos (AC-029)."""

    items: list[FeedItem] = []
    empty_state_message: str | None = None
    next_cursor: str | None = None


COMMENT_MAX_LENGTH = 500
"""The longest comment text POST /photos/{id}/comments accepts (AC-035, TC-097); an
empty comment or one longer than this is rejected here, as a standard FastAPI 422
validation error, before any handler runs."""


class CommentCreateRequest(ApiModel):
    """Body of POST /photos/{id}/comments: the comment text to post (AC-034).

    Empty text, or text longer than COMMENT_MAX_LENGTH, is rejected here, as a standard
    FastAPI 422 validation error, before any handler runs (AC-035, TC-096, TC-097)."""

    text: str = Field(min_length=1, max_length=COMMENT_MAX_LENGTH)


class CommentListResponse(ApiModel):
    """What GET /photos/{id}/comments returns: every comment on the photo, oldest
    first, each with its author's username (AC-034)."""

    items: list[CommentResponse] = []


class CommentDeleteResponse(ApiModel):
    """What DELETE /comments/{id} returns once the comment is removed from the photo
    (AC-036)."""

    id: str
    message: str = "Comment deleted."


class NotificationResponse(ApiModel):
    """One in-app notification (US-010 for likes, US-011 for comments, US-014 for
    follows): what happened, who did it, and on which photo, if the event was about one
    (AC-042). `type` is "follow", "like" or "comment". `photo_id` is None for a follow
    notification, which is not about any photo. `is_read` is False the first time the
    recipient's GET /notifications response includes it, and True on every later
    response once that first retrieval has marked it read (AC-043)."""

    id: str
    type: str
    actor_username: str
    photo_id: str | None = None
    is_read: bool = False
    created_at: str


class NotificationListResponse(ApiModel):
    """What GET /notifications returns: every notification addressed to the caller,
    newest first (AC-043)."""

    items: list[NotificationResponse] = []


SEARCH_NO_RESULTS_MESSAGE = "No users found matching your search."
"""Shown by GET /search/users when no user's username or display name matches the
search term (AC-038)."""


class UserSearchResult(ApiModel):
    """One user in a search result: just enough to show and link to their profile
    (AC-037)."""

    username: str
    avatar_url: str | None = None


class UserSearchResponse(ApiModel):
    """What GET /search/users returns: every user whose username or display name
    matches the search term (AC-037), or an empty `items` list with
    `empty_state_message` set when none match (AC-038)."""

    items: list[UserSearchResult] = []
    empty_state_message: str | None = None


REPORT_REASON_MAX_LENGTH = 500
"""The longest reason POST /reports accepts (AC-045); longer is a 422 validation error
before any handler runs."""


class ReportCreateRequest(ApiModel):
    """Body of POST /reports: the single photo or comment being reported, and an
    optional reason (AC-045). Exactly one of `photo_id` and `comment_id` must be given;
    giving both or neither is rejected here, as a standard FastAPI 422 validation
    error, before any handler runs."""

    photo_id: str | None = None
    comment_id: str | None = None
    reason: str | None = Field(default=None, max_length=REPORT_REASON_MAX_LENGTH)

    @model_validator(mode="after")
    def _exactly_one_target(self) -> "ReportCreateRequest":
        if (self.photo_id is None) == (self.comment_id is None):
            raise ValueError("Report exactly one photo or one comment, not both or neither.")
        return self


class ReportResponse(ApiModel):
    """What POST /reports returns: the recorded report, with `already_reported` False
    and a confirmation message the first time the caller reports this item (AC-045),
    and True with a message saying so, with no new report created, on a later report of
    the same item by the same caller (AC-046)."""

    id: str
    target_type: str
    photo_id: str | None = None
    comment_id: str | None = None
    reason: str | None = None
    already_reported: bool = False
    message: str = "Report recorded. Thank you."


class ModerationQueueItem(ApiModel):
    """One reported item in the admin moderation queue (AC-047): either a photo or a
    comment, its report reason and how many distinct users have reported it."""

    report_id: str
    target_type: str
    photo_id: str | None = None
    comment_id: str | None = None
    reason: str | None = None
    reporter_count: int = 0
    created_at: str


class ModerationQueueResponse(ApiModel):
    """What GET /admin/moderation/queue returns: every unresolved reported photo and
    comment, with its reason and reporter count (AC-047)."""

    items: list[ModerationQueueItem] = []


class ModerationRemoveResponse(ApiModel):
    """What POST /admin/moderation/{report_id}/remove returns once the reported content
    is removed everywhere and its report resolved (AC-049)."""

    report_id: str
    message: str = "Content removed and report resolved."
