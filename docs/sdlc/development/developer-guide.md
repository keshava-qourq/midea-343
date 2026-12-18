# Developer Guide

> Maintained by QuorQ AI SDLC. Text between `sdlc:auto` markers is regenerated; anything outside them is yours and is kept.

<!-- sdlc:auto:start status -->
_Up to date._
<!-- sdlc:auto:end status -->

<!-- sdlc:auto:start source -->
Generated from commit `c757bc1` · model `claude-sonnet-5`
<!-- sdlc:auto:end source -->

<!-- sdlc:auto:start overview -->
midea-343 is a generated Instagram-style photo-sharing app (sign up/log in, profiles, photo uploads, follow/unfollow, feed, likes and comments) built as two separate apps in one repo: a Vite + React 19 SPA (frontend/) whose approved screens currently run on seeded sample data, and a FastAPI 0.115 service (backend/) that currently only implements health check and auth (login/me) endpoints, with all other routes generated as typed stubs (StubResponse) awaiting implementation. The backend persists to PostgreSQL in production (SQLite by default locally) via SQLAlchemy models and Alembic migrations run automatically at startup, and a docker-compose.yml provisions Postgres and Redis for local infrastructure.
<!-- sdlc:auto:end overview -->

<!-- sdlc:auto:start prerequisites -->
- Node.js (for npm and Vite 6 / React 19 frontend)
- Python 3.12 (matches backend/Dockerfile base image)
- pip
- Docker and Docker Compose (for docker-compose.yml: Postgres and Redis)
- PostgreSQL 16 (required for backend pytest run, per TESTING.md; SQLite is used by default for plain local dev)
<!-- sdlc:auto:end prerequisites -->

<!-- sdlc:auto:start setup -->
1. git clone the repository and cd into it
2. Copy .env.example to .env and fill in the required values
3. Backend: cd backend && pip install -r requirements.txt
4. (Optional, for Postgres/Redis) from the repo root: docker compose up -d
5. Start the backend: uvicorn app.main:app --reload (run from backend/; this also runs Alembic migrations and seeding on startup via the app lifespan)
6. Frontend: cd frontend && npm install
7. Start the frontend: npm run dev
<!-- sdlc:auto:end setup -->

<!-- sdlc:auto:start run -->
| Name | Command | Description |
|---|---|---|
| backend dev | `uvicorn app.main:app --reload` | Runs the FastAPI service locally with autoreload; applies Alembic migrations and seeds data on startup (run from backend/). |
| frontend dev | `npm run dev` | Starts the Vite dev server for the React SPA (run from frontend/). |
| frontend build | `npm run build` | Bundles the frontend with Vite (does not typecheck). |
| frontend preview | `npm run preview` | Serves the production build locally. |
| docker infra | `docker compose up -d` | Starts the PostgreSQL 16 and Redis containers defined in docker-compose.yml. |
| gen:api | `npm run gen:api` | Exports the backend's OpenAPI document and regenerates the typed frontend API client/schema (requires a backend virtualenv at backend/.venv). |
<!-- sdlc:auto:end run -->

<!-- sdlc:auto:start structure -->
| Path | Purpose |
|---|---|
| `.devcontainer` | VS Code devcontainer configuration for a consistent development environment. |
| `.quorq` | Quorq platform metadata (e.g. handoff.json) used by the AI SDLC platform, not application code. |
| `backend` | FastAPI service: app source, Alembic migrations, Dockerfile, and tests. |
| `backend/app` | Application code: main entrypoint, database setup, models, Pydantic schemas, auth, services, routers and seeding. |
| `backend/alembic` | Alembic migration environment and versioned migration scripts for the database schema. |
| `backend/scripts` | Utility scripts: exporting the OpenAPI spec and a smoke-test script. |
| `backend/tests` | Pytest suite, split into unit/ and integration/ tests. |
| `frontend` | Vite + React 19 single-page app implementing the approved UI screens. |
| `frontend/src` | Application source: UI blocks/components, lib helpers (api, icons, navigate, ui), generated API client/schema, and entrypoint. |
| `frontend/e2e` | Playwright end-to-end acceptance tests and supporting fixtures. |
<!-- sdlc:auto:end structure -->

<!-- sdlc:auto:start conventions -->
- Backend request/response models inherit from ApiModel (app/api_model.py), which serializes to camelCase JSON.
- Backend routers are organized one per architecture component that owns endpoints (app/routers/).
- Unimplemented backend endpoints return a typed StubResponse rather than raising, keeping the service startable and OpenAPI complete.
- Database schema changes flow only through Alembic migrations (backend/alembic/versions/), never via create_all.
- Backend uses a request-scoped SQLAlchemy session via the get_db dependency.
- Frontend calls the API only through the generated client (frontend/src/api/client.ts, schema.ts from npm run gen:api), never via raw fetch.
- Frontend session token is stored in localStorage and sent as a bearer token on API calls.
- Frontend component tests are colocated beside the components they test; Playwright e2e specs live separately under e2e/.
- Frontend styling uses Tailwind CSS v4 via the Vite plugin.
- Backend linting/formatting via ruff; frontend via ESLint and Prettier.
<!-- sdlc:auto:end conventions -->

<!-- sdlc:auto:start testing -->
| Name | Command | Description |
|---|---|---|
| backend tests | `pytest` | Runs the backend pytest suite (tests/unit, tests/integration); requires PostgreSQL per TESTING.md. Writes a JUnit report to reports/junit/pytest.xml. |
| backend lint | `ruff check .` | Lints the backend Python code. |
| backend format check | `ruff format .` | Formats/checks formatting of backend Python code. |
| frontend unit tests | `npm run test` | Runs Vitest component tests under src/, with coverage and a JUnit report at reports/junit/vitest.xml. |
| frontend e2e tests | `npm run test:e2e` | Runs Playwright acceptance tests from e2e/, booting the backend and a production frontend preview locally unless E2E_BASE_URL is set. Run npm run test:e2e:install once first to fetch the Chromium browser. |
| frontend lint | `npm run lint` | Runs ESLint over the frontend app (gate used by the platform). |
| frontend typecheck | `npm run typecheck` | Runs tsc --noEmit; not run as part of npm run build. |
<!-- sdlc:auto:end testing -->

<!-- sdlc:auto:start troubleshooting -->
| Problem | Solution |
|---|---|
| Backend pytest fails or behaves unexpectedly against the default SQLite database. | Point DATABASE_URL at a running PostgreSQL instance before running pytest, as described in TESTING.md (e.g. start it via docker compose up -d db). |
| Backend fails to start with a RuntimeError about alembic.ini being missing. | Ensure alembic.ini and the alembic/ directory sit beside app/ (as the Dockerfile copies both into the image); do not delete them. |
| Frontend requests to the API are blocked by the browser (CORS). | Set the backend's ALLOWED_ORIGINS environment variable to include the frontend's origin (defaults to http://localhost:5173/127.0.0.1:5173 in development). |
| npm run test:e2e fails to launch a browser or cannot find the backend. | Run npm run test:e2e:install once to install Chromium, and ensure a backend virtualenv exists at backend/.venv so Playwright's webServer command can start it. |
| npm run build succeeds but the app doesn't satisfy strict typing. | Run npm run typecheck (tsc --noEmit) separately, since the build step does not typecheck. |
<!-- sdlc:auto:end troubleshooting -->
