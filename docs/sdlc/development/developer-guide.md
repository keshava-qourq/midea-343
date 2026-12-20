# Developer Guide

> Maintained by QuorQ AI SDLC. Text between `sdlc:auto` markers is regenerated; anything outside them is yours and is kept.

<!-- sdlc:auto:start status -->
_Up to date._
<!-- sdlc:auto:end status -->

<!-- sdlc:auto:start source -->
Generated from commit `35d78ef` · model `claude-sonnet-5`
<!-- sdlc:auto:end source -->

<!-- sdlc:auto:start overview -->
midea-343 is a generated Instagram-style photo-sharing app (sign up/log in, profile with avatar/bio/photo grid, photo upload with captions, follow/unfollow, home feed, likes and comments, plus admin moderation). The repository holds two separate generated applications: a FastAPI 0.115 backend (backend/) with a full set of routers, SQLAlchemy models, Alembic migrations and Pydantic schemas implementing the API, and a Vite + React 19 single-page frontend (frontend/) whose screens were approved against a design and currently run on seeded sample data rather than being wired to the backend. The backend defaults to a local SQLite database for easy startup, runs its Alembic migrations automatically at process start, and optionally integrates with S3-compatible object storage, Redis-backed background jobs (via rq) and SendGrid for transactional email, falling back to local disk / skipped email sends when those are not configured.
<!-- sdlc:auto:end overview -->

<!-- sdlc:auto:start prerequisites -->
- Python 3.12 (matches backend/Dockerfile base image)
- Node.js (for npm/Vite tooling; frontend uses Vite 6, React 19, TypeScript 5.6)
- Docker and Docker Compose (for docker-compose.yml's PostgreSQL and Redis services)
- PostgreSQL 16 (approved stack per frontend/README.md; required for backend tests per TESTING.md)
<!-- sdlc:auto:end prerequisites -->

<!-- sdlc:auto:start setup -->
1. Clone the repository and `cd` into it.
2. Copy the backend environment template: `cp .env.example .env` and fill in values (RESET_TOKEN_LIFETIME_MINUTES, SENDGRID_API_KEY/SENDGRID_FROM_EMAIL, PASSWORD_RESET_URL_BASE, S3_BUCKET/PHOTOS_S3_ENDPOINT_URL, PHOTO_STORAGE_DIR, PHOTO_PROCESSING_DELAY_SECONDS as applicable); leave SENDGRID_API_KEY and S3_BUCKET unset for local development.
3. Backend: `cd backend && pip install -r requirements.txt`.
4. Start the backend: `uvicorn app.main:app --reload` -- this runs Alembic migrations and seeding automatically on startup and uses the default SQLite database (app.db) unless DATABASE_URL is set.
5. Optional, for PostgreSQL/Redis locally: from the repo root run `docker compose up` to start the `db` (Postgres 16) and `redis-queue` (Redis 7) services, then set DATABASE_URL to point at the db service.
6. Frontend: `cd frontend && npm install`.
7. Start the frontend: `npm run dev` (serves the SPA against seeded sample data by default).
<!-- sdlc:auto:end setup -->

<!-- sdlc:auto:start run -->
| Name | Command | Description |
|---|---|---|
| backend dev server | `uvicorn app.main:app --reload` | Runs the FastAPI app from backend/, applying Alembic migrations and seeding on startup. |
| frontend dev | `npm run dev` | Starts the Vite dev server for the React SPA. |
| frontend build | `npm run build` | Bundles the frontend for deployment (vite build; does not typecheck). |
| frontend preview | `npm run preview` | Serves the built frontend bundle locally. |
| frontend typecheck | `npm run typecheck` | Runs tsc --noEmit over the frontend. |
| gen:api | `npm run gen:api` | Exports the backend's OpenAPI document and regenerates the typed frontend API client/schema from it. |
<!-- sdlc:auto:end run -->

<!-- sdlc:auto:start structure -->
| Path | Purpose |
|---|---|
| `backend` | FastAPI service: app code, Alembic migrations, tests, and scripts. |
| `backend/app` | Application package: main.py entrypoint, routers, models, schemas, auth, services, database setup. |
| `backend/alembic` | Alembic migration environment and versioned migration scripts (backend/alembic/versions). |
| `backend/tests` | Pytest suite, split into tests/unit and tests/integration (one integration test module per user story). |
| `backend/scripts` | Utility scripts, e.g. export_openapi.py and smoke.py. |
| `frontend` | Vite + React 19 single-page app: approved, generated screens. |
| `frontend/src` | App source: screens/, blocks/ (shared UI building blocks), lib/ (api client helpers, theming, icons), api/ (generated OpenAPI client and schema), App.tsx, main.tsx. |
| `frontend/e2e` | Playwright end-to-end specs, one per user story, plus e2e/support helpers. |
| `.github/workflows` | CI/CD: deploy.yml builds and pushes the backend image and deploys the built frontend to AWS Amplify via OIDC. |
| `.quorq` | Quorq platform metadata for this project (handoff and project-start records). |
| `.devcontainer` | Dev container configuration for a consistent local environment. |
<!-- sdlc:auto:end structure -->

<!-- sdlc:auto:start conventions -->
- Backend: one router module per architecture component (admin, auth, comments, explore, feed, notifications, password_reset, photos, profile, reports, users), each mounted in app/main.py.
- All request/response models derive from ApiModel (app/api_model.py), which serializes fields as camelCase JSON while Python code stays snake_case.
- Business logic and persistence helpers live in app/services.py, kept out of router handlers; routers only validate, call services, and shape responses.
- Errors are raised as ApiException with a fixed (code, message) pair (app/errors.py) and rendered by a single exception handler into {code, message} bodies.
- Database schema changes go through Alembic migrations only (backend/alembic/versions); the app calls `alembic upgrade head` on startup rather than using create_all.
- Backend integration tests are named per user story (test_usNNN_*.py) and per test case id (e.g. tc102) so a JUnit report can be matched back to the test plan (see TESTING.md).
- Frontend screens live one-per-module under src/screens/, each with a colocated *.test.tsx component test; reusable UI primitives live in src/blocks and src/lib/ui.tsx.
- Frontend API types and client are generated from the backend's OpenAPI document via `npm run gen:api` (openapi-typescript + openapi-fetch) rather than hand-written.
- Styling uses Tailwind CSS v4 plus brand tokens in src/lib/brand.ts and CSS variables in src/index.css.
<!-- sdlc:auto:end conventions -->

<!-- sdlc:auto:start testing -->
| Name | Command | Description |
|---|---|---|
| backend unit+integration tests | `pytest` | Runs backend/tests (unit + integration); requires PostgreSQL per TESTING.md and writes a JUnit report to reports/junit/pytest.xml. |
| backend lint | `ruff check .` | Lints the backend Python code. |
| backend format check | `ruff format .` | Formats/checks formatting of backend Python code. |
| frontend unit tests | `npm test` | Runs Vitest component tests under src/, with coverage and a JUnit report at reports/junit/vitest.xml. |
| frontend e2e tests | `npm run test:e2e` | Runs Playwright specs in frontend/e2e; boots the backend (from backend/.venv) and the built frontend locally unless E2E_BASE_URL is set. Run `npm run test:e2e:install` once first to fetch the Chromium browser. |
| frontend lint | `npm run lint` | Runs ESLint over the frontend app; this is the gate the platform runs during development. |
<!-- sdlc:auto:end testing -->

<!-- sdlc:auto:start troubleshooting -->
| Problem | Solution |
|---|---|
| Backend fails to start with an error about alembic.ini being missing. | Ensure alembic.ini and the alembic/ directory sit beside backend/app (as shipped); app/main.py refuses to start without them since the schema is only built via Alembic migrations. |
| Frontend calls to the API are blocked by CORS in the browser. | Set ALLOWED_ORIGINS (comma-separated) in the backend's environment to include the frontend's origin; otherwise only http://localhost:5173 and http://127.0.0.1:5173 are allowed by default. |
| Password reset emails never arrive in development. | This is expected: leaving SENDGRID_API_KEY unset still issues a working reset token (visible via the API/DB) but skips actually sending the email, per README.md. |
| Uploaded photos/avatars don't appear to go to S3. | This is expected when S3_BUCKET is unset: uploads are kept on local disk under PHOTO_STORAGE_DIR (a temp folder by default) instead of Amazon S3. |
| `pytest` fails to import `app` when run from a different directory. | Run pytest from backend/ (pytest.ini sets pythonpath = . and testpaths = tests relative to that directory). |
| `npm run test:e2e` fails immediately or times out waiting for the backend. | Playwright's webServer expects a backend virtualenv at backend/.venv with dependencies installed; create/populate it (e.g. `python -m venv backend/.venv && backend/.venv/bin/pip install -r backend/requirements.txt`) before running the e2e suite, or set E2E_BASE_URL to point at an already-running deployment. |
<!-- sdlc:auto:end troubleshooting -->
