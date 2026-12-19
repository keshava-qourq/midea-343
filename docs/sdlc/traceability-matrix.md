# Traceability Matrix

> Maintained by QuorQ AI SDLC. Text between `sdlc:auto` markers is regenerated; anything outside them is yours and is kept.

<!-- sdlc:auto:start legend -->
Built from recorded links, not written by a model: requirement key → plan item (`source_stable_key`) → development ticket (`stable_key`) → the ticket's test steps → the last live deployment that started after the work finished. **AC tests** counts the story's acceptance criteria that have a test case, and those whose test cases all passed in the latest finished E2E run. **Tests** counts the tests written for the story, and **Result** how many last passed, how many failed and when, as of this page's generation; the Documentation tab shows them live.
<!-- sdlc:auto:end legend -->

<!-- sdlc:auto:start matrix -->
| Requirement | Epic | Title | Plan items | Sprint | Design | Code | Commits | Ticket | Test step | Tests | Result | AC tests | Deployed |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| US-001 | EPIC-001 | Sign up with email, password, and unique username | US-001 | 1 | POST /auth/signup, api, db, users | backend/alembic/versions/0002_add_username.py, backend/app/auth.py, backend/app/errors.py, backend/app/main.py, backend/app/models.py +30 more | 8367c12 | delivered | succeeded | 0 | No tests | 0/4 tested · 0/4 passing | c6ed95676824 |
| US-002 | EPIC-001 | Log in and log out | US-002 | 1 | POST /auth/login, POST /auth/logout, api, db, sessions, users | .env.example, backend/alembic/versions/0003_add_sessions_and_banned.py, backend/app/auth.py, backend/app/errors.py, backend/app/models.py +9 more | 760c973 | delivered | succeeded | 0 | No tests | 0/4 tested · 0/4 passing | c6ed95676824 |
| US-003 | EPIC-001 | Reset password via email | US-003 | 1 | POST /auth/password-reset/confirm, POST /auth/password-reset/request, api, db, email, password_reset_tokens, users | .env.example, README.md, backend/alembic/versions/0004_password_reset_tokens.py, backend/app/auth.py, backend/app/errors.py +11 more | 11bff9b | delivered | succeeded | 0 | No tests | 0/4 tested · 0/4 passing | c6ed95676824 |
| US-004 | EPIC-002 | Edit avatar and bio | US-004 | 2 | PATCH /me/profile, POST /me/avatar, api, db, s3, users | README.md, backend/alembic/versions/0006_add_profile_fields.py, backend/app/auth.py, backend/app/errors.py, backend/app/main.py +11 more | 71b017d | delivered | succeeded | 0 | No tests | 0/3 tested · 0/3 passing | c6ed95676824 |
| US-005 | EPIC-002 | View a public profile with photo grid | US-005 | 2 | GET /users/{username}, GET /users/{username}/photos, api, db, photos, spa, users | backend/alembic/versions/0007_add_follows.py, backend/app/errors.py, backend/app/main.py, backend/app/models.py, backend/app/routers/users.py +8 more | b1e30af | delivered | succeeded | 0 | No tests | 0/3 tested · 0/3 passing | c6ed95676824 |
| US-006 | EPIC-003 | Upload a photo with a caption | US-006, US-006-T1, US-006-T2, US-006-T3, US-006-T4 | 2 | GET /photos/{id}, POST /photos, api, db, photos, queue, s3, spa, worker | .env.example, README.md, backend/alembic/versions/0005_add_photos.py, backend/app/errors.py, backend/app/main.py +11 more | cfe10c0 | delivered | succeeded | 0 | No tests | 0/4 tested · 0/4 passing | c6ed95676824 |
| US-007 | EPIC-003 | Delete own photo | US-007 | 2 | DELETE /photos/{id}, api, comments, db, likes, photos, s3 | backend/app/errors.py, backend/app/routers/photos.py, backend/app/schemas.py, backend/app/services.py, backend/tests/integration/test_us007_delete_photo.py +6 more | 660bab0 | delivered | succeeded | 0 | No tests | 0/2 tested · 0/2 passing | c6ed95676824 |
| US-008 | EPIC-004 | Follow and unfollow a user | US-008 | 3 | DELETE /users/{username}/follow, POST /users/{username}/follow, api, db, follows | — | — | not started | not run | 0 | No tests | 0/3 tested · 0/3 passing | — |
| US-009 | EPIC-005 | View home feed of followed users | US-009 | 3 | GET /feed, api, db, follows, photos | — | — | not started | not run | 0 | No tests | 0/3 tested · 0/3 passing | — |
| US-010 | EPIC-006 | Like and unlike a photo | US-010 | 3 | POST /photos/{id}/like, api, db, likes | — | — | not started | not run | 0 | No tests | 0/3 tested · 0/3 passing | — |
| US-011 | EPIC-006 | Comment on a photo | US-011 | 3 | DELETE /comments/{id}, GET /photos/{id}/comments, POST /photos/{id}/comments, api, comments, db | — | — | not started | not run | 0 | No tests | 0/3 tested · 0/3 passing | — |
| US-012 | EPIC-007 | Search users by username or name | US-012 | 4 | GET /search/users, api, db, spa, users | — | — | not started | not run | 0 | No tests | 0/2 tested · 0/2 passing | — |
| US-013 | EPIC-007 | Browse the explore page | US-013 | 4 | GET /explore, GET /photos/{id}, api, db, photos, spa | — | — | not started | not run | 0 | No tests | 0/3 tested · 0/3 passing | — |
| US-014 | EPIC-008 | Receive and view in-app notifications | US-014, US-014-T1, US-014-T2, US-014-T3, US-014-T4 | 4 | GET /notifications, api, db, notifications, queue, spa, worker | — | — | not started | not run | 0 | No tests | 0/3 tested · 0/3 passing | — |
| US-015 | EPIC-009 | Report a photo or comment | US-015 | 5 | POST /reports, api, db, reports | — | — | not started | not run | 0 | No tests | 0/2 tested · 0/2 passing | — |
| US-016 | EPIC-009 | Review the moderation queue and remove content | US-016 | 5 | GET /admin/moderation/queue, POST /admin/moderation/{report_id}/remove, api, comments, db, photos, reports | — | — | not started | not run | 0 | No tests | 0/3 tested · 0/3 passing | — |
| US-017 | EPIC-009 | Ban a user | US-017 | 5 | POST /admin/users/{id}/ban, api, db, sessions, users | — | — | not started | not run | 0 | No tests | 0/3 tested · 0/3 passing | — |
<!-- sdlc:auto:end matrix -->
