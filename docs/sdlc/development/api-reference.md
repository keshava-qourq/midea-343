# API Reference

> Maintained by QuorQ AI SDLC. Text between `sdlc:auto` markers is regenerated; anything outside them is yours and is kept.

<!-- sdlc:auto:start endpoints -->
| Method | Path | Handler | Source | Summary |
|---|---|---|---|---|
| POST | /admin/users/{id}/ban | ban_user | `backend/app/routers/admin.py:25` | — |
| POST | /auth/login | login | `backend/app/routers/auth.py:77` | Check credentials, refuse a banned user and issue a new session token (AC-005, |
| POST | /auth/logout | logout | `backend/app/routers/auth.py:102` | — |
| GET | /auth/me | me | `backend/app/auth.py:272` | — |
| POST | /auth/password-reset/confirm | confirm_password_reset | `backend/app/routers/password_reset.py:57` | — |
| POST | /auth/password-reset/request | request_password_reset | `backend/app/routers/password_reset.py:39` | — |
| POST | /auth/signup | signup | `backend/app/routers/auth.py:48` | Create the account described by `body` and sign the new user in. |
| GET | /feed | get_feed | `backend/app/routers/feed.py:35` | The signed-in caller's home feed (AC-005). Empty until photos and follows exist. |
| GET | /health | health | `backend/app/main.py:103` | Liveness probe, and the only route here that is not a stub. |
<!-- sdlc:auto:end endpoints -->

<!-- sdlc:auto:start drift -->
**Designed but missing:**

- DELETE /comments/{id}
- DELETE /photos/{id}
- DELETE /users/{username}/follow
- GET /admin/moderation/queue
- GET /explore
- GET /me
- GET /notifications
- GET /photos/{id}
- GET /photos/{id}/comments
- GET /search/users
- GET /users/{username}
- GET /users/{username}/photos
- PATCH /me/profile
- POST /admin/moderation/{report_id}/remove
- POST /me/avatar
- POST /photos
- POST /photos/{id}/comments
- POST /photos/{id}/like
- POST /reports
- POST /users/{username}/follow

**Code only:**

- GET /auth/me
<!-- sdlc:auto:end drift -->

<!-- sdlc:auto:start source -->
Generated from commit `88e92a5`
<!-- sdlc:auto:end source -->
