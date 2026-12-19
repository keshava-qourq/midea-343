# Developer Guide

> Maintained by QuorQ AI SDLC. Text between `sdlc:auto` markers is regenerated; anything outside them is yours and is kept.

<!-- sdlc:auto:start status -->
_Up to date._
<!-- sdlc:auto:end status -->

<!-- sdlc:auto:start source -->
Generated from commit `88e92a5` · model `claude-sonnet-5`
<!-- sdlc:auto:end source -->

<!-- sdlc:auto:start overview -->
midea-343 is a generated Instagram-style photo-sharing app, split into two independently runnable pieces in one repo. The frontend (frontend/) is a Vite + React 19 single-page app with an approved, reviewed design that currently runs against seeded sample data rather than live API calls. The backend (backend/) is a FastAPI 0.115 service backed by SQLAlchemy models and Alembic migrations (SQLite by default locally, PostgreSQL 16 in deployment/tests); most routes are typed stubs except auth (signup/login/logout), password reset, admin ban, the empty-state feed, and the health check, which are implemented. A Redis-backed queue (rq) and S3/boto3 and SendGrid integrations are present in dependencies for future architecture pieces. CI/CD (.github/workflows/deploy.yml) builds and pushes the backend Docker image and deploys the frontend to AWS Amplify.
<!-- sdlc:auto:end overview -->

<!-- sdlc:auto:start prerequisites -->
- Node.js (for the Vite/React 19 frontend and Playwright)
- Python 3.12 (matches backend/Dockerfile)
- PostgreSQL 16 (required for backend tests per TESTING.md; SQLite is used by default for local dev/run)
- Docker and Docker Compose (optional, to run db and redis-queue services via docker-compose.yml)
<!-- sdlc:auto:end prerequisites -->

<!-- sdlc:auto:start setup -->
1. Clone the repository.
2. Copy the environment template: cp .env.example .env, then fill in values (e.g. RESET_TOKEN_LIFETIME_MINUTES, SENDGRID_API_KEY, SENDGRID_FROM_EMAIL, PASSWORD_RESET_URL_BASE). Leave SENDGRID_API_KEY unset in development/tests: password reset still issues a token, it just skips sending the email.
3. Backend: cd backend && pip install -r requirements.txt
4. (Optional) Start supporting services: docker-compose up -d db redis-queue
5. Frontend: cd frontend && npm install
<!-- sdlc:auto:end setup -->

<!-- sdlc:auto:start run -->
| Name | Command | Description |
|---|---|---|
| backend dev server | `cd backend && uvicorn app.main:app --reload` | Runs the FastAPI app locally; on startup it runs Alembic migrations and seeds initial users, defaulting to a local SQLite database (app.db) unless DATABASE_URL is set. |
| frontend dev server | `cd frontend && npm run dev` | Starts the Vite dev server for the React SPA (screens run on seeded sample data). |
| frontend build | `cd frontend && npm run build` | Bundles the frontend with Vite (does not typecheck). |
| frontend preview | `cd frontend && npm run preview` | Serves the production build locally. |
| generate API client | `cd frontend && npm run gen:api` | Exports the backend's OpenAPI schema and regenerates the typed frontend API client (src/api/schema.ts) from it. |
<!-- sdlc:auto:end run -->

<!-- sdlc:auto:start structure -->
| Path | Purpose |
|---|---|
| `backend/` | FastAPI service: app code, Alembic migrations, tests, and scripts. |
| `backend/app` | Application package: entrypoint (main.py), models, schemas, auth, routers, services, seed data. |
| `backend/alembic` | Alembic migration environment and versioned schema migrations. |
| `backend/tests` | Unit and integration tests (pytest). |
| `backend/scripts` | Utility scripts, e.g. exporting the OpenAPI spec and a smoke test. |
| `frontend/` | Vite + React 19 single-page app implementing the approved UI design. |
| `frontend/src` | Application source: screens, reusable blocks, API client, and shared lib utilities. |
| `frontend/e2e` | Playwright end-to-end acceptance tests. |
| `.github/workflows` | CI/CD: builds the backend Docker image and deploys the frontend to AWS Amplify. |
| `.devcontainer/` | VS Code devcontainer configuration. |
| `.quorq/` | Platform metadata for the Quorq AI SDLC tooling (handoff/project-start records). |
<!-- sdlc:auto:end structure -->

<!-- sdlc:auto:start conventions -->
- Backend routers map one-to-one to approved architecture components; unimplemented endpoints return a typed StubResponse rather than erring, keeping the OpenAPI spec complete early.
- All Pydantic schemas extend ApiModel so JSON fields are camelCase on the wire while Python code stays snake_case.
- Database schema is managed exclusively through Alembic migrations (backend/alembic/versions), never via SQLAlchemy create_all; the app runs migrations on startup.
- Session tokens and password-reset tokens are stored only as hashes (token_hash), never in plaintext, matching how passwords are stored as password_hash.
- API errors use a consistent ApiException/ErrorResponse shape ({code, message}) instead of FastAPI's default {detail} wrapper.
- Frontend screens live one-per-file under src/screens, routed from a single table in App.tsx; shared UI primitives/icons live in src/lib/ui.tsx and src/lib/icons.tsx.
- Frontend API access goes only through the generated client in src/api/client.ts (from npm run gen:api), not ad hoc fetch calls.
- Both frontend and backend test suites write JUnit XML to a fixed reports/junit/ path for platform reporting.
<!-- sdlc:auto:end conventions -->

<!-- sdlc:auto:start testing -->
| Name | Command | Description |
|---|---|---|
| backend tests | `cd backend && pytest` | Runs unit and integration tests; requires PostgreSQL per TESTING.md. |
| backend lint | `cd backend && ruff check .` | Lints the backend Python code. |
| backend format | `cd backend && ruff format .` | Formats backend Python code. |
| frontend unit tests | `cd frontend && npm test` | Runs Vitest component tests under src/. |
| frontend lint | `cd frontend && npm run lint` | Runs ESLint over the frontend app; used as a gate during development. |
| frontend typecheck | `cd frontend && npm run typecheck` | Runs tsc --noEmit (not run by npm run build). |
| frontend e2e | `cd frontend && npm run test:e2e:install && npm run test:e2e` | Installs the Playwright browser and runs acceptance tests from e2e/, booting backend and frontend locally unless E2E_BASE_URL is set. |
<!-- sdlc:auto:end testing -->

<!-- sdlc:auto:start troubleshooting -->
| Problem | Solution |
|---|---|
| Running pytest from the repo root fails to import app. | Run pytest from the backend/ directory; pytest.ini sets pythonpath = . relative to backend/. |
| Backend tests fail or behave unexpectedly against SQLite. | Per TESTING.md the test suite expects PostgreSQL; start it with docker-compose up -d db and point DATABASE_URL at it before running pytest. |
| Frontend requests are blocked by CORS when calling a non-default backend. | Set the backend's ALLOWED_ORIGINS environment variable to the frontend's origin(s), comma separated; otherwise only the Vite dev server origins are allowed. |
| Password reset flow doesn't appear to send an email in development. | This is expected: with SENDGRID_API_KEY unset, the app still issues a working reset token but skips sending the email. |
| npm run build succeeds but npm run typecheck fails. | Expected per frontend/README.md: build doesn't typecheck. Run npm run typecheck separately and fix reported issues before relying on strict typing. |
| Database errors on backend startup about alembic.ini missing. | Ensure alembic.ini and the alembic/ directory sit beside app/ (as in the Dockerfile); the app runs Alembic migrations on startup and raises if they're missing. |
<!-- sdlc:auto:end troubleshooting -->
