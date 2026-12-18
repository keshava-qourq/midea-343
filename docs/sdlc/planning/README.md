# Planning

> Maintained by QuorQ AI SDLC. Text between `sdlc:auto` markers is regenerated; anything outside them is yours and is kept.

<!-- sdlc:auto:start narrative -->
### EPIC-001 · approved · source: planning:EPIC-001

Account & Authentication: email/password sign-up with a unique username, log in, log out, and password reset via a transactional email provider.

Assumption: authentication is email + password with a unique username used for profile URLs and search; password reset uses a transactional email provider (e.g. SendGrid) requiring an API key; there is no self-service admin signup -- admins are designated manually.

**Related:** US-001, US-002, US-003

### EPIC-002 · approved · source: planning:EPIC-002

User Profile: every user has a public profile showing avatar, bio, and a grid of their own photos.

All profiles are public to everyone. Avatars are stored in Amazon S3.

**Related:** US-004, US-005

### EPIC-003 · approved · source: planning:EPIC-003

Photo Upload & Management: users upload JPG/PNG photos up to 5MB with a caption, and can delete their own photos.

Uploaded photos are stored in Amazon S3; the system generates resized thumbnails for grid/feed display and strips EXIF location metadata for privacy. Assumption: no in-app photo editing, cropping, or filters.

**Related:** US-006, US-007

### EPIC-004 · approved · source: planning:EPIC-004

Follow & Unfollow: users build a social graph that drives the home feed and notifications.

All accounts are public, so follows require no approval.

**Related:** US-008

### EPIC-005 · approved · source: planning:EPIC-005

Home Feed: a signed-in user's home feed shows photos only from users they follow, newest first.

**Related:** US-009

### EPIC-006 · approved · source: planning:EPIC-006

Likes & Comments: users can like and comment on photos.

Likes and comments generate in-app notifications to the photo owner.

**Related:** US-010, US-011

### EPIC-007 · approved · source: planning:EPIC-007

Discovery: Search & Explore -- users find others by searching username or name, and browse an explore page of recent public photos.

Purpose: new users without follows still see content.

**Related:** US-012, US-013

### EPIC-008 · approved · source: planning:EPIC-008

In-App Notifications: users are notified when someone follows them, likes their photo, or comments on their photo.

Assumption: notifications are in-app only -- no email or SMS in this version, except the password-reset email.

**Related:** US-014

### EPIC-009 · approved · source: planning:EPIC-009

Reporting, Moderation & Admin: users can report photos/comments, and a distinct admin role reviews reports, removes content, and bans users.

Assumption: admins are designated manually (no self-service admin signup); there is a separate admin role with moderation, content-removal, and ban powers.

**Related:** US-015, US-016, US-017
<!-- sdlc:auto:end narrative -->
