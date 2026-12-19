# Developer Guide

> Maintained by QuorQ AI SDLC. Text between `sdlc:auto` markers is regenerated; anything outside them is yours and is kept.

<!-- sdlc:auto:start status -->
_Up to date._
<!-- sdlc:auto:end status -->

<!-- sdlc:auto:start source -->
Generated from commit `b771e1e` · model `claude-sonnet-5`
<!-- sdlc:auto:end source -->

<!-- sdlc:auto:start overview -->
midea-343 is a generated Instagram-style photo-sharing app, built as two separate applications in one repo. The backend (`backend/`) is a FastAPI 0.115 service with SQLAlchemy models, Alembic migrations, and routers implementing signup/login/logout, password reset, profile/avatar, photo upload with background thumbnail/EXIF processing, follow, feed, explore, likes, comments, notifications, search, and admin ban — all backed by PostgreSQL in deployment (SQLite by default locally). The frontend (`frontend/`) is a React 19 + Vite SPA with an approved, reviewed screen set that currently runs against seeded sample data rather than the live backend; an OpenAPI-generated client (`src/api/`) exists for wiring screens to the real API. The database schema is managed entirely through Alembic migrations, applied automatically when the backend process starts.
<!-- sdlc:auto:end overview -->

<!-- sdlc:auto:start prerequisites -->
- Node.js (for Vite 6 / React 19 frontend tooling)
- Python 3.12
- pip
- PostgreSQL 16 (required to run the backend's pytest suite; SQLite is used by default for plain local running)
- Docker (for backend/Dockerfile and docker-compose.yml, which also provides Redis)
<!-- sdlc:auto:end prerequisites -->

<!-- sdlc:auto:start setup -->
1. Copy .env.example to .env and fill in the values it lists (e.g. RESET_TOKEN_LIFETIME_MINUTES, SENDGRID_API_KEY/SENDGRID_FROM_EMAIL, PASSWORD_RESET_URL_BASE, S3_BUCKET/PHOTOS_S3_ENDPOINT_URL, PHOTO_STORAGE_DIR, PHOTO_PROCESSING_DELAY_SECONDS); leave SENDGRID_API_KEY and S3_BUCKET unset for local development
2. cd backend && pip install -r requirements.txt
3. cd backend && uvicorn app.main:app --reload  (applies Alembic migrations and seeds initial users on startup)
4. cd frontend && npm install
5. cd frontend && npm run dev
<!-- sdlc:auto:end setup -->

<!-- sdlc:auto:start run -->
| Name | Command | Description |
|---|---|---|
| backend dev server | `cd backend && uvicorn app.main:app --reload` | Runs the FastAPI app; on startup it runs Alembic migrations to head and seeds users from env config |
| frontend dev server | `cd frontend && npm run dev` | Starts the Vite dev server for the React SPA |
| frontend build | `cd frontend && npm run build` | Bundles the app with Vite (does not typecheck) |
| frontend preview | `cd frontend && npm run preview` | Serves the production build locally |
| generate API client | `cd frontend && npm run gen:api` | Exports the backend's OpenAPI schema and regenerates src/api/schema.ts via openapi-typescript |
| docker services | `docker compose up` | Starts PostgreSQL 16 and Redis containers defined in docker-compose.yml |
<!-- sdlc:auto:end run -->

<!-- sdlc:auto:start structure -->
| Path | Purpose |
|---|---|
| `backend/app` | FastAPI application: main.py entrypoint, models.py (SQLAlchemy), schemas.py (Pydantic/ApiModel), auth.py, errors.py, services.py (business logic), seed.py, and routers/ (one router per domain area) |
| `backend/alembic` | Alembic migration environment and versioned migration scripts (0001-0010) that define the database schema |
| `backend/tests` | pytest suite: unit/ (service-level tests) and integration/ (route-level tests per user story, e.g. test_us001_signup.py) |
| `backend/scripts` | Utility scripts: export_openapi.py (generates openapi.json for the frontend) and smoke.py |
| `frontend/src` | React SPA source: screens/ (one module per approved screen), blocks/ (reusable UI building blocks), lib/ (api.ts, ui.tsx, icons.tsx, brand.ts), api/ (generated OpenAPI client and schema), App.tsx (routes/nav shell), main.tsx (entry) |
| `frontend/e2e` | Playwright acceptance test specs and support helpers |
| `.github/workflows` | CI/CD: deploy.yml builds and pushes the backend image to ECR and deploys the frontend build to AWS Amplify via OIDC |
| `.quorq` | Quorq platform metadata for this generated project (handoff/project-start records) |
<!-- sdlc:auto:end structure -->

<!-- sdlc:auto:start conventions -->
- One FastAPI router per architecture component under backend/app/routers/, included in app/main.py
- All request/response bodies are Pydantic ApiModel subclasses (backend/app/api_model.py) so JSON fields are camelCase over snake_case Python attributes
- Business logic lives in backend/app/services.py, not in route handlers; routers validate, delegate to services, and shape responses
- Domain errors are raised as ApiException with a fixed {code, message} body (backend/app/errors.py), handled by a single exception handler in main.py
- Database schema changes only via Alembic migrations in backend/alembic/versions/, never via create_all
- Backend tests are organized as unit/ (service functions) and integration/ (HTTP routes), with integration test filenames tied to user stories (test_usNNN_*.py) and test names containing the test case id (e.g. tc102)
- Frontend screens live one-per-file under src/screens/, matched by a same-named *.test.tsx component test
- Media/image fields from the API are returned as relative paths and resolved on the frontend via the mediaUrl() helper in src/lib/api.ts
- Frontend and backend both target the approved stack: React 19 SPA + FastAPI 0.115 + PostgreSQL 16, deployed to AWS
<!-- sdlc:auto:end conventions -->

<!-- sdlc:auto:start testing -->
| Name | Command | Description |
|---|---|---|
| backend tests | `cd backend && pytest` | Runs unit and integration tests (requires a PostgreSQL database; see TESTING.md); writes a JUnit report to reports/junit/pytest.xml |
| backend lint | `cd backend && ruff check .` | Lints the backend code per backend/ruff.toml |
| backend format check | `cd backend && ruff format .` | Formats the backend code with ruff |
| frontend unit tests | `cd frontend && npm test` | Runs Vitest component tests under src/, with coverage and a JUnit report at reports/junit/vitest.xml |
| frontend lint | `cd frontend && npm run lint` | Runs ESLint over the whole frontend app |
| frontend typecheck | `cd frontend && npm run typecheck` | Runs tsc --noEmit (not run as part of the build) |
| frontend e2e | `cd frontend && npm run test:e2e` | Runs Playwright acceptance specs in e2e/; boots the backend (SQLite) and a production frontend build automatically unless E2E_BASE_URL is set |
| install e2e browser | `cd frontend && npm run test:e2e:install` | Installs the Chromium browser Playwright needs |
<!-- sdlc:auto:end testing -->

<!-- sdlc:auto:start troubleshooting -->
| Problem | Solution |
|---|---|
| `pytest` run from backend/ fails with ModuleNotFoundError for `app` | Run it from the backend/ directory as-is; pytest.ini sets pythonpath = . so `app` is importable only when invoked from there |
| Backend fails to start with 'alembic.ini is missing beside app/' | Ensure alembic.ini and the alembic/ directory are present next to backend/app (the Dockerfile copies both into the image; don't remove them from a local checkout) |
| Backend test suite fails or behaves unexpectedly against SQLite | The pytest suite expects PostgreSQL per TESTING.md; point DATABASE_URL at a Postgres instance (e.g. the one started by `docker compose up`) before running pytest |
| Frontend calls to the backend are blocked by CORS | Set ALLOWED_ORIGINS (comma-separated) in the backend environment to include the frontend's origin; without it only http://localhost:5173 and http://127.0.0.1:5173 are allowed |
| `npm run build` succeeds but `tsc` reports type errors | This is expected per frontend/README.md — build does not typecheck; run `npm run typecheck` separately and fix issues before relying on strict typing |
| Password reset emails are never sent in development | This is expected when SENDGRID_API_KEY is unset — a valid reset token is still issued, the app just skips sending the email |
| Uploaded photos/avatars aren't appearing in S3 | This is expected when S3_BUCKET is unset — files are stored on local disk under PHOTO_STORAGE_DIR instead |
<!-- sdlc:auto:end troubleshooting -->
