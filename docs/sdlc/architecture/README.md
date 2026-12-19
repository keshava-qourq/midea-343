# Architecture

> Maintained by QuorQ AI SDLC. Text between `sdlc:auto` markers is regenerated; anything outside them is yours and is kept.

<!-- sdlc:auto:start narrative -->
## Overview

### ARCH-OVERVIEW · approved · source: architecture:summary

A lightweight Instagram-style web app: a React SPA talks to a FastAPI REST API over HTTPS using bearer-token sessions; PostgreSQL holds structured data; S3 stores photos/avatars/thumbnails; a Redis-backed worker handles thumbnails, EXIF stripping and notification fan-out; SendGrid sends the password-reset email.

A lightweight Instagram-style responsive web app: a React 19 single-page frontend on its own origin talks to a FastAPI 0.115 REST API over HTTPS using opaque bearer-token server-side sessions. PostgreSQL 16 holds all structured data (users, follows, photos, likes, comments, notifications, reports, sessions, reset tokens). Uploaded photos and avatars live in Amazon S3; a Redis-backed background worker generates thumbnails, strips EXIF location metadata, and fans out in-app notifications so users never wait. SendGrid sends the single transactional email (password reset). Admins designated manually get a moderation queue to review reports, remove content, and ban users. Sized for hundreds to low thousands of users.

**Related:** REQ-TECH-STACK, REQ-SERVICES, REQ-SCOPE

### ARCH-COMP-SPA · approved · source: architecture:component:spa

React 19 single-page app delivering the entire responsive UI: auth, profiles, upload, feed, likes/comments, search, explore, notifications, and admin moderation screens.

Responsive single-page UI: auth flows, profiles, upload with progress indicator, feed with infinite scroll, likes/comments, search, explore, notifications panel, admin moderation screens. Stores the opaque session token and sends it as Authorization: Bearer on every call.

**Related:** REQ-FEAT-SIGNIN, REQ-FEAT-PROFILES, REQ-FEAT-PHOTOS, REQ-FEAT-FOLLOW-FEED, REQ-FEAT-LIKES-COMMENTS, REQ-FEAT-DISCOVERY, REQ-FEAT-NOTIFICATIONS, REQ-FEAT-MODERATION

### ARCH-COMP-API · approved · source: architecture:component:api

FastAPI backend serving all REST endpoints, enforcing auth/admin checks, and writing to PostgreSQL, S3, and the job queue.

REST API for accounts, sessions, profiles, photo upload hand-off, follows, feed, likes, comments, search, explore, notifications, reports, moderation and bans. Validates input, enforces auth and admin role, writes to PostgreSQL and S3, and enqueues background jobs.

**Related:** REQ-FEAT-SIGNIN, REQ-FEAT-PROFILES, REQ-FEAT-PHOTOS, REQ-FEAT-FOLLOW-FEED, REQ-FEAT-LIKES-COMMENTS, REQ-FEAT-DISCOVERY, REQ-FEAT-NOTIFICATIONS, REQ-FEAT-MODERATION

### ARCH-COMP-WORKER · approved · source: architecture:component:worker

Python RQ background worker (same FastAPI codebase) that generates thumbnails, strips EXIF location data, and fans out notifications.

Consumes Redis jobs: generate resized thumbnails, strip EXIF location metadata, upload derived images to S3, and fan out in-app notifications for follows, likes and comments.

**Related:** REQ-FEAT-PHOTOS, REQ-FEAT-NOTIFICATIONS, NFR-007, NFR-008

### ARCH-COMP-DB · approved · source: architecture:component:db

PostgreSQL 16 is the system of record for all structured/relational data and supports username/name search.

System of record for all structured and relational data and for username/name search; keeps like/comment/follower counts accurate.

**Related:** REQ-FEAT-SIGNIN, REQ-FEAT-PROFILES, REQ-FEAT-PHOTOS, REQ-FEAT-FOLLOW-FEED, REQ-FEAT-LIKES-COMMENTS, REQ-FEAT-DISCOVERY, REQ-FEAT-NOTIFICATIONS, REQ-FEAT-MODERATION

### ARCH-COMP-S3 · approved · source: architecture:component:s3

Amazon S3 stores originals, avatars, and generated thumbnails, served to the public feed and explore page.

Durable object storage for original photos, avatars and generated thumbnails, served fast to the public feed and explore page.

**Related:** REQ-SERVICES, REQ-FEAT-PHOTOS, REQ-FEAT-PROFILES

### ARCH-COMP-QUEUE · approved · source: architecture:component:queue

Redis 7 queue decoupling upload and notification processing from the request path.

Message queue decoupling upload/notification work from the request path.

**Related:** REQ-SERVICES, NFR-008

### ARCH-COMP-EMAIL · approved · source: architecture:component:email

SendGrid delivers the single transactional email: the password-reset link.

Transactional email delivery for the password-reset link only.

**Related:** REQ-SERVICES, REQ-FEAT-SIGNIN, NFR-004, NFR-005

### ARCH-PATH-UPLOAD · approved · source: architecture:critical-path:photo-upload

Photo upload is synchronous for validation/storage, then async for thumbnailing and EXIF stripping so users don't wait.

User uploads a JPG/PNG up to 5MB with a caption. The API validates type and size, stores the original in S3, creates a photo row in 'processing' state, enqueues a job, and returns immediately; the worker makes a thumbnail, strips EXIF location data, uploads the thumbnail, and marks the photo ready so it appears in grid and feed.

**Related:** REQ-FEAT-PHOTOS, NFR-007, NFR-008, NFR-009

### ARCH-PATH-LOGIN · approved · source: architecture:critical-path:login

Login verifies a bcrypt hash and account status, then issues an opaque bearer token resolved to a session on each request.

User logs in with email and password; the API verifies the bcrypt hash and that the account is active (not banned), creates a server-side session row, and returns an opaque token in the response body. The SPA stores it and sends it as a bearer token; each request resolves the token to a session, checks expiry and ban state, then authorizes.

**Related:** REQ-FEAT-SIGNIN, NFR-002, NFR-003, NFR-004

### ARCH-PATH-LIKE · approved · source: architecture:critical-path:like-notification

Likes are enforced unique per user/photo at the database level; notification creation happens asynchronously via the worker.

User likes a photo. A unique (user, photo) constraint keeps one like per user; the count reflects distinct likes. A notification job is enqueued and the worker creates an in-app notification for the photo owner unless the actor is the owner.

**Related:** REQ-FEAT-LIKES-COMMENTS, REQ-FEAT-NOTIFICATIONS, NFR-008

### ARCH-PATH-ADMIN · approved · source: architecture:critical-path:admin-moderation

Admin moderation removes content globally and resolves its report; banning ends sessions and hides content immediately.

An admin reviews the moderation queue and removes a reported item or bans a user. Removal hides content everywhere and resolves reports; a ban deletes the user's active sessions, blocks future login, and hides their content from public views.

**Related:** REQ-FEAT-MODERATION, NFR-006, NFR-003

### ARCH-DATA-MODEL · approved · source: architecture:entities

Nine PostgreSQL entities model accounts, sessions, photos, the social graph, engagement, notifications, and moderation.

- users: id, email, username, display_name, password_hash, bio, avatar_s3_key, is_admin, is_banned, created_at
- sessions: token, user_id, created_at, expires_at, last_seen_at
- password_reset_tokens: token_hash, user_id, expires_at, used_at, created_at
- photos: id, owner_id, caption, original_s3_key, thumbnail_s3_key, status, is_removed, like_count, comment_count, created_at
- follows: follower_id, followee_id, created_at
- likes: user_id, photo_id, created_at
- comments: id, photo_id, author_id, body, is_removed, created_at
- notifications: id, recipient_id, actor_id, type, photo_id, comment_id, is_read, created_at
- reports: id, reporter_id, target_type, photo_id, comment_id, reason, status, created_at

**Related:** REQ-FEAT-SIGNIN, REQ-FEAT-PROFILES, REQ-FEAT-PHOTOS, REQ-FEAT-FOLLOW-FEED, REQ-FEAT-LIKES-COMMENTS, REQ-FEAT-NOTIFICATIONS, REQ-FEAT-MODERATION

### ARCH-API-SURFACE · approved · source: architecture:endpoints

REST surface covering auth, profile, photos, social graph, discovery, notifications, reporting, and admin moderation.

Auth: POST /auth/signup, POST /auth/login, POST /auth/logout, POST /auth/password-reset/request, POST /auth/password-reset/confirm.
Profile: GET /me, PATCH /me/profile, POST /me/avatar, GET /users/{username}, GET /users/{username}/photos.
Discovery: GET /search/users, GET /explore.
Photos: POST /photos, GET /photos/{id}, DELETE /photos/{id}.
Feed & social: GET /feed, POST /users/{username}/follow, DELETE /users/{username}/follow.
Engagement: POST /photos/{id}/like, GET /photos/{id}/comments, POST /photos/{id}/comments, DELETE /comments/{id}.
Notifications: GET /notifications.
Moderation: POST /reports, GET /admin/moderation/queue, POST /admin/moderation/{report_id}/remove, POST /admin/users/{id}/ban. Each endpoint's validation/authorization behaviour matches its corresponding functional requirement (see requirements section).

**Related:** REQ-FEAT-SIGNIN, REQ-FEAT-PROFILES, REQ-FEAT-PHOTOS, REQ-FEAT-FOLLOW-FEED, REQ-FEAT-LIKES-COMMENTS, REQ-FEAT-DISCOVERY, REQ-FEAT-NOTIFICATIONS, REQ-FEAT-MODERATION

### ARCH-DEPLOY-TOPOLOGY · approved · source: architecture:deployment-nodes

All-AWS deployment: static SPA via S3/CloudFront, API and worker on ECS Fargate/EC2 behind an ALB, RDS PostgreSQL, Redis, S3 bucket, plus SendGrid as external SaaS.

- Web SPA Host: Static site hosting (S3 + CloudFront) for the React bundle (Vite build)
- API Service: FastAPI on AWS (ECS Fargate or single EC2) behind an ALB, Python 3.12 / Uvicorn
- Worker Service: RQ worker process on AWS (same container image, different entrypoint), Python 3.12
- PostgreSQL: Amazon RDS for PostgreSQL 16
- Redis: redis:7-alpine container, or ElastiCache for dev
- S3 Bucket: Amazon S3 for originals, avatars and thumbnails
- SendGrid: transactional email API, SaaS

**Related:** REQ-TECH-STACK, REQ-SERVICES, NFR-001

### ARCH-TECH-DECISIONS · approved · source: architecture:technology-decisions

Architecture confirms the product-owner-approved stack (React, FastAPI, PostgreSQL, AWS) against named alternatives, with architecture-specific rationale.

- Frontend: React 19 (alternatives considered: Vue, Svelte) - built as a Vite SPA on its own origin; drives infinite feed, instant like/comment updates, upload-progress UI, notifications panel and admin screens; stores the opaque session token for bearer auth.
- Backend: FastAPI 0.115 (alternatives considered: Django REST Framework, Flask) - typed request/response models give a clean app-to-server contract for accounts, follows, likes, comments, feed and moderation; pairs naturally with the Redis-backed image-processing step.
- Database: PostgreSQL 16 (alternatives considered: MySQL, MongoDB) - models the relational graph (users, follows, likes, comments, reports) and keeps counts accurate; trigram/citext indexes cover username and name search in-database, so no separate search engine is added.
- Cloud: AWS (alternatives considered: Google Cloud, Azure) - S3 stores originals, avatars and public thumbnails; RDS hosts PostgreSQL; ECS/EC2 runs the API and worker, one account, one bill.

**Related:** REQ-TECH-STACK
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
