# Planning

> Maintained by QuorQ AI SDLC. Text between `sdlc:auto` markers is regenerated; anything outside them is yours and is kept.

<!-- sdlc:auto:start narrative -->
### EPIC-001 · approved · source: planning:EPIC-001

Covers email/password sign-up with a unique username, login/logout, and email-based password reset.

Goal: Email and password sign-up with a unique username, log in, log out, and password reset via a transactional email provider. Assumption stated in input: authentication is email + password with a unique username used for profile URLs and search; password reset uses a transactional email provider (e.g. SendGrid) requiring an API key (<your-api-key>); no self-service admin signup -- admins are designated manually.

**Related:** US-001, US-002, US-003

### EPIC-002 · approved · source: planning:EPIC-002

Covers the public user profile: avatar, bio, and a grid of the user's own photos.

Goal: Each user has a public profile showing their avatar, bio, and a grid of their own photos. All profiles are public to everyone. Avatars are stored in Amazon S3.

**Related:** US-004, US-005

### EPIC-003 · approved · source: planning:EPIC-003

Covers photo upload with captions and deletion of a user's own photos.

Goal: Users upload JPG/PNG photos up to 5MB with a caption, and can delete their own photos. Uploaded photos are stored in Amazon S3; the system generates resized thumbnails for grid/feed display and strips EXIF location metadata for privacy. Assumption stated in input: no in-app photo editing, cropping, or filters.

**Related:** US-006, US-007

### EPIC-004 · approved · source: planning:EPIC-004

Covers following and unfollowing other users to build the social graph that drives the feed.

Goal: Users can follow and unfollow other users to build their social graph, which drives the home feed and notifications. All accounts are public, so follows require no approval.

**Related:** US-008

### EPIC-005 · approved · source: planning:EPIC-005

Covers the home feed showing photos from followed users, newest first.

Goal: A signed-in user's home feed shows photos only from users they follow, newest first.

**Related:** US-009

### EPIC-006 · approved · source: planning:EPIC-006

Covers liking and commenting on photos, with resulting in-app notifications to the photo owner.

Goal: Users can like and comment on photos. Likes and comments generate in-app notifications to the photo owner.

**Related:** US-010, US-011

### EPIC-007 · approved · source: planning:EPIC-007

Covers user search and an explore page of recent public photos for discovery.

Goal: Users can find others by searching username or name, and browse an explore page of recent public photos from all users so that new users without follows still see content.

**Related:** US-012, US-013

### EPIC-008 · approved · source: planning:EPIC-008

Covers in-app notifications for new followers, likes, and comments.

Goal: Users receive in-app notifications when someone follows them, likes their photo, or comments on their photo. Assumption stated in input: notifications are in-app only -- no email or SMS in this version, except the password-reset email.

**Related:** US-014

### EPIC-009 · approved · source: planning:EPIC-009

Covers user reporting of content and an admin role with a moderation queue, content removal, and ban powers.

Goal: Users can report photos and comments. A distinct admin role has a moderation queue to review reports, remove content, and ban users. Assumption stated in input: admins are designated manually (no self-service admin signup); there is a separate admin role with moderation, content-removal, and ban powers.

**Related:** US-015, US-016, US-017

### SPRINT-1 · approved · source: plan:Sprint 1

Sprint 1 targets EPIC-001 (Account & Authentication) with a capacity of 30 points.

Plan v1, approved. Goal: EPIC-001 Account & Authentication. Capacity: 30. Assigned stories: US-001 (3 pts, backend-agent), US-002 (3 pts, backend-agent), US-003 (5 pts, backend-agent). Sum of assigned story points (11) is below stated capacity (30) per the input as given.

**Related:** EPIC-001, US-001, US-002, US-003

### SPRINT-2 · approved · source: plan:Sprint 2

Sprint 2 targets EPIC-002 (User Profile) and EPIC-003 (Photo Upload & Management) with a capacity of 30 points.

Plan v1, approved. Goal: EPIC-002 User Profile + EPIC-003 Photo Upload & Management. Capacity: 30. Assigned stories: US-004 (3 pts, backend-agent), US-005 (3 pts, frontend-agent), US-006 (8 pts, backend-agent), US-007 (3 pts, backend-agent). Assigned tasks under US-006: US-006-T1 upload endpoint w/ format-size validation (backend-agent), US-006-T2 background worker for thumbnail generation and EXIF stripping (backend-agent), US-006-T3 wire S3 storage for originals/thumbnails (backend-agent), US-006-T4 frontend upload flow with progress indicator (frontend-agent); task points unassigned.

**Related:** EPIC-002, EPIC-003, US-004, US-005, US-006, US-007, US-006-T1, US-006-T2, US-006-T3, US-006-T4

### SPRINT-3 · approved · source: plan:Sprint 3

Sprint 3 targets EPIC-004 (Follow & Unfollow), EPIC-005 (Home Feed), and EPIC-006 (Likes & Comments) with a capacity of 30 points.

Plan v1, approved. Goal: EPIC-004 Follow & Unfollow + EPIC-005 Home Feed + EPIC-006 Likes & Comments. Capacity: 30. Assigned stories: US-008 (3 pts, backend-agent), US-009 (5 pts, backend-agent), US-010 (3 pts, backend-agent), US-011 (5 pts, backend-agent).

**Related:** EPIC-004, EPIC-005, EPIC-006, US-008, US-009, US-010, US-011

### SPRINT-4 · approved · source: plan:Sprint 4

Sprint 4 targets EPIC-007 (Discovery: Search & Explore) and EPIC-008 (In-App Notifications) with a capacity of 30 points.

Plan v1, approved. Goal: EPIC-007 Discovery: Search & Explore + EPIC-008 In-App Notifications. Capacity: 30. Assigned stories: US-012 (3 pts, frontend-agent), US-013 (3 pts, frontend-agent), US-014 (8 pts, backend-agent). Assigned tasks under US-014: US-014-T1 notifications schema and creation hooks (backend-agent), US-014-T2 background fan-out worker (backend-agent), US-014-T3 GET /notifications with read/unread marking (backend-agent), US-014-T4 frontend notifications panel (frontend-agent); task points unassigned.

**Related:** EPIC-007, EPIC-008, US-012, US-013, US-014, US-014-T1, US-014-T2, US-014-T3, US-014-T4

### SPRINT-5 · approved · source: plan:Sprint 5

Sprint 5 targets EPIC-009 (Reporting, Moderation & Admin) with a capacity of 30 points.

Plan v1, approved. Goal: EPIC-009 Reporting, Moderation & Admin. Capacity: 30. Assigned stories: US-015 (3 pts, backend-agent), US-016 (5 pts, backend-agent), US-017 (5 pts, backend-agent).

**Related:** EPIC-009, US-015, US-016, US-017
<!-- sdlc:auto:end narrative -->
