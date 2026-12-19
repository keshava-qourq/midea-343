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
| GET | /feed | get_feed | `backend/app/routers/feed.py:35` | The signed-in caller's home feed (AC-005). Empty until photos and follows exist. |
| GET | /health | health | `backend/app/main.py:106` | Liveness probe, and the only route here that is not a stub. |
| GET | /me | get_me | `backend/app/routers/profile.py:43` | The signed-in caller's own profile (architecture spec `GET /me`): the same shape |
| POST | /me/avatar | upload_avatar | `backend/app/routers/profile.py:66` | — |
| PATCH | /me/profile | update_profile | `backend/app/routers/profile.py:52` | — |
| POST | /photos | upload_photo | `backend/app/routers/photos.py:65` | — |
| DELETE | /photos/{id} | delete_photo | `backend/app/routers/photos.py:138` | — |
| GET | /photos/{id} | get_photo | `backend/app/routers/photos.py:114` | — |
| GET | /photos/{id}/image | get_photo_image | `backend/app/routers/photos.py:166` | — |
| GET | /photos/{id}/thumbnail | get_photo_thumbnail | `backend/app/routers/photos.py:177` | — |
| GET | /static/avatars/default-placeholder.png | get_default_avatar_image | `backend/app/routers/profile.py:108` | The default placeholder avatar shown in place of `avatar_url` when a user has |
| GET | /users/{username} | get_public_profile | `backend/app/routers/users.py:63` | — |
| GET | /users/{username}/avatar/image | get_avatar_image | `backend/app/routers/profile.py:96` | The avatar bytes `avatar_url` points at (AC-013). |
| GET | /users/{username}/photos | get_user_photos | `backend/app/routers/users.py:97` | — |
<!-- sdlc:auto:end endpoints -->

<!-- sdlc:auto:start drift -->
**Designed but missing:**

- DELETE /comments/{id}
- DELETE /users/{username}/follow
- GET /admin/moderation/queue
- GET /explore
- GET /notifications
- GET /photos/{id}/comments
- GET /search/users
- POST /admin/moderation/{report_id}/remove
- POST /photos/{id}/comments
- POST /photos/{id}/like
- POST /reports
- POST /users/{username}/follow

**Code only:**

- GET /auth/me
- GET /photos/{id}/image
- GET /photos/{id}/thumbnail
- GET /static/avatars/default-placeholder.png
- GET /users/{username}/avatar/image
<!-- sdlc:auto:end drift -->

<!-- sdlc:auto:start source -->
Generated from commit `8e13199`
<!-- sdlc:auto:end source -->
