# API Reference

> Maintained by QuorQ AI SDLC. Text between `sdlc:auto` markers is regenerated; anything outside them is yours and is kept.

<!-- sdlc:auto:start endpoints -->
| Method | Path | Handler | Source | Summary |
|---|---|---|---|---|
| POST | /admin/users/{id}/ban | ban_user | `backend/app/routers/admin.py:25` | — |
| POST | /auth/login | login | `backend/app/routers/auth.py:77` | Check credentials, refuse a banned user and issue a new session token (AC-005, |
| POST | /auth/logout | logout | `backend/app/routers/auth.py:102` | — |
| GET | /auth/me | me | `backend/app/auth.py:276` | — |
| POST | /auth/password-reset/confirm | confirm_password_reset | `backend/app/routers/password_reset.py:57` | — |
| POST | /auth/password-reset/request | request_password_reset | `backend/app/routers/password_reset.py:39` | — |
| POST | /auth/signup | signup | `backend/app/routers/auth.py:48` | Create the account described by `body` and sign the new user in. |
| DELETE | /comments/{id} | delete_a_comment | `backend/app/routers/comments.py:109` | — |
| GET | /explore | get_explore | `backend/app/routers/explore.py:23` | — |
| GET | /feed | get_feed | `backend/app/routers/feed.py:39` | — |
| GET | /health | health | `backend/app/main.py:119` | Liveness probe, and the only route here that is not a stub. |
| GET | /me | get_me | `backend/app/routers/profile.py:44` | The signed-in caller's own profile (architecture spec `GET /me`): the same shape |
| POST | /me/avatar | upload_avatar | `backend/app/routers/profile.py:69` | — |
| PATCH | /me/profile | update_profile | `backend/app/routers/profile.py:53` | — |
| GET | /notifications | list_notifications | `backend/app/routers/notifications.py:25` | — |
| POST | /photos | upload_photo | `backend/app/routers/photos.py:88` | — |
| DELETE | /photos/{id} | delete_photo | `backend/app/routers/photos.py:161` | — |
| GET | /photos/{id} | get_photo | `backend/app/routers/photos.py:137` | — |
| GET | /photos/{id}/comments | list_comments | `backend/app/routers/comments.py:62` | — |
| POST | /photos/{id}/comments | add_photo_comment | `backend/app/routers/comments.py:84` | — |
| GET | /photos/{id}/image | get_photo_image | `backend/app/routers/photos.py:215` | The full-size, EXIF-stripped image bytes `photo_url` points at (AC-021). |
| POST | /photos/{id}/like | toggle_photo_like | `backend/app/routers/photos.py:189` | — |
| GET | /photos/{id}/thumbnail | get_photo_thumbnail | `backend/app/routers/photos.py:231` | The thumbnail bytes `thumbnail_url` points at, once processing has completed. |
| GET | /search/users | search_users_endpoint | `backend/app/routers/users.py:208` | — |
| GET | /static/avatars/default-placeholder.png | get_default_avatar_image | `backend/app/routers/profile.py:111` | The default placeholder avatar shown in place of `avatar_url` when a user has |
| GET | /users/{username} | get_public_profile | `backend/app/routers/users.py:75` | — |
| GET | /users/{username}/avatar/image | get_avatar_image | `backend/app/routers/profile.py:99` | The avatar bytes `avatar_url` points at (AC-013). |
| DELETE | /users/{username}/follow | unfollow_user | `backend/app/routers/users.py:178` | — |
| POST | /users/{username}/follow | follow_user | `backend/app/routers/users.py:151` | — |
| GET | /users/{username}/photos | get_user_photos | `backend/app/routers/users.py:109` | — |
<!-- sdlc:auto:end endpoints -->

<!-- sdlc:auto:start drift -->
**Designed but missing:**

- GET /admin/moderation/queue
- POST /admin/moderation/{report_id}/remove
- POST /reports

**Code only:**

- GET /auth/me
- GET /photos/{id}/image
- GET /photos/{id}/thumbnail
- GET /static/avatars/default-placeholder.png
- GET /users/{username}/avatar/image
<!-- sdlc:auto:end drift -->

<!-- sdlc:auto:start source -->
Generated from commit `b771e1e`
<!-- sdlc:auto:end source -->
