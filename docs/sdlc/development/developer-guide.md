# Developer Guide

> Maintained by QuorQ AI SDLC. Text between `sdlc:auto` markers is regenerated; anything outside them is yours and is kept.

<!-- sdlc:auto:start status -->
_Up to date._
<!-- sdlc:auto:end status -->

<!-- sdlc:auto:start source -->
Generated from commit `fe60599` · model `claude-sonnet-5`
<!-- sdlc:auto:end source -->

<!-- sdlc:auto:start overview -->
midea-343 is a generated Instagram-style photo-sharing app, built as two separate applications in one repo. The backend (backend/) is a FastAPI 0.115 service with SQLAlchemy models, Alembic migrations, a service layer, and routers for auth, photos, profiles, follows, likes, comments, notifications and admin moderation; it runs on SQLite by default and PostgreSQL in deployment, auto-applying Alembic migrations and seeding initial users on startup. The frontend (frontend/) is a Vite + React 19 SPA with one module per approved, reviewed screen, a Tailwind-based design system (src/lib/ui.tsx, brand.ts), and an OpenAPI-generated API client (src/api/client.ts, schema.ts) regenerated from the backend's OpenAPI document via `npm run gen:api`. Per the project READMEs, the frontend screens still render from seeded sample data; wiring them to the live backend endpoints is ongoing work, not something already done.
<!-- sdlc:auto:end overview -->

<!-- sdlc:auto:start prerequisites -->
- Python 3.12 (matches backend/Dockerfile base image)
- Node.js and npm (frontend is a Vite/React 19 app)
- pip (Python package installation)
- Docker and Docker Compose (optional, for the PostgreSQL + Redis services in docker-compose.yml, and for building backend/Dockerfile)
- PostgreSQL (used for running backend pytest per TESTING.md, and in deployment; SQLite is the local default otherwise)
<!-- sdlc:auto:end prerequisites -->

<!-- sdlc:auto:start setup -->
1. Clone the repository.
2. Copy the backend env file: `cp .env.example .env` and fill in the values it defines (see README for RESET_TOKEN_LIFETIME_MINUTES, SENDGRID_API_KEY, SENDGRID_FROM_EMAIL, PASSWORD_RESET_URL_BASE, S3_BUCKET, PHOTOS_S3_ENDPOINT_URL, PHOTO_PROCESSING_DELAY_SECONDS, PHOTO_STORAGE_DIR; leave SENDGRID_API_KEY and S3_BUCKET unset for local development).
3. cd backend
4. pip install -r requirements.txt
5. uvicorn app.main:app --reload   # applies Alembic migrations and seeds initial data on startup, defaults to a local SQLite file (app.db)
6. In a separate shell: cd frontend
7. npm install
8. npm run dev   # Vite dev server, defaults to calling the backend at http://localhost:8000
<!-- sdlc:auto:end setup -->

<!-- sdlc:auto:start run -->
| Name | Command | Description |
|---|---|---|
| backend dev server | `cd backend && uvicorn app.main:app --reload` | Runs the FastAPI app locally; applies Alembic migrations and seeds data on startup (app/main.py). |
| frontend dev server | `cd frontend && npm run dev` | Starts the Vite dev server for the React SPA. |
| frontend build | `cd frontend && npm run build` | Bundles the production frontend (does not typecheck, per frontend/README.md). |
| frontend preview | `cd frontend && npm run preview` | Serves the built frontend bundle locally. |
| regenerate API client | `cd frontend && npm run gen:api` | Exports the backend's OpenAPI document and regenerates src/api/schema.ts from it. |
| local infra | `docker compose up` | Starts a PostgreSQL 16 database and a Redis queue, as declared in docker-compose.yml. |
| backend container build | `docker build -t midea-343-backend ./backend` | Builds the backend image per backend/Dockerfile (runs as non-root, exposes port 8000, has a /health healthcheck). |
<!-- sdlc:auto:end run -->

<!-- sdlc:auto:start structure -->
| Path | Purpose |
|---|---|
| `.devcontainer` | Dev container configuration for a consistent local/Codespaces development environment. |
| `.github/workflows` | CI/CD: deploy.yml builds the backend image, pushes it to ECR, builds the frontend, and deploys it to AWS Amplify. |
| `.quorq` | Metadata for the Quorq AI SDLC platform (handoff and project-start records); not application code. |
| `backend` | FastAPI backend service: app code, Alembic migrations, tests, scripts, Dockerfile. |
| `backend/app` | Application package: main.py entrypoint, models.py, schemas.py, services.py, auth.py, database.py, errors.py, and routers/ (one router per feature area). |
| `backend/alembic` | Alembic migration environment (env.py) and the versioned migration scripts in alembic/versions/. |
| `backend/tests` | Pytest suite, split into tests/unit and tests/integration. |
| `backend/scripts` | Developer scripts: export_openapi.py (writes the OpenAPI document for the frontend) and smoke.py. |
| `frontend` | Vite + React 19 single-page app for the approved product screens. |
| `frontend/src` | SPA source: screens/, blocks/, lib/ (UI kit, brand tokens, API helpers), api/ (generated OpenAPI client), App.tsx, main.tsx. |
| `frontend/e2e` | Playwright end-to-end specs, run against either a locally booted app or a deployed URL (E2E_BASE_URL). |
<!-- sdlc:auto:end structure -->

<!-- sdlc:auto:start conventions -->
- Every backend request/response model inherits ApiModel (app/api_model.py), so the JSON wire format is camelCase while Python code stays snake_case.
- One FastAPI router per feature/component (routers/auth.py, photos.py, users.py, comments.py, feed.py, profile.py, notifications.py, admin.py, password_reset.py), each mounted in app/main.py.
- Business logic lives in app/services.py, not in the routers; routers validate input, call a service function, and shape the response.
- Domain errors are raised as ApiException with a fixed {code, message} body (app/errors.py) rather than ad hoc HTTPException, with a single exception handler in main.py.
- Database schema changes go through Alembic migrations in backend/alembic/versions/, never SQLAlchemy's create_all; the app runs `alembic upgrade head` on startup.
- One SQLAlchemy model class per entity in app/models.py, with docstrings tying columns back to acceptance criteria/user stories (AC-xxx, US-xxx) from the product spec.
- Backend tests are split into tests/unit (service-level) and tests/integration (API-level), named so a test for a given test case includes its id (e.g. a test for TC-102 has `tc102` in its name).
- Frontend screens live one-per-file under src/screens/, routed from a single table in src/App.tsx; shared design-system components come from src/lib/ui.tsx and src/lib/icons.tsx, and brand tokens from src/lib/brand.ts and src/index.css.
- The frontend API client (src/api/client.ts, src/api/schema.ts) is generated from the backend's OpenAPI spec via `npm run gen:api`, not hand-written.
- Both frontend and backend test runners write JUnit XML to a fixed reports/junit/ path for the platform's test dashboard; coverage is collected as json-summary for the same purpose.
<!-- sdlc:auto:end conventions -->

<!-- sdlc:auto:start testing -->
| Name | Command | Description |
|---|---|---|
| backend unit+integration tests | `cd backend && pytest` | Runs the pytest suite (tests/unit, tests/integration); requires a PostgreSQL database per TESTING.md. Writes JUnit XML to reports/junit/pytest.xml. |
| backend lint | `cd backend && ruff check .` | Lints the backend Python code. |
| backend format check | `cd backend && ruff format .` | Formats/checks formatting of the backend Python code. |
| frontend unit tests | `cd frontend && npm test` | Runs Vitest component tests under src/, with coverage and a JUnit report at reports/junit/vitest.xml. |
| frontend typecheck | `cd frontend && npm run typecheck` | Runs `tsc --noEmit` (not run as part of the build). |
| frontend lint | `cd frontend && npm run lint` | Runs ESLint over the frontend app; this is the gate the platform checks during development. |
| frontend format check | `cd frontend && npm run format:check` | Checks Prettier formatting without writing changes. |
| frontend e2e tests | `cd frontend && npm run test:e2e:install && npm run test:e2e` | Installs the Chromium browser then runs Playwright specs from e2e/; without E2E_BASE_URL it boots the backend (SQLite) and a built frontend preview itself. |
<!-- sdlc:auto:end testing -->

<!-- sdlc:auto:start troubleshooting -->
| Problem | Solution |
|---|---|
| Backend fails to start with an error about alembic.ini being missing. | Ensure alembic.ini and the alembic/ directory are present beside backend/app (the Dockerfile copies both); app/main.py requires them to run migrations on startup. |
| Frontend requests to the API fail in the browser with a CORS error. | Set ALLOWED_ORIGINS (comma-separated origins) for the backend; it defaults to http://localhost:5173 and http://127.0.0.1:5173 for local Vite dev, per app/main.py. |
| `pytest` fails or behaves unexpectedly against the default database. | The backend defaults to SQLite (sqlite:///./app.db) via DATABASE_URL in app/database.py, but the test suite expects PostgreSQL (see TESTING.md); point DATABASE_URL at a Postgres instance, e.g. the one started by `docker compose up`. |
| Photo or avatar upload is rejected with an invalid-file error. | Only JPG or PNG files up to 5 MB are accepted (AC-020, app/routers/photos.py and profile.py); check the file's content type and size before retrying. |
| Password reset emails never arrive in development. | This is expected when SENDGRID_API_KEY is unset: per README, the reset token is still issued and usable, the app just skips sending the email. |
| Frontend `npm run build` succeeds but `tsc` reports type errors. | The build step does not typecheck; run `npm run typecheck` separately and fix reported issues before relying on the build as a correctness check (frontend/README.md). |
<!-- sdlc:auto:end troubleshooting -->
