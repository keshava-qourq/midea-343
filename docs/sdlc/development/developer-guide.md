# Developer Guide

> Maintained by QuorQ AI SDLC. Text between `sdlc:auto` markers is regenerated; anything outside them is yours and is kept.

<!-- sdlc:auto:start status -->
_Up to date._
<!-- sdlc:auto:end status -->

<!-- sdlc:auto:start source -->
Generated from commit `c6ed956` · model `claude-sonnet-5`
<!-- sdlc:auto:end source -->

<!-- sdlc:auto:start overview -->
midea-343 is a generated Instagram-style photo-sharing app built as two separate pieces in one repo: a React 19 + Vite single-page frontend (src/screens one module per approved screen, built against a shared ui/icon/brand vocabulary) and a FastAPI 0.115 backend with SQLAlchemy models, Alembic migrations and one router per feature area (auth, password reset, profile, photos, feed, admin, users). The backend persists to SQLite by default for easy local startup and to PostgreSQL 16 in deployment/tests; photo and avatar uploads are stored on local disk unless S3 settings are configured, and a background job strips EXIF data and builds thumbnails. The frontend still renders from seeded sample data on most screens and is not yet wired to the real API client (src/api/client.ts, generated via openapi-typescript) for every route, even though many backend endpoints are already implemented.
<!-- sdlc:auto:end overview -->

<!-- sdlc:auto:start prerequisites -->
- Node.js (for Vite 6 / React 19 / TypeScript 5.6 tooling)
- Python 3.12
- pip and a virtual environment tool (e.g. venv)
- Docker and Docker Compose (for the optional db/redis-queue services in docker-compose.yml)
- PostgreSQL 16 (only required for backend tests and deployment; local dev falls back to SQLite)
<!-- sdlc:auto:end prerequisites -->

<!-- sdlc:auto:start setup -->
1. Clone the repository and `cd` into it
2. Copy the environment template: `cp .env.example .env` and fill in values as needed
3. Backend: `cd backend && python -m venv .venv && source .venv/bin/activate`
4. Backend: `pip install -r requirements.txt`
5. Backend: start the API (runs Alembic migrations and seeding on startup): `uvicorn app.main:app --reload`
6. Frontend: in a new terminal, `cd frontend && npm install`
7. Frontend: `npm run dev` to start the Vite dev server (defaults to calling `http://localhost:8000` unless `VITE_API_BASE_URL` is set)
8. Optional: `docker-compose up` from the repo root to run a local PostgreSQL and Redis instance if you want to point `DATABASE_URL` at Postgres instead of the SQLite default
<!-- sdlc:auto:end setup -->

<!-- sdlc:auto:start run -->
| Name | Command | Description |
|---|---|---|
| backend dev server | `uvicorn app.main:app --reload` | Runs the FastAPI app from backend/, applying Alembic migrations and seeding initial users on startup |
| frontend dev server | `npm run dev` | Starts the Vite dev server for the React SPA |
| frontend build | `npm run build` | Bundles the frontend with Vite; does not typecheck |
| frontend preview | `npm run preview` | Serves the built frontend bundle locally |
| generate API client | `npm run gen:api` | Exports the backend's OpenAPI schema and regenerates frontend/src/api/schema.ts via openapi-typescript (requires a backend virtualenv at backend/.venv) |
| docker services | `docker-compose up` | Starts local PostgreSQL 16 and Redis 7 containers defined in docker-compose.yml |
<!-- sdlc:auto:end run -->

<!-- sdlc:auto:start structure -->
| Path | Purpose |
|---|---|
| `backend/app` | FastAPI application: entrypoint (main.py), SQLAlchemy models, Pydantic schemas, auth/session logic, error types, services, and routers/ (one file per feature area) |
| `backend/alembic` | Database migration scripts and environment, run automatically on app startup |
| `backend/tests` | Pytest unit and integration tests, organized into tests/unit and tests/integration |
| `backend/scripts` | Utility scripts, including export_openapi.py (used by gen:api) and a smoke test |
| `frontend/src/screens` | One module per approved UI screen (Auth, Home, Profile, Explore, PhotoDetail, AdminModeration) |
| `frontend/src/blocks` | Reusable composed UI building blocks (forms, lists, tables, page layouts) screens are built from |
| `frontend/src/lib` | Shared utilities: API base URL/session token handling (api.ts), UI primitives (ui.tsx), icons, brand tokens, navigation helpers |
| `frontend/src/api` | Generated OpenAPI client and schema (client.ts, schema.ts, openapi.json), regenerated via gen:api |
| `frontend/e2e` | Playwright end-to-end acceptance tests and support helpers |
| `.github/workflows` | CI/CD: deploy.yml builds and pushes the backend image, builds the frontend, and deploys it to AWS Amplify |
| `.quorq` | Quorq platform metadata (handoff/project-start configuration), not application code |
<!-- sdlc:auto:end structure -->

<!-- sdlc:auto:start conventions -->
- Every backend request/response model inherits ApiModel (app/api_model.py) so JSON fields are camelCase at the API boundary while Python code stays snake_case
- One FastAPI router per architecture component (auth, password_reset, photos, profile, feed, admin, users), included in app/main.py
- Domain errors are raised as ApiException with a fixed {code, message} body (app/errors.py) and handled by a single exception handler rather than FastAPI's default detail wrapper
- Database schema changes go through Alembic migrations in backend/alembic/versions, never SQLAlchemy create_all; the app runs `alembic upgrade head` at startup
- Session tokens are opaque and stored hashed (sha256) in the sessions table, never in plaintext, mirroring how password_hash is stored
- Backend code is linted/formatted with ruff (ruff.toml); frontend with ESLint (eslint.config.js) and Prettier (.prettierrc)
- Frontend screens are generated from an approved design and live one-per-file under src/screens, composed from shared blocks in src/blocks and primitives in src/lib
- Component tests sit beside the component they cover (e.g. Auth.test.tsx next to Auth.tsx); Playwright e2e specs live separately under frontend/e2e
<!-- sdlc:auto:end conventions -->

<!-- sdlc:auto:start testing -->
| Name | Command | Description |
|---|---|---|
| backend unit/integration tests | `pytest` | Runs backend/tests (unit and integration); requires PostgreSQL per TESTING.md, writes a JUnit report to reports/junit/pytest.xml |
| backend lint | `ruff check .` | Lints the backend codebase |
| backend format check | `ruff format .` | Formats the backend codebase with ruff |
| frontend unit tests | `npm test` | Runs Vitest component tests under src/, with coverage and a JUnit report to reports/junit/vitest.xml |
| frontend typecheck | `npm run typecheck` | Runs tsc --noEmit (not run as part of the build) |
| frontend lint | `npm run lint` | Runs ESLint over the frontend app |
| frontend e2e tests | `npm run test:e2e` | Runs Playwright acceptance tests from frontend/e2e; builds/serves the app and boots the backend automatically unless E2E_BASE_URL is set |
<!-- sdlc:auto:end testing -->

<!-- sdlc:auto:start troubleshooting -->
| Problem | Solution |
|---|---|
| `pytest` fails to import `app` or can't find a database | Run pytest from backend/ (pytest.ini sets pythonpath=.) and ensure a PostgreSQL instance is reachable per TESTING.md; the app's SQLite default is for dev only, not for the test suite |
| Frontend calls fail with a CORS error in the browser | Set ALLOWED_ORIGINS on the backend to include the frontend's origin, or run the frontend on the default Vite dev ports (http://localhost:5173 / 127.0.0.1:5173) which are allowed out of the box |
| `npm run build` succeeds but `tsc` reports type errors | The build step does not typecheck; run `npm run typecheck` separately to catch and fix type errors before relying on them |
| `npm run gen:api` fails or can't find a Python interpreter | Create and populate a virtualenv at backend/.venv (or set the PYTHON env var to point at one) so the script can export the OpenAPI schema before openapi-typescript regenerates the client |
| Password reset emails never arrive in development | This is expected: leaving SENDGRID_API_KEY unset still issues a working reset token, it just skips sending the email |
| Uploaded photos/avatars aren't appearing in S3 | Leaving PHOTOS_S3_BUCKET unset is expected in development/tests; uploads are kept on local disk under PHOTO_STORAGE_DIR instead |
<!-- sdlc:auto:end troubleshooting -->
