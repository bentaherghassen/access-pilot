# Scripts (`scripts/`)

Automation scripts for generating and automatically injecting cryptographically strong secret keys every time AccessPilot starts.

## Files

- `generate-secrets.mjs` — Node.js CSPRNG (`crypto.randomBytes`) generator that creates/updates both root `.env` and `backend/.env` (`chmod 0600`), rotates `JWT_SECRET_KEY` on every run, initializes `POSTGRES_PASSWORD` and `DATABASE_URL` when missing (or rotates them with `--rotate-all`), ensures `web/.env` exists from `web/.env.example`, and injects all keys into `process.env` without ever logging secret values.
- `generate-secrets.sh` — Cross-platform bash wrapper using `node` (with `python3` `secrets` fallback) writing both `.env` and `backend/.env`.
- `run-local.mjs` — Cross-platform **no-Docker** localhost runner (`npm run dev:local` or `node scripts/run-local.mjs [--with-worker]`). Generates/syncs `.env` secrets, verifies local PostgreSQL (`:5432`) and Redis (`:6379`) availability, runs `alembic upgrade head`, and starts FastAPI (`127.0.0.1:8000`) plus the Vite UI (`localhost:5173`).
- `run-app.sh` — Launches the app (`local`, `dev`, `backend`, `compose`, or `compose-prod`) after running secret generation and exporting `.env`.

## Automatic Execution

- Root `package.json` runs `node scripts/generate-secrets.mjs` automatically on every `npm run dev` startup before launching the app, keeping both `.env` and `backend/.env` in sync for the FastAPI backend.
- Run locally without Docker (`localhost`):

```bash
npm run dev:local
# Include the Celery audit worker as well:
npm run dev:local -- --with-worker
```

- Run secret generation manually at any time:

```bash
node scripts/generate-secrets.mjs
# Rotate database password as well:
node scripts/generate-secrets.mjs --rotate-all
```
