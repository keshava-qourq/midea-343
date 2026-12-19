# Developer Guide

> Maintained by QuorQ AI SDLC. Text between `sdlc:auto` markers is regenerated; anything outside them is yours and is kept.

<!-- sdlc:auto:start status -->
_Up to date._
<!-- sdlc:auto:end status -->

<!-- sdlc:auto:start source -->
Generated from commit `aa3a250` · model `claude-sonnet-5`
<!-- sdlc:auto:end source -->

<!-- sdlc:auto:start overview -->
midea-343 is a generated Instagram-style photo-sharing app, built as two separate applications in one repository: a React 19 + Vite single-page frontend (approved screens for auth, home feed, photo detail, profile, explore/search and admin moderation) and a FastAPI 0.115 backend exposing auth, photos, profiles, follows, feed, explore, comments, likes, notifications, reports and admin-moderation routers backed by SQLAlchemy models and Alembic migrations. The backend defaults to a local SQLite database for easy local startup, while PostgreSQL 16 is the approved/target database for a real deployment and for the test suite. The frontend currently renders against seeded sample data; the generated OpenAPI-derived client (`src/api/client.ts`, `src/api/schema.ts`) exists to call the backend but screens are not yet wired to it everywhere.
<!-- sdlc:auto:end overview -->

<!-- sdlc:auto:start prerequisites -->
- Node.js (for the Vite 6 / React 19 frontend toolchain)
- npm
- Python 3.12 (matches backend/Dockerfile)
- pip
- PostgreSQL 16 (required for running the backend test suite; see TESTING.md)
- Docker and Docker Compose (optional, for the provided db/redis-queue services)
<!-- sdlc:auto:end prerequisites -->

<!-- sdlc:auto:start setup -->
1. Clone the repository
2. Copy .env.example to .env and fill in the values it defines
3. cd backend && pip install -r requirements.txt
4. cd frontend && npm install
5. (optional) docker compose up -d to start the Postgres and Redis containers defined in docker-compose.yml
<!-- sdlc:auto:end setup -->

<!-- sdlc:auto:start run -->
| Name | Command | Description |
|---|---|---|
| backend dev | `cd backend && uvicorn app.main:app --reload` | Runs the FastAPI backend locally; on startup it runs Alembic migrations and seeds initial users (app/seed.py). Defaults to a local SQLite file (app.db) unless DATABASE_URL is set. |
| frontend dev | `cd frontend && npm run dev` | Starts the Vite dev server for the React SPA. |
| frontend build | `cd frontend && npm run build` | Bundles the frontend for production with Vite (does not typecheck). |
| frontend preview | `cd frontend && npm run preview` | Serves the production build locally. |
| gen:api | `cd frontend && npm run gen:api` | Exports the backend's OpenAPI schema and regenerates the typed frontend API client (src/api/schema.ts). |
| docker compose | `docker compose up -d` | Starts the Postgres 16 and Redis 7 services declared in docker-compose.yml. |
<!-- sdlc:auto:end run -->

<!-- sdlc:auto:start structure -->
| Path | Purpose |
|---|---|
| `.devcontainer` | VS Code devcontainer configuration for a consistent development environment. |
| `.github` | GitHub Actions workflows. |
| `.github/workflows` | CI/CD workflow definitions, including deploy.yml which builds the backend image, pushes it to ECR, and deploys the frontend build to AWS Amplify. |
| `.quorq` | Platform metadata for the Quorq AI SDLC tooling (handoff and project-start records). |
| `backend` | FastAPI service: routers, models, schemas, services, migrations and tests. |
| `backend/app` | Application code: main.py entrypoint, database.py session setup, models.py (SQLAlchemy ORM), schemas.py (Pydantic request/response models), auth.py, services.py (business logic), errors.py, and the routers/ package. |
| `backend/app/routers` | One FastAPI router per feature area: auth, admin, comments, explore, feed, notifications, password_reset, photos, profile, reports, users. |
| `backend/alembic` | Alembic migration environment and versioned migration scripts that define the database schema. |
| `backend/scripts` | Utility scripts, including export_openapi.py (used by npm run gen:api) and smoke.py. |
| `backend/tests` | Pytest suite split into unit/ (service-level tests) and integration/ (API tests, one file per user story). |
| `frontend` | React + Vite single-page application: approved UI screens, API client, and tests. |
| `frontend/src` | Application source: screens/ (one module per approved screen), blocks/ (reusable UI building blocks), lib/ (API/base config, UI helpers, brand tokens), api/ (generated OpenAPI client and schema), App.tsx (routes/navigation), main.tsx (entrypoint). |
| `frontend/e2e` | Playwright end-to-end acceptance tests and supporting fixtures. |
<!-- sdlc:auto:end structure -->

<!-- sdlc:auto:start conventions -->
- Backend request/response models are Pydantic ApiModel subclasses that serialize to camelCase JSON (app/api_model.py), while Python code uses snake_case.
- One FastAPI router per feature/component (app/routers/*.py), included in app/main.py; business logic lives in app/services.py rather than in route handlers.
- Errors are raised as ApiException with a typed {code, message} body (app/errors.py), handled centrally and returned without a 'detail' wrapper.
- Database schema changes go through Alembic migrations (backend/alembic/versions), never through SQLAlchemy create_all; the app runs migrations on startup.
- Backend tests are split into tests/unit (service-level) and tests/integration (API/user-story level), with integration test filenames referencing the user story (e.g. test_us006_photos.py) and test case IDs embedded in test names (e.g. tc102) per TESTING.md.
- Frontend screens live one-per-file under src/screens/, each with a colocated *.test.tsx component test.
- Frontend styling uses Tailwind CSS plus a brand token layer (src/lib/brand.ts, src/index.css); shared UI primitives/icons live in src/lib/ui.tsx and src/lib/icons.tsx.
- The frontend API client/schema (src/api/client.ts, src/api/schema.ts) is generated from the backend's OpenAPI document via `npm run gen:api` and excluded from lint coverage expectations.
- JUnit XML test reports are written to fixed reports/junit/ paths for both backend (pytest) and frontend (vitest/playwright) so the platform can read results.
<!-- sdlc:auto:end conventions -->

<!-- sdlc:auto:start testing -->
| Name | Command | Description |
|---|---|---|
| backend tests | `cd backend && pytest` | Runs the pytest suite (unit + integration); requires PostgreSQL per TESTING.md and writes a JUnit report to reports/junit/pytest.xml. |
| backend lint | `cd backend && ruff check .` | Lints the backend codebase with Ruff. |
| backend format check | `cd backend && ruff format .` | Formats/checks formatting of backend code with Ruff. |
| frontend unit tests | `cd frontend && npm run test` | Runs Vitest component tests under src/, with coverage and a JUnit report. |
| frontend lint | `cd frontend && npm run lint` | Runs ESLint over the frontend app; used as a CI/development gate. |
| frontend typecheck | `cd frontend && npm run typecheck` | Runs tsc --noEmit to typecheck the frontend (not run by npm run build). |
| frontend e2e | `cd frontend && npm run test:e2e` | Runs Playwright acceptance specs from e2e/; boots the backend (via a local Python venv) and a built/preview frontend unless E2E_BASE_URL is set. |
| install e2e browser | `cd frontend && npm run test:e2e:install` | Installs the Chromium browser Playwright needs before running e2e tests. |
<!-- sdlc:auto:end testing -->

<!-- sdlc:auto:start troubleshooting -->
| Problem | Solution |
|---|---|
| `pytest` fails to import app or can't connect to a database | Backend tests require PostgreSQL (see TESTING.md); ensure DATABASE_URL points at a running Postgres instance (e.g. via `docker compose up -d`) before running pytest. |
| Frontend calls to the backend are blocked by CORS | Set ALLOWED_ORIGINS (comma-separated) in the backend environment to include the frontend's origin; it defaults to the Vite dev server origins (http://localhost:5173, http://127.0.0.1:5173) only. |
| Backend fails to start with an error about alembic.ini being missing | Ensure alembic.ini and the alembic/ directory are present beside backend/app (they are copied by the Dockerfile and are required for prepare_database() to run migrations). |
| Password reset emails are not sent / photo uploads aren't going to S3 | This is expected in local/dev: leaving SENDGRID_API_KEY and S3_BUCKET unset is supported — reset tokens are still issued (without emailing), and photo/avatar uploads fall back to local disk under PHOTO_STORAGE_DIR. |
| `npm run build` succeeds but the app has type errors | npm run build does not typecheck; run `npm run typecheck` (tsc --noEmit) separately to catch type errors before they reach a deployment that does enforce them. |
<!-- sdlc:auto:end troubleshooting -->
