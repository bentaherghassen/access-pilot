#!/usr/bin/env bash
set -euo pipefail

if [[ -f ".env" ]]; then
  set -a
  # shellcheck disable=SC1091
  source ".env"
  set +a
fi

: "${POSTGRES_USER:?POSTGRES_USER must be set in .env or environment}"
: "${POSTGRES_DB:?POSTGRES_DB must be set in .env or environment}"

BACKUP_DIR="${BACKUP_DIR:-./storage/backups}"
TIMESTAMP="$(date -u +%Y%m%dT%H%M%SZ)"
OUTPUT_FILE="${BACKUP_DIR}/accesspilot-${POSTGRES_DB}-${TIMESTAMP}.sql.gz"

mkdir -p "${BACKUP_DIR}"

echo "Creating PostgreSQL backup at ${OUTPUT_FILE}..."
docker compose exec -T postgres pg_dump -U "${POSTGRES_USER}" -d "${POSTGRES_DB}" --clean --if-exists | gzip > "${OUTPUT_FILE}"
echo "Backup complete: ${OUTPUT_FILE}"
