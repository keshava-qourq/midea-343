# Sprint Plan

> Maintained by QuorQ AI SDLC. Text between `sdlc:auto` markers is regenerated; anything outside them is yours and is kept.

<!-- sdlc:auto:start sprints -->
## Sprint 1: Sprint 1

EPIC-001 Account & Authentication

Capacity: 30 points · Committed: 11

| Key | Type | Title | Points | Role | Depends on |
|---|---|---|---|---|---|
| US-001 | Story | Sign up with email, password, and unique username | 3 | backend-agent | — |
| US-002 | Story | Log in and log out | 3 | backend-agent | US-001 |
| US-003 | Story | Reset password via email | 5 | backend-agent | US-001 |

## Sprint 2: Sprint 2

EPIC-002 User Profile + EPIC-003 Photo Upload & Management

Capacity: 30 points · Committed: 17

| Key | Type | Title | Points | Role | Depends on |
|---|---|---|---|---|---|
| US-006 | Story | Upload a photo with a caption | 8 | backend-agent | US-001 |
| ↳ US-006-T1 | Task | Implement POST /photos upload endpoint with format/size validation | — | backend-agent | — |
| ↳ US-006-T2 | Task | Add background worker job for thumbnail generation and EXIF stripping | — | backend-agent | — |
| ↳ US-006-T3 | Task | Wire S3 storage for originals and generated thumbnails | — | backend-agent | — |
| ↳ US-006-T4 | Task | Build frontend upload flow with progress/processing indicator | — | frontend-agent | — |
| US-004 | Story | Edit avatar and bio | 3 | backend-agent | US-001 |
| US-005 | Story | View a public profile with photo grid | 3 | frontend-agent | US-001, US-004 |
| US-007 | Story | Delete own photo | 3 | backend-agent | US-006 |

## Sprint 3: Sprint 3

EPIC-004 Follow & Unfollow + EPIC-005 Home Feed + EPIC-006 Likes & Comments

Capacity: 30 points · Committed: 16

| Key | Type | Title | Points | Role | Depends on |
|---|---|---|---|---|---|
| US-008 | Story | Follow and unfollow a user | 3 | backend-agent | US-001 |
| US-009 | Story | View home feed of followed users | 5 | backend-agent | US-006, US-008 |
| US-010 | Story | Like and unlike a photo | 3 | backend-agent | US-006 |
| US-011 | Story | Comment on a photo | 5 | backend-agent | US-006 |

## Sprint 4: Sprint 4

EPIC-007 Discovery: Search & Explore + EPIC-008 In-App Notifications

Capacity: 30 points · Committed: 14

| Key | Type | Title | Points | Role | Depends on |
|---|---|---|---|---|---|
| US-012 | Story | Search users by username or name | 3 | frontend-agent | US-001 |
| US-013 | Story | Browse the explore page | 3 | frontend-agent | US-006, US-010, US-011 |
| US-014 | Story | Receive and view in-app notifications | 8 | backend-agent | US-008, US-010, US-011 |
| ↳ US-014-T1 | Task | Add notifications schema and creation hooks on follow/like/comment events | — | backend-agent | — |
| ↳ US-014-T2 | Task | Implement background fan-out worker job | — | backend-agent | — |
| ↳ US-014-T3 | Task | Implement GET /notifications with read/unread marking | — | backend-agent | — |
| ↳ US-014-T4 | Task | Build frontend notifications panel | — | frontend-agent | — |

## Sprint 5: Sprint 5

EPIC-009 Reporting, Moderation & Admin

Capacity: 30 points · Committed: 13

| Key | Type | Title | Points | Role | Depends on |
|---|---|---|---|---|---|
| US-015 | Story | Report a photo or comment | 3 | backend-agent | US-006, US-011 |
| US-016 | Story | Review the moderation queue and remove content | 5 | backend-agent | US-015 |
| US-017 | Story | Ban a user | 5 | backend-agent | US-002, US-016 |

## Unscheduled

_Nothing unscheduled._
<!-- sdlc:auto:end sprints -->
