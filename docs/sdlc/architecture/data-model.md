# Data Model

<!-- sdlc:auto:start entities -->
### users

| Field | Type | PK | FK | Nullable |
|---|---|---|---|---|
| id | uuid | True | — | False |
| email | citext | False | — | False |
| username | citext | False | — | False |
| display_name | varchar(80) | False | — | True |
| password_hash | varchar(255) | False | — | False |
| bio | varchar(500) | False | — | True |
| avatar_s3_key | varchar(512) | False | — | True |
| is_admin | boolean | False | — | False |
| is_banned | boolean | False | — | False |
| created_at | timestamptz | False | — | False |

### sessions

| Field | Type | PK | FK | Nullable |
|---|---|---|---|---|
| token | varchar(64) | True | — | False |
| user_id | uuid | False | users.id | False |
| created_at | timestamptz | False | — | False |
| expires_at | timestamptz | False | — | False |
| last_seen_at | timestamptz | False | — | False |

### password_reset_tokens

| Field | Type | PK | FK | Nullable |
|---|---|---|---|---|
| token_hash | varchar(64) | True | — | False |
| user_id | uuid | False | users.id | False |
| expires_at | timestamptz | False | — | False |
| used_at | timestamptz | False | — | True |
| created_at | timestamptz | False | — | False |

### photos

| Field | Type | PK | FK | Nullable |
|---|---|---|---|---|
| id | uuid | True | — | False |
| owner_id | uuid | False | users.id | False |
| caption | varchar(2200) | False | — | True |
| original_s3_key | varchar(512) | False | — | False |
| thumbnail_s3_key | varchar(512) | False | — | True |
| status | varchar(16) | False | — | False |
| is_removed | boolean | False | — | False |
| like_count | integer | False | — | False |
| comment_count | integer | False | — | False |
| created_at | timestamptz | False | — | False |

### follows

| Field | Type | PK | FK | Nullable |
|---|---|---|---|---|
| follower_id | uuid | True | users.id | False |
| followee_id | uuid | True | users.id | False |
| created_at | timestamptz | False | — | False |

### likes

| Field | Type | PK | FK | Nullable |
|---|---|---|---|---|
| user_id | uuid | True | users.id | False |
| photo_id | uuid | True | photos.id | False |
| created_at | timestamptz | False | — | False |

### comments

| Field | Type | PK | FK | Nullable |
|---|---|---|---|---|
| id | uuid | True | — | False |
| photo_id | uuid | False | photos.id | False |
| author_id | uuid | False | users.id | False |
| body | varchar(1000) | False | — | False |
| is_removed | boolean | False | — | False |
| created_at | timestamptz | False | — | False |

### notifications

| Field | Type | PK | FK | Nullable |
|---|---|---|---|---|
| id | uuid | True | — | False |
| recipient_id | uuid | False | users.id | False |
| actor_id | uuid | False | users.id | False |
| type | varchar(16) | False | — | False |
| photo_id | uuid | False | photos.id | True |
| comment_id | uuid | False | comments.id | True |
| is_read | boolean | False | — | False |
| created_at | timestamptz | False | — | False |

### reports

| Field | Type | PK | FK | Nullable |
|---|---|---|---|---|
| id | uuid | True | — | False |
| reporter_id | uuid | False | users.id | False |
| target_type | varchar(16) | False | — | False |
| photo_id | uuid | False | photos.id | True |
| comment_id | uuid | False | comments.id | True |
| reason | varchar(500) | False | — | True |
| status | varchar(16) | False | — | False |
| created_at | timestamptz | False | — | False |
<!-- sdlc:auto:end entities -->

<!-- sdlc:auto:start relationships -->
| Source | Target | Type |
|---|---|---|
| users | sessions | one-to-many |
| users | password_reset_tokens | one-to-many |
| users | photos | one-to-many |
| users | follows | one-to-many |
| photos | likes | one-to-many |
| users | likes | one-to-many |
| photos | comments | one-to-many |
| users | comments | one-to-many |
| users | notifications | one-to-many |
| users | reports | one-to-many |
| photos | reports | one-to-many |
<!-- sdlc:auto:end relationships -->

<!-- sdlc:auto:start er-diagram -->
```mermaid
erDiagram
  users {
    uuid id PK
    citext email
    citext username
    varchar_80_ display_name
    varchar_255_ password_hash
    varchar_500_ bio
    varchar_512_ avatar_s3_key
    boolean is_admin
    boolean is_banned
    timestamptz created_at
  }
  sessions {
    varchar_64_ token PK
    uuid user_id FK
    timestamptz created_at
    timestamptz expires_at
    timestamptz last_seen_at
  }
  password_reset_tokens {
    varchar_64_ token_hash PK
    uuid user_id FK
    timestamptz expires_at
    timestamptz used_at
    timestamptz created_at
  }
  photos {
    uuid id PK
    uuid owner_id FK
    varchar_2200_ caption
    varchar_512_ original_s3_key
    varchar_512_ thumbnail_s3_key
    varchar_16_ status
    boolean is_removed
    integer like_count
    integer comment_count
    timestamptz created_at
  }
  follows {
    uuid follower_id PK,FK
    uuid followee_id PK,FK
    timestamptz created_at
  }
  likes {
    uuid user_id PK,FK
    uuid photo_id PK,FK
    timestamptz created_at
  }
  comments {
    uuid id PK
    uuid photo_id FK
    uuid author_id FK
    varchar_1000_ body
    boolean is_removed
    timestamptz created_at
  }
  notifications {
    uuid id PK
    uuid recipient_id FK
    uuid actor_id FK
    varchar_16_ type
    uuid photo_id FK
    uuid comment_id FK
    boolean is_read
    timestamptz created_at
  }
  reports {
    uuid id PK
    uuid reporter_id FK
    varchar_16_ target_type
    uuid photo_id FK
    uuid comment_id FK
    varchar_500_ reason
    varchar_16_ status
    timestamptz created_at
  }
  users ||--o{ sessions : "one-to-many"
  users ||--o{ password_reset_tokens : "one-to-many"
  users ||--o{ photos : "one-to-many"
  users ||--o{ follows : "one-to-many"
  photos ||--o{ likes : "one-to-many"
  users ||--o{ likes : "one-to-many"
  photos ||--o{ comments : "one-to-many"
  users ||--o{ comments : "one-to-many"
  users ||--o{ notifications : "one-to-many"
  users ||--o{ reports : "one-to-many"
  photos ||--o{ reports : "one-to-many"
```
<!-- sdlc:auto:end er-diagram -->
