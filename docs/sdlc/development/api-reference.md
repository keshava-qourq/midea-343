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
| GET | /feed | get_feed | `backend/app/routers/feed.py:39` | — |
| GET | /health | health | `backend/app/main.py:108` | Liveness probe, and the only route here that is not a stub. |
| GET | /me | get_me | `backend/app/routers/profile.py:43` | The signed-in caller's own profile (architecture spec `GET /me`): the same shape |
| POST | /me/avatar | upload_avatar | `backend/app/routers/profile.py:66` | — |
| PATCH | /me/profile | update_profile | `backend/app/routers/profile.py:52` | — |
| GET | /notifications | list_notifications | `backend/app/routers/notifications.py:42` | — |
| POST | /photos | upload_photo | `backend/app/routers/photos.py:72` | — |
| DELETE | /photos/{id} | delete_photo | `backend/app/routers/photos.py:145` | — |
| GET | /photos/{id} | get_photo | `backend/app/routers/photos.py:121` | — |
| GET | /photos/{id}/comments | list_comments | `backend/app/routers/comments.py:62` | — |
| POST | /photos/{id}/comments | add_photo_comment | `backend/app/routers/comments.py:84` | — |
| GET | /photos/{id}/image | get_photo_image | `backend/app/routers/photos.py:199` | The full-size, EXIF-stripped image bytes `photo_url` points at (AC-021). |
| POST | /photos/{id}/like | toggle_photo_like | `backend/app/routers/photos.py:173` | — |
| GET | /photos/{id}/thumbnail | get_photo_thumbnail | `backend/app/routers/photos.py:215` | The thumbnail bytes `thumbnail_url` points at, once processing has completed. |
| GET | /static/avatars/default-placeholder.png | get_default_avatar_image | `backend/app/routers/profile.py:108` | The default placeholder avatar shown in place of `avatar_url` when a user has |
| GET | /users/{username} | get_public_profile | `backend/app/routers/users.py:71` | — |
| GET | /users/{username}/avatar/image | get_avatar_image | `backend/app/routers/profile.py:96` | The avatar bytes `avatar_url` points at (AC-013). |
| DELETE | /users/{username}/follow | unfollow_user | `backend/app/routers/users.py:174` | — |
| POST | /users/{username}/follow | follow_user | `backend/app/routers/users.py:147` | — |
| GET | /users/{username}/photos | get_user_photos | `backend/app/routers/users.py:105` | — |
<!-- sdlc:auto:end endpoints -->

<!-- sdlc:auto:start drift -->
**Designed but missing:**

- GET /admin/moderation/queue
- GET /explore
- GET /search/users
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
Generated from commit `fe60599`
<!-- sdlc:auto:end source -->
