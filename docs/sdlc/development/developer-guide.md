# Developer Guide

> Maintained by QuorQ AI SDLC. Text between `sdlc:auto` markers is regenerated; anything outside them is yours and is kept.

<!-- sdlc:auto:start status -->
_Up to date._
<!-- sdlc:auto:end status -->

<!-- sdlc:auto:start source -->
Generated from commit `8e13199` · model `claude-sonnet-5`
<!-- sdlc:auto:end source -->

<!-- sdlc:auto:start overview -->
midea-343 is a generated Instagram-style photo-sharing app: a React 19 + Vite single-page frontend (currently running against seeded sample data) paired with a FastAPI 0.115 backend backed by SQLAlchemy/Alembic and PostgreSQL in production (SQLite by default locally). The backend implements auth (signup/login/logout, password reset), profile and avatar management, photo upload/retrieval/delete with background thumbnail/EXIF processing, public user profiles with follow counts, and an admin ban endpoint; the home feed and like/comment counts are present as route shapes but not yet wired to real follow/like data. Photos and avatars are stored in S3 when configured, falling back to local disk in development and tests.
<!-- sdlc:auto:end overview -->

<!-- sdlc:auto:start prerequisites -->
- Node.js (for npm/Vite/React 19 tooling)
- Python 3.12
- pip
- Docker and Docker Compose (for local PostgreSQL and Redis via docker-compose.yml)
- PostgreSQL 16 (required to run backend pytest suite, per TESTING.md)
<!-- sdlc:auto:end prerequisites -->

<!-- sdlc:auto:start setup -->
1. Copy .env.example to .env and fill in values (leave SENDGRID_API_KEY and S3_BUCKET unset for local dev; they have working fallbacks).
2. Optionally run `docker compose up -d` from the repo root to start PostgreSQL and Redis if you want to point DATABASE_URL at Postgres instead of the SQLite default.
3. cd backend && pip install -r requirements.txt
4. cd backend && uvicorn app.main:app --reload  # applies Alembic migrations and seeds users on startup
5. In a separate terminal: cd frontend && npm install
6. cd frontend && npm run dev
<!-- sdlc:auto:end setup -->

<!-- sdlc:auto:start run -->
| Name | Command | Description |
|---|---|---|
| backend dev | `cd backend && uvicorn app.main:app --reload` | Runs the FastAPI app locally; applies Alembic migrations and seeds initial users on startup. |
| frontend dev | `cd frontend && npm run dev` | Starts the Vite dev server for the React SPA. |
| frontend build | `cd frontend && npm run build` | Bundles the frontend for deployment (does not typecheck). |
| frontend preview | `cd frontend && npm run preview` | Serves the production build locally. |
| infra up | `docker compose up -d` | Starts local PostgreSQL and Redis containers defined in docker-compose.yml. |
| generate API client | `cd frontend && npm run gen:api` | Exports the backend's OpenAPI schema and regenerates the typed frontend API client/types. |
<!-- sdlc:auto:end run -->

<!-- sdlc:auto:start structure -->
| Path | Purpose |
|---|---|
| `backend/app` | FastAPI application: entrypoint (main.py), models, schemas, routers, auth, services, database setup. |
| `backend/app/routers` | One router module per API component (auth, admin, feed, password_reset, photos, profile, users). |
| `backend/alembic` | Alembic migration environment and versioned schema migrations applied automatically on startup. |
| `backend/tests` | Unit and integration pytest suites, split into tests/unit and tests/integration. |
| `backend/scripts` | Utility scripts, including OpenAPI export and a smoke-test script. |
| `frontend/src` | React application source: screens, reusable blocks, API client/schema, and shared lib utilities. |
| `frontend/src/screens` | One module per approved app screen (Auth, Home, Profile, Explore, PhotoDetail, AdminModeration). |
| `frontend/src/api` | Generated OpenAPI-based API client (client.ts) and schema types (schema.ts), produced by npm run gen:api. |
| `frontend/src/lib` | Shared helpers: API base URL/session token handling (api.ts), UI primitives, icons, brand tokens, navigation. |
| `frontend/e2e` | Playwright end-to-end acceptance tests. |
| `.github/workflows` | CI/CD: deploy.yml builds and pushes the backend image and deploys the frontend via AWS Amplify. |
| `.devcontainer` | VS Code dev container configuration. |
| `.quorq` | Platform metadata for the Quorq AI SDLC tooling (handoff/project-start records). |
<!-- sdlc:auto:end structure -->

<!-- sdlc:auto:start conventions -->
- All Pydantic request/response models extend ApiModel (app/api_model.py), serializing JSON in camelCase while Python code stays snake_case.
- One FastAPI router per architecture component, each declared with its own prefix/tags and included in app/main.py.
- Domain errors are raised as ApiException with a fixed {code, message} body (app/errors.py) rather than FastAPI's default {detail} shape.
- Database schema changes go through Alembic migrations in backend/alembic/versions; the app calls `alembic upgrade head` on startup instead of SQLAlchemy create_all.
- Backend tests are split into tests/unit (service-level logic) and tests/integration (full API via FastAPI TestClient), with test names referencing test case IDs (e.g. tc102) per TESTING.md.
- Frontend screens live one-per-file under src/screens/, built from a shared component/icon vocabulary in src/lib/ui.tsx and src/lib/icons.tsx and brand tokens in src/lib/brand.ts/index.css.
- Frontend only talks to the backend through the generated typed client in src/api/ (via npm run gen:api), never raw fetch calls.
- Media URLs returned by the API are relative paths; the frontend resolves them against API_BASE_URL via the mediaUrl() helper before use in <img> tags.
<!-- sdlc:auto:end conventions -->

<!-- sdlc:auto:start testing -->
| Name | Command | Description |
|---|---|---|
| backend unit+integration tests | `cd backend && pytest` | Runs the full pytest suite (tests/unit and tests/integration); requires PostgreSQL per TESTING.md. Writes a JUnit report to reports/junit/pytest.xml. |
| backend lint | `cd backend && ruff check .` | Lints the backend Python code. |
| backend format | `cd backend && ruff format .` | Formats the backend Python code. |
| frontend unit tests | `cd frontend && npm test` | Runs Vitest component tests under src/, with coverage and a JUnit report. |
| frontend e2e tests | `cd frontend && npm run test:e2e` | Runs Playwright acceptance tests from e2e/; boots the backend (SQLite) and a built/served frontend unless E2E_BASE_URL is set. |
| frontend e2e browser install | `cd frontend && npm run test:e2e:install` | Installs the Chromium browser Playwright needs. |
| frontend lint | `cd frontend && npm run lint` | Runs ESLint over the frontend app; this is the gate the platform runs during development. |
| frontend typecheck | `cd frontend && npm run typecheck` | Runs tsc --noEmit; not run automatically by npm run build. |
<!-- sdlc:auto:end testing -->

<!-- sdlc:auto:start troubleshooting -->
| Problem | Solution |
|---|---|
| Backend pytest run fails or behaves oddly on SQLite. | Per TESTING.md the test suite expects PostgreSQL; start it with `docker compose up -d` and point DATABASE_URL at it before running `pytest`. |
| Frontend requests are blocked by CORS when calling a non-default backend. | Set ALLOWED_ORIGINS in the backend's environment to a comma-separated list including the frontend's origin; otherwise only localhost:5173/127.0.0.1:5173 are allowed. |
| Password reset emails never arrive in development. | This is expected: with SENDGRID_API_KEY unset the app still issues a working reset token but skips sending the email; read the token directly where it's issued/logged instead. |
| Uploaded photos/avatars don't appear to go to S3. | With S3_BUCKET unset, uploads are stored on local disk under PHOTO_STORAGE_DIR (a temp folder by default) instead of S3 — this is the intended local/test behavior. |
| `npm run build` succeeds but the app has type errors. | `npm run build` does not typecheck; run `npm run typecheck` (tsc --noEmit) separately to catch type issues before relying on a build. |
| Backend fails to start with an error about alembic.ini being missing. | Ensure alembic.ini and the alembic/ directory are present beside backend/app (the Dockerfile copies both); the app runs `alembic upgrade head` on startup and requires them. |
<!-- sdlc:auto:end troubleshooting -->
