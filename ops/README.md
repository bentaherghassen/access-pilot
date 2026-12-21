# AccessPilot Operations (`ops/`)

Operational configurations, reverse-proxy templates, and maintenance scripts for running the AccessPilot stack (`postgres`, `redis`, `api`, `browser-worker`, `web`).

## Contents

- `docker-compose.prod.yml` — Production Compose overlay adding restart policies, structured log rotation, and API readiness checks on top of root `docker-compose.yml`.
- `nginx/accesspilot.conf` — Edge Nginx reverse-proxy template terminating external traffic, applying security headers, and routing `/api/` to FastAPI (`api:8000`) and `/` to the React SPA (`web:5173`).
- `scripts/healthcheck.sh` — Verifies API liveness (`/api/v1/health/live`), readiness (`/api/v1/health/ready`), and web UI availability.
- `scripts/backup-db.sh` — Creates a gzipped PostgreSQL dump using `POSTGRES_USER` and `POSTGRES_DB` from `.env`.
- `scripts/restore-db.sh` — Restores a gzipped PostgreSQL dump with an explicit confirmation prompt.

## Prerequisites & Secrets

- Copy root `.env.example` to `.env` and populate all required secrets (`POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`, `DATABASE_URL`, `REDIS_URL`, `JWT_SECRET_KEY`, `CORS_ORIGINS`, etc.).
- Copy `web/.env.example` to `web/.env` for local frontend development, or pass public `VITE_*` variables when building the Docker image.
- Never commit `.env`, private keys, or database dumps to version control.

## Common Workflows

### Start with Production Overlay

```bash
docker compose -f docker-compose.yml -f ops/docker-compose.prod.yml up -d --build
```

### Run Database Migrations

```bash
docker compose exec api alembic upgrade head
```

### Verify Stack Health

```bash
./ops/scripts/healthcheck.sh
```

### Backup & Restore PostgreSQL

```bash
./ops/scripts/backup-db.sh
./ops/scripts/restore-db.sh storage/backups/<backup-file>.sql.gz
```

### Browser Worker Kill Switch

Per the crawler security policy, if suspicious crawl behavior or an upstream incident occurs, stop the isolated browser worker pool immediately without taking down the API or UI:

```bash
docker compose stop browser-worker
```
