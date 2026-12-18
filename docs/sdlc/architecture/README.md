# Architecture

> Maintained by QuorQ AI SDLC. Text between `sdlc:auto` markers is regenerated; anything outside them is yours and is kept.

<!-- sdlc:auto:start narrative -->
## Overview

### ARCH-OVERVIEW · approved · source: architecture:summary

Architecture v1, approved. A React SPA talks to a FastAPI REST API over HTTPS with opaque bearer-token sessions; PostgreSQL is system of record; S3 holds media; a Redis-backed worker handles async image processing and notifications; SendGrid sends the one transactional email. Sized for hundreds to low thousands of users.

Style: SPA + REST API, server-side opaque sessions (not JWT). Data: PostgreSQL 16 for all structured data (users, follows, photos, likes, comments, notifications, reports, sessions, reset tokens). Media: S3 for originals/avatars/thumbnails. Async: Redis queue + RQ worker decouples upload processing (thumbnailing, EXIF stripping) and notification fan-out from the request path. Email: SendGrid, password reset only. Moderation: manually-designated admins get a queue to review reports, remove content, and ban users. Status: approved, version 1.

**Related:** US-001, US-002, US-003, US-004, US-005, US-006, US-007, US-008, US-009, US-010, US-011, US-012, US-013, US-014, US-015, US-016, US-017

### ARCH-COMP-SPA · approved · source: architecture:component:spa

React 19 single-page app on its own origin covers auth, profiles, upload with progress, infinite-scroll feed, likes/comments, search, explore, notifications, and admin moderation screens.

Responsive SPA built with Vite. Stores the opaque session token client-side and sends it as `Authorization: Bearer <token>` on every API call. Owns: auth flows (signup/login/logout/password reset), profile view/edit, upload with progress indicator, feed infinite scroll, likes/comments, search, explore, notifications panel, admin moderation screens.

**Related:** US-001, US-002, US-003, US-004, US-005, US-009, US-010, US-011, US-012, US-013, US-014, US-015, US-017

### ARCH-COMP-API · approved · source: architecture:component:api

FastAPI 0.115 REST backend is the single entry point for accounts, follows, feed, social actions, search, moderation and bans; it enforces auth/admin checks and writes to PostgreSQL and S3.

Typed request/response models for the full surface: accounts, sessions, profiles, photo upload hand-off, follows, feed, likes, comments, search, explore, notifications, reports, moderation and bans. Validates input, enforces authentication and admin role, writes to PostgreSQL and S3, and enqueues background jobs rather than doing image work inline.

**Related:** US-001, US-002, US-003, US-004, US-005, US-006, US-007, US-008, US-009, US-010, US-011, US-012, US-013, US-014, US-015, US-016, US-017

### ARCH-COMP-WORKER · approved · source: architecture:component:worker

A Python RQ background worker consumes Redis jobs to generate thumbnails, strip EXIF location data, upload derived images to S3, and fan out in-app notifications for follows, likes and comments.

Runs the same codebase/container image as the API with a different entrypoint. Keeps the upload request fast by doing thumbnailing/EXIF stripping/S3 upload and notification creation asynchronously so users never wait on these steps.

**Related:** US-005, US-007, US-010, US-011, US-014

### ARCH-COMP-DB · approved · source: architecture:component:db

PostgreSQL 16 is the system of record for all structured and relational data, including username/name search via in-database indexes, and keeps like/comment/follower counts accurate.

Holds users, sessions, password_reset_tokens, photos, follows, likes, comments, notifications, reports. Trigram/citext indexes support username and display-name search directly in the database, so no separate search engine was added.

### ARCH-COMP-S3 · approved · source: architecture:component:s3

Amazon S3 is durable object storage for original photos, avatars, and worker-generated thumbnails, serving the public feed and explore page.

Originals are written synchronously by the API on upload; thumbnails are written asynchronously by the worker; avatars are written synchronously via POST /me/avatar.

**Related:** US-004, US-005, US-006

### ARCH-COMP-QUEUE · approved · source: architecture:component:queue

Redis 7 is the message queue decoupling upload/notification work from the request path.

Deployed as redis:7-alpine (or ElastiCache for dev). Carries jobs for thumbnail generation, EXIF stripping, and notification fan-out from the API to the worker.

**Related:** US-005, US-007, US-010, US-011, US-014

### ARCH-COMP-EMAIL · approved · source: architecture:component:email

SendGrid delivers the single transactional email in the system: the password-reset link.

Used only by POST /auth/password-reset/request to send a single-use, time-limited reset link when the submitted email is registered.

**Related:** US-015

### ARCH-PATH-UPLOAD · approved · source: architecture:critical_path:upload

Photo upload is async: the API validates type/size, stores the original in S3, creates a 'processing' photo row, enqueues a job, and returns immediately; the worker then generates a thumbnail, strips EXIF location data, and marks the photo ready.

Flow: user uploads JPG/PNG ≤5MB with caption → API validates format/size → original stored in S3 → photo row created in 'processing' state → job enqueued → API returns immediately → worker creates thumbnail, strips EXIF GPS data, uploads thumbnail, flips status to ready → photo appears in grid and feed.

**Related:** US-005

### ARCH-PATH-AUTH · approved · source: architecture:critical_path:login

Login verifies bcrypt password hash and active (non-banned) status, then creates a server-side session and returns an opaque bearer token; every subsequent request resolves the token to a session and checks expiry/ban state before authorizing.

Login: API verifies bcrypt hash + account active/not-banned → creates session row → returns opaque token in response body. Per-request: SPA sends token as Authorization: Bearer → API resolves token to session, checks expiry and ban state, then authorizes. Ban enforcement (US-017) revokes this access path by deleting active sessions.

**Related:** US-002, US-017

### ARCH-PATH-LIKE · approved · source: architecture:critical_path:like

Liking a photo is idempotent per user via a unique (user, photo) constraint; the count reflects distinct likes, and a background job notifies the photo owner unless the actor is the owner.

POST /photos/{id}/like toggles the like. Unique constraint on (user_id, photo_id) in the likes table enforces one like per user. A notification job is enqueued on new like and the worker creates an in-app notification for the owner, skipped if actor == owner.

**Related:** US-010, US-014

### ARCH-PATH-MODERATION · approved · source: architecture:critical_path:moderation

Admins review the moderation queue and can remove reported content (hides it everywhere, resolves the report) or ban a user (ends active sessions, blocks login, hides their content from public views).

Removal: content hidden from all views (grid, feed, explore, photo detail), associated report(s) resolved. Ban: deletes the user's active sessions, blocks future login attempts, hides their content from public views. Both actions are admin-only.

**Related:** US-016, US-017

### ARCH-DATA-MODEL · approved · source: architecture:entities

Nine PostgreSQL tables model accounts, sessions, media, the social graph, and moderation.

users(id, email, username, display_name, password_hash, bio, avatar_s3_key, is_admin, is_banned, created_at); sessions(token, user_id, created_at, expires_at, last_seen_at); password_reset_tokens(token_hash, user_id, expires_at, used_at, created_at); photos(id, owner_id, caption, original_s3_key, thumbnail_s3_key, status, is_removed, like_count, comment_count, created_at); follows(follower_id, followee_id, created_at); likes(user_id, photo_id, created_at); comments(id, photo_id, author_id, body, is_removed, created_at); notifications(id, recipient_id, actor_id, type, photo_id, comment_id, is_read, created_at); reports(id, reporter_id, target_type, photo_id, comment_id, reason, status, created_at).

### ARCH-API-AUTH · approved · source: architecture:endpoints:auth

Auth endpoints cover signup, login, logout, and password reset request/confirm.

POST /auth/signup — creates account, signs user in, rejects taken username/email, blank fields, invalid email. POST /auth/login — generic error on bad credentials, refuses banned users, returns opaque token. POST /auth/logout — revokes the current session server-side. POST /auth/password-reset/request — always returns the same confirmation regardless of whether the email exists; sends single-use time-limited link via SendGrid when registered. POST /auth/password-reset/confirm — sets new password via valid/unexpired/unused token, invalidates it, rejects expired/used tokens.

**Related:** US-001, US-002, US-003, US-015

### ARCH-API-PROFILE · approved · source: architecture:endpoints:profile

Profile endpoints expose the signed-in user's own profile plus public profile and photo-grid views.

GET /me — signed-in user's profile. PATCH /me/profile — update bio, rejects over length limit. POST /me/avatar — upload JPG/PNG avatar to S3. GET /users/{username} — public profile: avatar, bio, follower/following counts, own-profile edit/delete flags. GET /users/{username}/photos — paginated photo grid, newest first, empty-state when none.

**Related:** US-004

### ARCH-API-PHOTOS · approved · source: architecture:endpoints:photos

Photo endpoints handle upload, retrieval, and owner-only deletion.

POST /photos — JPG/PNG ≤5MB with caption; stores original in S3, returns processing status, enqueues thumbnail/EXIF job; rejects wrong format or oversize. GET /photos/{id} — full-size photo with caption, likes, comments; 404 when removed or owner banned. DELETE /photos/{id} — owner-only; removes thumbnail, likes, comments from all views; forbidden for non-owners.

**Related:** US-005, US-006

### ARCH-API-SOCIAL · approved · source: architecture:endpoints:social

Social-graph and engagement endpoints cover follow/unfollow, like toggling, and comment list/add/delete.

POST/DELETE /users/{username}/follow — instant follow/unfollow, no approval step, unfollow removes their photos from the feed. POST /photos/{id}/like — idempotent single-like toggle per user, notifies owner on new like. GET/POST /photos/{id}/comments — list comments with author username; add comment within length limit, rejects empty/too-long, notifies owner. DELETE /comments/{id} — allowed for comment author or photo owner.

**Related:** US-007, US-008, US-010, US-011

### ARCH-API-FEED-DISCOVERY · approved · source: architecture:endpoints:feed_discovery

Feed, explore, and search endpoints drive discovery of photos and users.

GET /feed — photos from followed users, newest first, empty-state prompt when nothing to show. GET /explore — recent public photos from all users, excluding removed photos and banned owners. GET /search/users — search by username or display name, returns avatar + username, no-results message when empty.

**Related:** US-009, US-012, US-013

### ARCH-API-NOTIF-REPORTS · approved · source: architecture:endpoints:notifications_reports

Notifications and reporting endpoints let users see activity and flag content.

GET /notifications — list newest first, marks them read. POST /reports — report a photo or comment not created by the reporter; duplicate report returns an already-reported response.

**Related:** US-014, US-016

### ARCH-API-ADMIN · approved · source: architecture:endpoints:admin

Admin-only endpoints cover the moderation queue, content removal, and user bans.

GET /admin/moderation/queue — reported items with reason and reporter count, denied for non-admins. POST /admin/moderation/{report_id}/remove — removes reported content everywhere, resolves the report. POST /admin/users/{id}/ban — bans a user, ends active sessions, blocks login, hides their content from public views.

**Related:** US-017

### ARCH-DEPLOY-TOPOLOGY · approved · source: architecture:deployment_nodes

All-AWS deployment: static SPA via S3+CloudFront, API on ECS Fargate or EC2 behind an ALB, a worker process on the same image, managed Postgres and Redis, S3 for media, and SendGrid as external SaaS.

Web SPA Host: S3 + CloudFront static hosting for the Vite build. API Service: FastAPI on AWS (ECS Fargate or single EC2) behind an ALB, Python 3.12/Uvicorn. Worker Service: RQ worker process, same container image with a different entrypoint, Python 3.12. PostgreSQL: Amazon RDS for PostgreSQL 16. Redis: redis:7-alpine container, or ElastiCache for dev. S3 Bucket: originals, avatars, thumbnails. SendGrid: external transactional email SaaS.

**Related:** ARCH-COMP-SPA, ARCH-COMP-API, ARCH-COMP-WORKER, ARCH-COMP-DB, ARCH-COMP-QUEUE, ARCH-COMP-S3, ARCH-COMP-EMAIL

### ARCH-TECH-FRONTEND · approved · source: architecture:technology_decision:frontend

React 19 was chosen over Vue and Svelte as the frontend stack.

Approved. Built as a Vite SPA on its own origin. Chosen to drive the infinite feed, instant like/comment updates, upload-progress UI, notifications panel and admin screens, and to store the opaque session token for bearer auth. Alternatives considered: Vue, Svelte.

**Related:** ARCH-COMP-SPA

### ARCH-TECH-BACKEND · approved · source: architecture:technology_decision:backend

FastAPI 0.115 was chosen over Django REST Framework and Flask as the backend framework.

Approved. Typed request/response models give a clean app-to-server contract for accounts, follows, likes, comments, feed and moderation, and it pairs naturally with the Redis-backed image-processing step. Alternatives considered: Django REST Framework, Flask.

**Related:** ARCH-COMP-API

### ARCH-TECH-DATABASE · approved · source: architecture:technology_decision:database

PostgreSQL 16 was chosen over MySQL and MongoDB as the database.

Approved. Models the relational graph (users, follows, likes, comments, reports) and keeps counts accurate; trigram/citext indexes cover username and name search in-database, so no separate search engine is added. Alternatives considered: MySQL, MongoDB.

**Related:** ARCH-COMP-DB

### ARCH-TECH-CLOUD · approved · source: architecture:technology_decision:cloud

AWS was chosen over Google Cloud and Azure as the cloud provider.

Approved. S3 stores originals, avatars and public thumbnails; RDS hosts PostgreSQL; ECS/EC2 runs the API and worker — one account, one bill. Alternatives considered: Google Cloud, Azure.

**Related:** ARCH-DEPLOY-TOPOLOGY
<!-- sdlc:auto:end narrative -->

<!-- sdlc:auto:start building-blocks -->
## Building Block View

| ID | Name | Technology | Responsibility | Depends on |
|---|---|---|---|---|
| spa | Web SPA | React 19 | Responsive single-page UI: auth flows, profiles, upload with progress indicator, feed with infinite scroll, likes/comments, search, explore, notifications panel, admin moderation screens. Stores the opaque session token and sends it as Authorization: Bearer on every call. | api |
| api | FastAPI Backend | FastAPI 0.115 | REST API for accounts, sessions, profiles, photo upload hand-off, follows, feed, likes, comments, search, explore, notifications, reports, moderation and bans. Validates input, enforces auth and admin role, writes to PostgreSQL and S3, and enqueues background jobs. | db, s3, queue, email |
| worker | Background Worker | Python RQ worker (FastAPI codebase) | Consumes Redis jobs: generate resized thumbnails, strip EXIF location metadata, upload derived images to S3, and fan out in-app notifications for follows, likes and comments. | db, s3, queue |
| db | PostgreSQL Database | PostgreSQL 16 | System of record for all structured and relational data and for username/name search; keeps like/comment/follower counts accurate. | — |
| s3 | Amazon S3 Storage | Amazon S3 | Durable object storage for original photos, avatars and generated thumbnails, served fast to the public feed and explore page. | — |
| queue | Redis Queue | Redis 7 (redis:7-alpine) | Message queue decoupling upload/notification work from the request path. | — |
| email | SendGrid Email | SendGrid | Transactional email delivery for the password-reset link only. | — |

```mermaid
graph TD
  c_spa["Web SPA"]
  c_api["FastAPI Backend"]
  c_worker["Background Worker"]
  c_db["PostgreSQL Database"]
  c_s3["Amazon S3 Storage"]
  c_queue["Redis Queue"]
  c_email["SendGrid Email"]
  c_spa --> c_api
  c_api --> c_db
  c_api --> c_s3
  c_api --> c_queue
  c_api --> c_email
  c_worker --> c_db
  c_worker --> c_s3
  c_worker --> c_queue
```
<!-- sdlc:auto:end building-blocks -->

<!-- sdlc:auto:start runtime -->
## Runtime View

### Photo upload with async processing

User uploads a JPG/PNG up to 5MB with a caption. The API validates type and size, stores the original in S3, creates a photo row in 'processing' state, enqueues a job, and returns immediately; the worker makes a thumbnail, strips EXIF location data, uploads the thumbnail, and marks the photo ready so it appears in grid and feed.

- **Components:** spa, api, db, s3, queue, worker
- **Modules:** routers/photos.py, services/upload_service.py, services/storage.py, worker/jobs/process_photo.py
- **Key functions:** validate_image(file, max_bytes), upload_original(user_id, file) -> s3_key, create_photo(user_id, s3_key, caption) -> photo, enqueue_process_photo(photo_id), process_photo(photo_id), strip_exif_and_thumbnail(bytes) -> thumb_bytes

```mermaid
sequenceDiagram
  participant U as SPA
  participant A as API
  participant S as S3
  participant D as DB
  participant Q as Redis
  participant W as Worker
  U->>A: POST /photos multipart file+caption
  A->>A: validate type and size
  A->>S: put original object
  A->>D: insert photo status processing
  A->>Q: enqueue process_photo
  A-->>U: 202 photo id with processing status
  W->>Q: dequeue job
  W->>S: get original
  W->>W: strip EXIF and build thumbnail
  W->>S: put thumbnail
  W->>D: update photo status ready
  U->>A: GET /photos/{id} poll
  A-->>U: ready with thumbnail url
```

### Login and authenticated request

User logs in with email and password; the API verifies the bcrypt hash and that the account is active (not banned), creates a server-side session row, and returns an opaque token in the response body. The SPA stores it and sends it as a bearer token; each request resolves the token to a session, checks expiry and ban state, then authorizes.

- **Components:** spa, api, db
- **Modules:** routers/auth.py, services/auth_service.py, security/sessions.py, security/deps.py
- **Key functions:** verify_password(plain, hash) -> bool, create_session(user_id) -> token, resolve_session(token) -> user, require_user(request), require_admin(request), revoke_session(token)

```mermaid
sequenceDiagram
  participant U as SPA
  participant A as API
  participant D as DB
  U->>A: POST /auth/login email and password
  A->>D: fetch user by email
  A->>A: verify hash and check not banned
  A->>D: insert session with expiry
  A-->>U: 200 opaque token in body
  U->>A: GET /feed Authorization Bearer token
  A->>D: resolve session check expiry and ban
  A-->>U: 200 feed items
```

### Like with background notification

User likes a photo. A unique (user, photo) constraint keeps one like per user; the count reflects distinct likes. A notification job is enqueued and the worker creates an in-app notification for the photo owner unless the actor is the owner.

- **Components:** spa, api, db, queue, worker
- **Modules:** routers/likes.py, services/like_service.py, worker/jobs/notify.py
- **Key functions:** toggle_like(user_id, photo_id) -> liked_bool, enqueue_notification(type, actor_id, photo_id), create_notification(recipient_id, actor_id, type, target_id)

```mermaid
sequenceDiagram
  participant U as SPA
  participant A as API
  participant D as DB
  participant Q as Redis
  participant W as Worker
  U->>A: POST /photos/{id}/like
  A->>D: insert like if absent else delete
  A-->>U: 200 liked state and count
  A->>Q: enqueue notification when newly liked
  W->>Q: dequeue job
  W->>D: create notification if actor not owner
```

### Admin remove content and ban user

An admin reviews the moderation queue and removes a reported item or bans a user. Removal hides content everywhere and resolves reports; a ban deletes the user's active sessions, blocks future login, and hides their content from public views.

- **Components:** spa, api, db
- **Modules:** routers/moderation.py, services/moderation_service.py, security/deps.py
- **Key functions:** require_admin(request), list_queue() -> reports, remove_content(item_type, item_id), ban_user(user_id), revoke_all_sessions(user_id)

```mermaid
sequenceDiagram
  participant U as SPA
  participant A as API
  participant D as DB
  U->>A: POST /admin/users/{id}/ban Bearer admin token
  A->>D: resolve session and check admin role
  A->>D: set user banned true
  A->>D: delete user sessions
  A->>D: mark reports resolved
  A-->>U: 200 user banned
```
<!-- sdlc:auto:end runtime -->

<!-- sdlc:auto:start deployment-view -->
## Deployment View

| Name | Service | Runtime | Scaling | Environment |
|---|---|---|---|---|
| Web SPA Host | Static site hosting (S3 + CloudFront) for the React bundle | Static assets (Vite build) | CDN edge, no app scaling | dev |
| API Service | FastAPI on AWS (ECS Fargate or single EC2) behind an ALB | Python 3.12 / Uvicorn | 1-2 small instances, manual | dev |
| Worker Service | RQ worker process on AWS (same container image, different entrypoint) | Python 3.12 | 1 instance | dev |
| PostgreSQL | Amazon RDS for PostgreSQL 16 | PostgreSQL 16 | single small instance | dev |
| Redis | Redis 7 (redis:7-alpine container, or ElastiCache for dev) | redis:7-alpine | single node | dev |
| S3 Bucket | Amazon S3 for originals, avatars and thumbnails | S3 | managed | dev |
| SendGrid | SendGrid transactional email API | SaaS | managed | dev |

| Source | Target | Protocol |
|---|---|---|
| Web SPA Host | API Service | HTTPS |
| API Service | PostgreSQL | TCP/TLS 5432 |
| API Service | Redis | TCP 6379 |
| API Service | S3 Bucket | HTTPS |
| API Service | SendGrid | HTTPS |
| Worker Service | Redis | TCP 6379 |
| Worker Service | PostgreSQL | TCP/TLS 5432 |
| Worker Service | S3 Bucket | HTTPS |
| Web SPA Host | S3 Bucket | HTTPS |

```mermaid
graph LR
  n_Web_SPA_Host["Web SPA Host<br/>Static site hosting (S3 + CloudFront) for the React bundle"]
  n_API_Service["API Service<br/>FastAPI on AWS (ECS Fargate or single EC2) behind an ALB"]
  n_Worker_Service["Worker Service<br/>RQ worker process on AWS (same container image, different entrypoint)"]
  n_PostgreSQL["PostgreSQL<br/>Amazon RDS for PostgreSQL 16"]
  n_Redis["Redis<br/>Redis 7 (redis:7-alpine container, or ElastiCache for dev)"]
  n_S3_Bucket["S3 Bucket<br/>Amazon S3 for originals, avatars and thumbnails"]
  n_SendGrid["SendGrid<br/>SendGrid transactional email API"]
  n_Web_SPA_Host -->|"HTTPS"| n_API_Service
  n_API_Service -->|"TCP/TLS 5432"| n_PostgreSQL
  n_API_Service -->|"TCP 6379"| n_Redis
  n_API_Service -->|"HTTPS"| n_S3_Bucket
  n_API_Service -->|"HTTPS"| n_SendGrid
  n_Worker_Service -->|"TCP 6379"| n_Redis
  n_Worker_Service -->|"TCP/TLS 5432"| n_PostgreSQL
  n_Worker_Service -->|"HTTPS"| n_S3_Bucket
  n_Web_SPA_Host -->|"HTTPS"| n_S3_Bucket
```
<!-- sdlc:auto:end deployment-view -->

<!-- sdlc:auto:start decisions -->
## Architecture Decisions

| Layer | Choice | ADR |
|---|---|---|
| Frontend | React 19 | [ADR-0001](adr/frontend.md) |
| Backend | FastAPI 0.115 | [ADR-0002](adr/backend.md) |
| Database | PostgreSQL 16 | [ADR-0003](adr/database.md) |
| Cloud | AWS | [ADR-0004](adr/cloud.md) |
<!-- sdlc:auto:end decisions -->

<!-- sdlc:auto:start links -->
## Related Documents

- [Data Model](data-model.md)
- [API Specification](api/openapi.yaml)
- [Architecture Decision Records](adr/README.md)
<!-- sdlc:auto:end links -->
