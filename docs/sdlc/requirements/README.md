# Product Requirements

> Maintained by QuorQ AI SDLC. Text between `sdlc:auto` markers is regenerated; anything outside them is yours and is kept.

<!-- sdlc:auto:start narrative -->
## Summary

### REQ-TECH-STACK · approved · source: requirements:technology stack

Approved technology stack for the MVP: FastAPI backend, AWS cloud, PostgreSQL database, React frontend, chosen for fast small-team delivery of a lightweight, image-heavy social app.

- Backend: FastAPI 0.115 - straightforward web-app logic (users, follows, likes, comments, feed, moderation) with a clear API contract; pairs naturally with background image processing; fast for a small team to ship an MVP.
- Cloud: AWS - S3 gives reliable object storage with public thumbnail delivery; same provider hosts app server and database, one account/one bill.
- Database: PostgreSQL 16 - models relational data (users, follows, likes, comments, reports) cleanly, keeps counts accurate, and handles username/name search at this scale without a separate search system.
- Frontend: React 19 - built for a lively, image-heavy SPA (infinite feed, instant like/comment updates, notifications panel, upload flow); most widely used option, so most developers/components available for fast launch.

### REQ-SERVICES · approved · source: requirements:services

Three external runtime services approved: Amazon S3 for photo/avatar/thumbnail storage, SendGrid for the single transactional email (password reset), and Redis as a background job queue.

- File storage: Amazon S3 (SaaS; env AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY, AWS_REGION, S3_BUCKET) - durable storage for uploaded photos and generated thumbnails, served fast to a public feed, kept out of the database.
- Email: SendGrid (SaaS; env SENDGRID_API_KEY) - sends only the password-reset link; a transactional provider with an API key covers this without running a mail server.
- Queue: Redis as a queue (container redis:7-alpine; env REDIS_URL) - decouples thumbnail generation/EXIF-stripping and notification fan-out (new follower/like/comment) from the request path so users don't wait.
Required env vars/API keys: AWS_ACCESS_KEY_ID, AWS_REGION, AWS_SECRET_ACCESS_KEY, REDIS_URL, S3_BUCKET, SENDGRID_API_KEY.

### REQ-SCOPE · approved · source: requirements:scope

Scope is a responsive web app only (no native mobile apps), covering core photo-sharing, social graph, discovery, notifications, and moderation; DMs, stories, video, filters, hashtags, and AI moderation are explicitly excluded.

In scope: email/password sign-up with unique username; log in/out; profile with avatar and bio; photo upload with caption (JPG/PNG up to 5MB); personal photo grid; delete own photos; follow/unfollow; home feed newest-first; like photos; comment on photos; explore page of recent public photos; user search by username or name; Amazon S3 storage for photos and avatars.
Out of scope: native iOS/Android mobile apps (delivered as responsive, mobile-friendly web app only); direct messaging, stories, video posts, photo filters/editing, hashtags, and AI content moderation.

### REQ-FEAT-SIGNIN · approved · source: requirements:functional:Sign-in & accounts

Covers account creation, authentication, and self-service password reset.

- Sign up with unique username: new visitor creates an account with email, password, and unique username, then is signed in; rejects with a clear message if email/username already used, a required field is blank, or email format invalid.
- Log in and log out: registered active user signs in with email/password and reaches home feed; generic error message on wrong credentials; signed-in user can log out to end session.
- Reset password by email: user requests a password-reset email with a time-limited, single-use link, and sets a new password through it; shows the same confirmation whether or not the email is registered; rejects expired or already-used links.

### REQ-FEAT-PROFILES · approved · source: requirements:functional:Profiles

Covers editing one's own avatar/bio and viewing any user's public profile and photo grid.

- Edit avatar and bio: signed-in user uploads a JPG/PNG avatar (stored in cloud storage) and saves a bio; rejects a bio over the length limit; shows a default placeholder when no avatar is set.
- View public profile and photo grid: any user's public profile shows avatar, bio, follower/following counts, and a grid of photo thumbnails newest first, or an empty-state message when there are no photos; own profile additionally shows edit and delete-photo controls.

### REQ-FEAT-PHOTOS · approved · source: requirements:functional:Photos

Covers uploading a photo with a caption and deleting one's own photos.

- Upload a photo with caption: signed-in user uploads a JPG/PNG up to 5MB with a caption; original stored in cloud storage, a resized thumbnail generated, photo then appears on profile grid; rejects wrong format or oversize files with a message stating allowed formats and size limit.
- Delete own photo: signed-in user deletes a photo they uploaded after confirming, removing the photo, thumbnail, likes, and comments from every grid, feed, and explore page; no delete control shown on other users' photos.

### REQ-FEAT-FOLLOW-FEED · approved · source: requirements:functional:Following & home feed

Covers following/unfollowing other users and the home feed built from that social graph.

- Follow and unfollow users: signed-in user follows another user instantly with no approval, making that user's photos eligible for the follower's home feed, and can unfollow to remove them again; no follow control shown on own profile.
- View home feed: signed-in user sees a feed of photos only from users they follow, newest first, each with photo, caption, uploader, and like/comment controls; empty-state message prompts finding people to follow or visiting explore when there's nothing to show.

### REQ-FEAT-LIKES-COMMENTS · approved · source: requirements:functional:Likes & comments

Covers liking/unliking photos and commenting, with moderation of one's own comments.

- Like and unlike a photo: signed-in user likes a photo (increasing like count and notifying owner) and can tap again to remove the like; only one like per user is counted no matter how many taps.
- Comment on a photo: signed-in user posts a comment within the allowed length, shown with their username and notifying the photo owner; rejects empty or too-long comments with a validation message; comment author or photo owner can delete a comment.

### REQ-FEAT-DISCOVERY · approved · source: requirements:functional:Discovery

Covers finding other users by search and browsing recent public photos on an explore page.

- Search users: signed-in user searches by username or display name and sees a list of matching users with avatar and username, each linking to their profile; shows a no-results message when nothing matches.
- Browse the explore page: signed-in user sees recent public photos from all users (not just those followed), excluding photos removed by their owner or moderation and photos from banned users; can open a photo full-size with its caption, likes, and comments.

### REQ-FEAT-NOTIFICATIONS · approved · source: requirements:functional:Notifications

Covers in-app notifications for follows, likes, and comments.

- Receive and view notifications: an in-app notification is created for a user when someone follows them, likes their photo, or comments on their photo, identifying the actor and action; no notification for actions on one's own content; notifications list shown newest first and marked as read when viewed.

### REQ-FEAT-MODERATION · approved · source: requirements:functional:Moderation & admin

Covers user reporting of photos/comments and admin-only moderation and banning.

- Report a photo or comment: signed-in user reports a photo or comment they did not create, optionally with a reason, recording it into the admin moderation queue and confirming it; tells the user if they've already reported the same item so no duplicate is created.
- Review and remove reported content: admin opens a moderation queue showing reported photos/comments with report reason and reporter count, and can remove an item so it no longer appears anywhere, resolving its report; access denied for non-admins.
- Ban a user: admin can ban a user, ending their active sessions, preventing sign-in, and hiding their content from public view, with a message telling the banned user their account is banned on further login attempts; action unavailable/denied for non-admins.

### NFR-001 · approved · source: requirements:NFR-001

Lightweight MVP sized for a small public audience, not optimised for large-scale traffic.

[scalability] The app is sized for roughly hundreds to low thousands of users rather than large-scale traffic. Target: hundreds to low thousands of users.

### NFR-002 · approved · source: requirements:NFR-002

Passwords are stored only as hashes, never in plain text.

[security] User passwords are stored only as a hash and never in plain text, both when an account is created and when a password is changed through reset.

### NFR-003 · approved · source: requirements:NFR-003

Sessions expire after inactivity and can be explicitly ended.

[security] A signed-in session expires after the configured inactivity lifetime and requires signing in again; logging out ends the session; banning a user ends their active sessions and blocks further sign-in.

### NFR-004 · approved · source: requirements:NFR-004

The app never reveals whether a given account exists.

[security] A failed login shows a generic invalid-credentials message, and a password-reset request shows the same confirmation whether or not the email is registered, so the app does not reveal which accounts exist.

### NFR-005 · approved · source: requirements:NFR-005

Password-reset links are time-limited and single-use.

[security] Password-reset links are time-limited and can be used only once; an expired or already-used link is rejected and the user is prompted to request a new one.

### NFR-006 · approved · source: requirements:NFR-006

Only admins can moderate content or ban users; admin status is granted manually.

[security] Only users with the admin role can open the moderation queue, remove reported content, or ban users; any attempt by a non-admin user is denied. Admins are designated manually, with no self-service admin signup.

### NFR-007 · approved · source: requirements:NFR-007

Uploaded photos have their location metadata stripped.

[privacy] EXIF location metadata is removed from uploaded photos so that stored and displayed images contain no GPS or location data.

### NFR-008 · approved · source: requirements:NFR-008

Thumbnailing, EXIF stripping, and notification fan-out happen in the background, not in the request path.

[performance] Thumbnail generation and EXIF stripping run just after upload without making the user wait, and notification fan-out for new followers, likes, and comments is handled in the background; the photo appears once processing succeeds.

### NFR-009 · approved · source: requirements:NFR-009

Users see a progress/processing indicator while an upload is being processed.

[usability] While a photo upload is still being processed, the user sees a progress or processing indicator, and the photo appears once processing succeeds.

### NFR-010 · approved · source: requirements:NFR-010

Delivered as one responsive web app for mobile and desktop browsers, no native apps.

[compatibility] The product is delivered as a single responsive, mobile-friendly web application that works on mobile and desktop browsers; there are no native iOS or Android apps.
<!-- sdlc:auto:end narrative -->

<!-- sdlc:auto:start summary -->
**Requirements version:** v1  
**Delivery scope:** lightweight  
**Approved:** 2026-12-18

**Capabilities in scope:** Email and password sign-up with a unique username, Log in and log out, User profile with avatar and bio, Photo upload with caption (JPG/PNG up to 5MB), Personal photo grid on the profile, Delete own photos, Follow and unfollow other users, Home feed of followed users' photos, newest first, Like photos, Comment on photos, Explore page of recent public photos, User search by username or name, Amazon S3 storage for uploaded photos and avatars

**Approved technology stack:**

| Layer | Choice | Rationale |
|---|---|---|
| backend | FastAPI | The server work here is straightforward web-app logic: accounting for users, follows, likes, comments, feed queries, report/moderation actions, and handing photos off to storage. FastAPI is quick to write and fast to run, keeps the data shapes it accepts and returns clearly defined (helpful for a clean app-to-server contract), and pairs naturally with the background image-processing step for thumbnails. It's a good fit for a small team shipping an MVP fast. |
| cloud | AWS | Your photos need reliable object storage with public thumbnail delivery, and AWS's S3 is the default, best-documented choice for exactly that — the same provider then hosts the app server and database, so everything lives in one account with one bill. For a quick MVP that still needs to serve images fast to a public audience, this keeps the moving parts in one place. |
| database | PostgreSQL | Almost everything in this product is structured and related: users, who follows whom, which likes and comments belong to which photo, reports linked to content and reviewers. PostgreSQL models these relationships cleanly and keeps counts (like/comment totals, follower counts) accurate. It also handles the username/name search for discovery well enough on its own at your scale, so you avoid adding a separate search system. |
| frontend | React | Your product is a responsive, image-heavy web app with lots of interactive pieces — an infinite photo feed, like/comment buttons that update instantly, a notifications panel, an upload flow with thumbnails. React is built for exactly this kind of lively single-page interface, and because it's the most widely used option, you'll find the most developers and ready-made components, which matters when the goal is to launch quickly. |
<!-- sdlc:auto:end summary -->

<!-- sdlc:auto:start epics -->
## EPIC-001: Account & Authentication

Email and password sign-up with a unique username, log in, log out, and password reset via a transactional email provider. Assumption: authentication is email + password with a unique username used for profile URLs and search; password reset uses a transactional email provider (e.g. SendGrid) requiring an API key; there is no self-service admin signup — admins are designated manually.

### US-001: Sign up with email, password, and unique username

**Priority:** critical

> As a new visitor, I want to create an account with my email, a password, and a unique username, so that I can join the network and share photos.

| ID | Given | When | Then |
|---|---|---|---|
| AC-001 | I am on the sign-up page and I enter a valid email, a password, and a username not already taken | I submit the form | my account is created, my password is stored only as a hash (never in plain text), and I am signed in |
| AC-002 | I enter a username that is already in use by another account | I submit the sign-up form | the account is not created and I see an error telling me the username is already taken |
| AC-003 | I enter an email that is already registered | I submit the sign-up form | the account is not created and I see an error that the email is already in use |
| AC-004 | I leave a required field blank or enter an invalid email format | I submit the sign-up form | the account is not created and I see a validation message identifying the problem |

### US-002: Log in and log out

**Priority:** critical

> As a registered user, I want to log in with my email and password and to log out, so that I can access my account securely and end my session when done.

| ID | Given | When | Then |
|---|---|---|---|
| AC-005 | I am a registered, active user on the login page | I enter my correct email and password and submit | I am signed in and taken to my home feed |
| AC-006 | I enter an incorrect email or password | I submit the login form | I am not signed in and I see a generic error that the credentials are invalid |
| AC-007 | I am signed in | I choose to log out | my session ends and I must sign in again to access account features |
| AC-008 | I have been signed in for longer than the configured session lifetime without activity | I next make a request | my session has expired and I am required to sign in again |

### US-003: Reset password via email

**Priority:** high

> As a user who forgot my password, I want to request a password reset by email and set a new password, so that I can regain access to my account.

| ID | Given | When | Then |
|---|---|---|---|
| AC-009 | I am on the password-reset request page and enter the email of a registered account | I submit the request | a password-reset email containing a time-limited, single-use link is sent via the configured transactional email provider |
| AC-010 | I enter an email that is not registered | I submit the reset request | I see the same confirmation message as a registered email so account existence is not revealed, and no reset email is sent |
| AC-011 | I open a valid, unexpired reset link | I enter and confirm a new valid password | my password is updated (stored only as a hash), the link can no longer be reused, and I can log in with the new password |
| AC-012 | I open a reset link that has expired or already been used | I try to set a new password | the reset is rejected and I am prompted to request a new reset email |

## EPIC-002: User Profile

Each user has a public profile showing their avatar, bio, and a grid of their own photos. All profiles are public to everyone. Avatars are stored in Amazon S3.

### US-004: Edit avatar and bio

**Priority:** high

> As a signed-in user, I want to set and update my avatar image and bio text, so that others can recognise me and learn about me.

| ID | Given | When | Then |
|---|---|---|---|
| AC-013 | I am on my own profile edit screen | I upload a JPG or PNG avatar within the allowed size and save a bio | my avatar is stored in Amazon S3 and my updated avatar and bio appear on my profile |
| AC-014 | I enter a bio longer than the allowed maximum length | I try to save | the change is rejected and I see a message stating the length limit |
| AC-015 | I have not set an avatar | my profile is displayed | a default placeholder avatar is shown |

### US-005: View a public profile with photo grid

**Priority:** high

> As a any user, I want to view any user's public profile with their avatar, bio, and a grid of their photos, so that I can browse their content and decide whether to follow them.

| ID | Given | When | Then |
|---|---|---|---|
| AC-016 | a user has uploaded photos | I open their profile | I see their avatar, bio, follower/following counts, and a grid of their photo thumbnails newest first |
| AC-017 | a user has not uploaded any photos | I open their profile | I see their avatar and bio and an empty-state message in place of the grid |
| AC-018 | I open my own profile | the page loads | I additionally see controls to edit my profile and to delete my own photos |

## EPIC-003: Photo Upload & Management

Users upload JPG/PNG photos up to 5MB with a caption, and can delete their own photos. Uploaded photos are stored in Amazon S3; the system generates resized thumbnails for grid/feed display and strips EXIF location metadata for privacy. Assumption: no in-app photo editing, cropping, or filters.

### US-006: Upload a photo with a caption

**Priority:** critical

> As a signed-in user, I want to upload a JPG or PNG photo up to 5MB with a caption, so that I can share it on my profile and with my followers.

| ID | Given | When | Then |
|---|---|---|---|
| AC-019 | I select a JPG or PNG file of 5MB or smaller and enter a caption within the allowed length | I submit the upload | the original is stored in Amazon S3, a resized thumbnail is generated, EXIF location metadata is stripped, and the photo appears on my profile grid |
| AC-020 | I select a file that is not JPG or PNG, or that is larger than 5MB | I try to upload | the upload is rejected and I see a message stating the allowed formats and size limit |
| AC-021 | I upload a photo containing EXIF GPS/location metadata | the upload completes | the stored and displayed image contains no EXIF location data |
| AC-022 | the upload is in progress | the file is still being processed | I see a progress or processing indicator and the photo appears once processing succeeds |

### US-007: Delete own photo

**Priority:** high

> As a signed-in user, I want to delete photos I have uploaded, so that I can remove content I no longer want to share.

| ID | Given | When | Then |
|---|---|---|---|
| AC-023 | I am viewing one of my own photos | I choose delete and confirm | the photo, its thumbnail, and its likes and comments are removed and it no longer appears in any grid, feed, or explore page |
| AC-024 | I am viewing another user's photo | the photo is displayed | no delete control is available to me |

## EPIC-004: Follow & Unfollow

Users can follow and unfollow other users to build their social graph, which drives the home feed and notifications. All accounts are public, so follows require no approval.

### US-008: Follow and unfollow a user

**Priority:** high

> As a signed-in user, I want to follow and unfollow other users, so that I can curate whose photos appear in my home feed.

| ID | Given | When | Then |
|---|---|---|---|
| AC-025 | I am viewing the profile of a user I do not follow | I choose Follow | I immediately follow them (no approval needed), the button changes to Following, and their photos become eligible for my home feed |
| AC-026 | I am already following a user | I choose Unfollow | I stop following them and their photos no longer appear in my home feed |
| AC-027 | I am viewing my own profile | the page loads | no follow/unfollow control is shown for myself |

## EPIC-005: Home Feed

A signed-in user's home feed shows photos only from users they follow, newest first.

### US-009: View home feed of followed users

**Priority:** critical

> As a signed-in user, I want to see a feed of photos from the users I follow, newest first, so that I can keep up with people I care about.

| ID | Given | When | Then |
|---|---|---|---|
| AC-028 | I follow one or more users who have uploaded photos | I open my home feed | I see their photos ordered newest first, each showing the photo, caption, uploader, and like and comment controls |
| AC-029 | I follow no one, or those I follow have no photos | I open my home feed | I see an empty-state message prompting me to find people to follow or visit the explore page |
| AC-030 | a user I follow uploads a new photo | I refresh my home feed | the new photo appears at the top of the feed |

## EPIC-006: Likes & Comments

Users can like and comment on photos. Likes and comments generate in-app notifications to the photo owner.

### US-010: Like and unlike a photo

**Priority:** high

> As a signed-in user, I want to like and unlike a photo, so that I can show appreciation for content.

| ID | Given | When | Then |
|---|---|---|---|
| AC-031 | I am viewing a photo I have not liked | I tap Like | the like is recorded, the like count increases, and the photo owner receives an in-app notification |
| AC-032 | I have already liked a photo | I tap Like again | my like is removed and the like count decreases by one |
| AC-033 | I like the same photo | I tap Like multiple times | only one like from me is counted |

### US-011: Comment on a photo

**Priority:** high

> As a signed-in user, I want to add comments to a photo, so that I can engage with the uploader and other viewers.

| ID | Given | When | Then |
|---|---|---|---|
| AC-034 | I am viewing a photo and enter comment text within the allowed length | I submit the comment | the comment appears with my username, and the photo owner receives an in-app notification |
| AC-035 | I try to submit an empty comment or one exceeding the length limit | I submit | the comment is not posted and I see a validation message |
| AC-036 | I am the author of a comment, or the owner of the photo | I view that comment | I can delete it and it is removed from the photo |

## EPIC-007: Discovery: Search & Explore

Users can find others by searching username or name, and browse an explore page of recent public photos from all users so that new users without follows still see content.

### US-012: Search users by username or name

**Priority:** high

> As a signed-in user, I want to search for users by username or display name, so that I can find people to follow.

| ID | Given | When | Then |
|---|---|---|---|
| AC-037 | I enter a search term matching one or more users' username or name | I run the search | I see a list of matching users with avatar and username, each linking to their profile |
| AC-038 | I enter a term matching no users | I run the search | I see a no-results message |

### US-013: Browse the explore page

**Priority:** high

> As a signed-in user, I want to browse an explore page of recent public photos from all users, so that I can discover content even before I follow anyone.

| ID | Given | When | Then |
|---|---|---|---|
| AC-039 | photos exist from users across the network | I open the explore page | I see recent public photos from all users (not limited to those I follow) |
| AC-040 | a photo has been removed by moderation or its owner, or its owner has been banned | the explore page is displayed | that photo does not appear |
| AC-041 | I tap a photo on the explore page | it opens | I can view it full-size with its caption, likes, and comments |

## EPIC-008: In-App Notifications

Users receive in-app notifications when someone follows them, likes their photo, or comments on their photo. Assumption: notifications are in-app only — no email or SMS in this version, except the password-reset email.

### US-014: Receive and view in-app notifications

**Priority:** medium

> As a signed-in user, I want to receive in-app notifications for new followers, likes, and comments, so that I know when others engage with me.

| ID | Given | When | Then |
|---|---|---|---|
| AC-042 | another user follows me, likes my photo, or comments on my photo | the action occurs | an in-app notification is created for me identifying the actor and the action |
| AC-043 | I have unread notifications | I view my notifications list | I see them newest first and they are marked as read |
| AC-044 | I perform an action on my own content (e.g. liking my own photo) | the action occurs | no notification is created for myself |

## EPIC-009: Reporting, Moderation & Admin

Users can report photos and comments. A distinct admin role has a moderation queue to review reports, remove content, and ban users. Assumption: admins are designated manually (no self-service admin signup); there is a separate admin role with moderation, content-removal, and ban powers.

### US-015: Report a photo or comment

**Priority:** medium

> As a signed-in user, I want to report a photo or comment I find inappropriate, so that admins can review and act on it.

| ID | Given | When | Then |
|---|---|---|---|
| AC-045 | I am viewing a photo or comment I did not create | I choose Report and optionally provide a reason | a report is recorded and added to the admin moderation queue, and I see a confirmation |
| AC-046 | I have already reported the same item | I report it again | I am told it is already reported and no duplicate action is required of me |

### US-016: Review the moderation queue and remove content

**Priority:** high

> As a admin, I want to review reported photos and comments in a moderation queue and remove content, so that I can keep the platform safe.

| ID | Given | When | Then |
|---|---|---|---|
| AC-047 | I am signed in as an admin | I open the moderation queue | I see reported photos and comments with the report reason and reporter count |
| AC-048 | I am a non-admin user | I attempt to access the moderation queue | access is denied |
| AC-049 | I am reviewing a reported item as an admin | I remove it | the content no longer appears anywhere in the app and the related report is resolved |

### US-017: Ban a user

**Priority:** high

> As a admin, I want to ban a user who violates the rules, so that abusive accounts can no longer participate.

| ID | Given | When | Then |
|---|---|---|---|
| AC-050 | I am signed in as an admin reviewing a user | I ban that user | their active sessions end, they can no longer sign in, and their content is no longer publicly visible |
| AC-051 | a user has been banned | they attempt to log in | they are prevented from signing in and told their account is banned |
| AC-052 | I am a non-admin user | I attempt to ban another user | the action is not available and is denied |
<!-- sdlc:auto:end epics -->
