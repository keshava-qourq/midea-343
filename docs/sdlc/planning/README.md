# Planning

> Maintained by QuorQ AI SDLC. Text between `sdlc:auto` markers is regenerated; anything outside them is yours and is kept.

<!-- sdlc:auto:start narrative -->
### EPIC-001 · approved · source: planning:EPIC-001

Account & Authentication: email/password sign-up with a unique username, log in/out, and password reset via a transactional email provider.

Assumption: authentication is email + password with a unique username used for profile URLs and search; password reset uses a transactional email provider (e.g. SendGrid) requiring an API key; there is no self-service admin signup - admins are designated manually.

**Related:** US-001, US-002, US-003

### EPIC-002 · approved · source: planning:EPIC-002

User Profile: every user has a public profile showing avatar, bio, and a grid of their own photos.

All profiles are public to everyone. Avatars are stored in Amazon S3.

**Related:** US-004, US-005

### EPIC-003 · approved · source: planning:EPIC-003

Photo Upload & Management: users upload JPG/PNG photos up to 5MB with a caption and can delete their own photos.

Uploaded photos are stored in Amazon S3; the system generates resized thumbnails for grid/feed display and strips EXIF location metadata for privacy. Assumption: no in-app photo editing, cropping, or filters.

**Related:** US-006, US-007

### EPIC-004 · approved · source: planning:EPIC-004

Follow & Unfollow: users build a social graph that drives the home feed and notifications.

All accounts are public, so follows require no approval.

**Related:** US-008

### EPIC-005 · approved · source: planning:EPIC-005

Home Feed: a signed-in user's home feed shows photos only from users they follow, newest first.

No additional assumptions given beyond the feed being follow-driven and newest-first.

**Related:** US-009

### EPIC-006 · approved · source: planning:EPIC-006

Likes & Comments: users can like and comment on photos, generating in-app notifications to the photo owner.

Likes and comments generate in-app notifications to the photo owner.

**Related:** US-010, US-011

### EPIC-007 · approved · source: planning:EPIC-007

Discovery: users find others via search and browse an explore page of recent public photos.

Explore lets new users without follows still see content from across the network.

**Related:** US-012, US-013

### EPIC-008 · approved · source: planning:EPIC-008

In-App Notifications: users are notified when someone follows them, likes their photo, or comments on their photo.

Assumption: notifications are in-app only - no email or SMS in this version, except the password-reset email.

**Related:** US-014

### EPIC-009 · approved · source: planning:EPIC-009

Reporting, Moderation & Admin: users can report photos/comments, and admins review a moderation queue, remove content, and ban users.

Assumption: admins are designated manually (no self-service admin signup); there is a separate admin role with moderation, content-removal, and ban powers.

**Related:** US-015, US-016, US-017

### SPRINT-1 · approved · source: planning:Sprint 1

Sprint 1 builds Account & Authentication: sign-up, login/logout, and password reset.

Goal: EPIC-001 Account & Authentication. Capacity: 30 points. Items: US-001 Sign up with unique username (3 pts, backend-agent), US-002 Log in and log out (3 pts, backend-agent), US-003 Reset password via email (5 pts, backend-agent). Planned total: 11 of 30 points.

**Related:** EPIC-001, US-001, US-002, US-003

### SPRINT-2 · approved · source: planning:Sprint 2

Sprint 2 builds User Profile and Photo Upload & Management.

Goal: EPIC-002 User Profile + EPIC-003 Photo Upload & Management. Capacity: 30 points. Items: US-004 Edit avatar and bio (3 pts, backend-agent), US-005 View a public profile with photo grid (3 pts, frontend-agent), US-006 Upload a photo with a caption (8 pts, backend-agent, with tasks: implement POST /photos upload endpoint with validation, background worker job for thumbnail/EXIF, wire S3 storage, frontend upload flow with progress indicator), US-007 Delete own photo (3 pts, backend-agent). Planned total: 17 of 30 points.

**Related:** EPIC-002, EPIC-003, US-004, US-005, US-006, US-007

### SPRINT-3 · approved · source: planning:Sprint 3

Sprint 3 builds Follow & Unfollow, Home Feed, and Likes & Comments.

Goal: EPIC-004 Follow & Unfollow + EPIC-005 Home Feed + EPIC-006 Likes & Comments. Capacity: 30 points. Items: US-008 Follow and unfollow a user (3 pts, backend-agent), US-009 View home feed of followed users (5 pts, backend-agent), US-010 Like and unlike a photo (3 pts, backend-agent), US-011 Comment on a photo (5 pts, backend-agent). Planned total: 16 of 30 points.

**Related:** EPIC-004, EPIC-005, EPIC-006, US-008, US-009, US-010, US-011

### SPRINT-4 · approved · source: planning:Sprint 4

Sprint 4 builds Discovery (search & explore) and In-App Notifications.

Goal: EPIC-007 Discovery: Search & Explore + EPIC-008 In-App Notifications. Capacity: 30 points. Items: US-012 Search users by username or name (3 pts, frontend-agent), US-013 Browse the explore page (3 pts, frontend-agent), US-014 Receive and view in-app notifications (8 pts, backend-agent, with tasks: notifications schema and creation hooks, background fan-out worker job, GET /notifications with read/unread marking, frontend notifications panel). Planned total: 14 of 30 points.

**Related:** EPIC-007, EPIC-008, US-012, US-013, US-014

### SPRINT-5 · approved · source: planning:Sprint 5

Sprint 5 builds Reporting, Moderation & Admin.

Goal: EPIC-009 Reporting, Moderation & Admin. Capacity: 30 points. Items: US-015 Report a photo or comment (3 pts, backend-agent), US-016 Review the moderation queue and remove content (5 pts, backend-agent), US-017 Ban a user (5 pts, backend-agent). Planned total: 13 of 30 points.

**Related:** EPIC-009, US-015, US-016, US-017
<!-- sdlc:auto:end narrative -->
