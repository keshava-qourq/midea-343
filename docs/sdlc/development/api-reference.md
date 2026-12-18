# API Reference

> Maintained by QuorQ AI SDLC. Text between `sdlc:auto` markers is regenerated; anything outside them is yours and is kept.

<!-- sdlc:auto:start endpoints -->
| Method | Path | Handler | Source | Summary |
|---|---|---|---|---|
| POST | /auth/login | login | `backend/app/auth.py:130` | — |
| GET | /auth/me | me | `backend/app/auth.py:138` | — |
| GET | /health | health | `backend/app/main.py:88` | Liveness probe, and the only route here that is not a stub. |
<!-- sdlc:auto:end endpoints -->

<!-- sdlc:auto:start drift -->
**Designed but missing:**

- DELETE /comments/{id}
- DELETE /photos/{id}
- DELETE /users/{username}/follow
- GET /admin/moderation/queue
- GET /explore
- GET /feed
- GET /me
- GET /notifications
- GET /photos/{id}
- GET /photos/{id}/comments
- GET /search/users
- GET /users/{username}
- GET /users/{username}/photos
- PATCH /me/profile
- POST /admin/moderation/{report_id}/remove
- POST /admin/users/{id}/ban
- POST /auth/logout
- POST /auth/password-reset/confirm
- POST /auth/password-reset/request
- POST /auth/signup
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
Generated from commit `c757bc1`
<!-- sdlc:auto:end source -->
