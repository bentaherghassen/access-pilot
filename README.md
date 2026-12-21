# AccessPilot

**Make every digital experience accessible.**

AccessPilot is a multi-tenant SaaS platform for authorized website accessibility audits, evidence-based issue management, remediation workflows, and continuous monitoring.

> Automated scans identify many issues, but they do not prove full accessibility or legal compliance. Manual keyboard, assistive-technology, and expert review remain necessary.

## Implemented Backend Foundation (Phases 1–4)

- **Core FastAPI application** (`backend/src/accesspilot/`):
  - Split environment configuration in `backend/src/accesspilot/core/config/` (`base.py`, `dev.py`, `prod.py`, `__init__.py`) loading all sensitive credentials (`DATABASE_URL`, `REDIS_URL`, `JWT_SECRET_KEY`) from `.env` with zero hardcoded secrets in source code.
  - Modular per-entity ORM models (`modules/<domain>/models/`) and Alembic migrations (`backend/alembic/`).
  - Versioned `/api/v1` API with correlation IDs (`X-Request-ID`), structured JSON logging with sensitive-field redaction, and consistent error envelopes.
  - Liveness (`GET /api/v1/health/live`) and readiness (`GET /api/v1/health/ready`) endpoints.
- **Identity & Authentication** (`/api/v1/auth`, `/api/v1/users`):
  - Argon2id password hashing, short-lived JWT access tokens, and opaque SHA-256-hashed refresh tokens.
  - Refresh-token rotation with reuse detection (automatically revokes the entire token family), session listing/revocation, and logout.
  - Single-use email verification and password recovery tokens with anti-enumeration responses and rate limiting.
- **Multi-Tenancy & RBAC** (`/api/v1/organizations`):
  - Organization, Membership (`owner`, `admin`, `member`, `viewer`), and Invitation lifecycle.
  - Explicit permission matrix (`Permission` enum + `ROLE_PERMISSIONS`) and server-side tenant scoping (`get_org_context_from_path`, `get_org_context_from_header`).
- **Projects, Websites & SSRF Protection** (`/api/v1/projects`, `/api/v1/websites`):
  - Organization-scoped `Project` and `Website` CRUD (`X-Organization-Id` verified against membership).
  - Explicit target authorization confirmation/revocation workflow and bounded crawl policies (`max_pages`, `max_depth`, `max_concurrency`, path prefixes, timeouts).
  - SSRF-hardened `UrlPolicyValidator` enforcing `http`/`https`, port restrictions (`80`/`443`), prohibited hostname/IP-encoding checks, DNS resolution checks against loopback/private/link-local/CGNAT/multicast/metadata ranges, and redirect target revalidation.
- **Audit Engine, Crawl Jobs & Findings** (`/api/v1/audits`, `/api/v1/crawl-jobs`, `/api/v1/findings`):
  - `CrawlJob`, `Audit`, `AuditPage`, `Finding`, and minimized `Evidence` persistence with WCAG 2.2 AA coverage-limitation disclaimers.
  - Bounded `CrawlCoordinator` enforcing authorization re-checks, page/depth/duration budgets, redirect SSRF revalidation, and Playwright + axe-core worker abstraction (`AuditRunner` / `PlaywrightAxeRunner`).
  - Finding filtering, evidence snippet sanitization, and tenant-scoped triage/assignment (`PATCH /api/v1/findings/{finding_id}`).

## Local Development Setup

### Option A: Run on `localhost` without Docker (Recommended for local dev)

#### Prerequisites
- **Node.js 20+** and **npm**
- **Python 3.15**
- **PostgreSQL 16+** running locally on `localhost:5432`
- **Redis 7+** running locally on `localhost:6379`

#### 1. Start PostgreSQL & Redis natively
- **macOS (Homebrew)**:
  ```bash
  brew install postgresql@16 redis
  brew services start postgresql@16
  brew services start redis
  ```
- **Ubuntu / Debian**:
  ```bash
  sudo apt-get update && sudo apt-get install -y postgresql redis-server
  sudo systemctl enable --now postgresql redis-server
  ```

#### 2. Generate `.env` secrets & create the local database
```bash
npm install
npm run secrets:generate

# Load POSTGRES_USER, POSTGRES_DB, and POSTGRES_PASSWORD from .env:
set -a && source .env && set +a
psql -U postgres -c "CREATE USER ${POSTGRES_USER} WITH PASSWORD '${POSTGRES_PASSWORD}';"
psql -U postgres -c "CREATE DATABASE ${POSTGRES_DB} OWNER ${POSTGRES_USER};"
```

#### 3. Install Python dependencies (one-time)
```bash
cd backend
python3.15 -m venv .venv
source .venv/bin/activate   # Windows PowerShell: .\.venv\Scripts\Activate.ps1
pip install -e ".[dev]"
# Optional (only needed when running live Playwright/axe browser audits):
python -m playwright install chromium
cd ..
```

#### 4. Launch Backend + Frontend together on `localhost`
```bash
npm run dev:local
# Or also start the background Celery worker:
npm run dev:local -- --with-worker
```
This automatically updates `.env` and `backend/.env`, runs `alembic upgrade head`, starts FastAPI at `http://127.0.0.1:8000`, and starts Vite at `http://localhost:5173` (with `/api` proxied to FastAPI).

*(Prefer running services in separate terminals? Use `uvicorn accesspilot.main:app --app-dir src --reload` in `backend/`, `celery -A accesspilot.modules.audits.celery_app:celery_app worker -Q browser_audits --loglevel=INFO --concurrency=2` in `backend/`, and `npm --prefix web run dev` in another terminal.)*

### Option B: Run with Docker Compose

#### Prerequisites
- Docker Engine & Docker Compose

```bash
npm run secrets:generate
docker compose up --build
```

### Quality Checks & Tests
```bash
# Frontend unit + Playwright WCAG E2E tests
npm --prefix web test
npm --prefix web run test:e2e

# Backend lint, typecheck, and pytest
cd backend
ruff check .
mypy src
pytest -v
```

## Documentation
Planning and architecture documentation lives in [`accesspilot-documentation/`](accesspilot-documentation/README.md).
