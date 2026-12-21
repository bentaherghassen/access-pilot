#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"

cd "${ROOT_DIR}"

"${SCRIPT_DIR}/generate-secrets.sh"

set -a
# shellcheck disable=SC1091
source "${ROOT_DIR}/.env"
set +a

MODE="${1:-dev}"
shift || true

case "${MODE}" in
  local)
    exec node "${SCRIPT_DIR}/run-local.mjs" "$@"
    ;;
  backend)
    cd "${ROOT_DIR}/backend"
    export PYTHONPATH="${ROOT_DIR}/backend/src${PYTHONPATH:+:${PYTHONPATH}}"
    exec python3 -m uvicorn accesspilot.main:app --app-dir src --host 0.0.0.0 --port 8000 "$@"
    ;;
  compose)
    exec docker compose up --build "$@"
    ;;
  compose-prod)
    exec docker compose -f docker-compose.yml -f ops/docker-compose.prod.yml up -d --build "$@"
    ;;
  dev)
    exec npm run dev "$@"
    ;;
  *)
    echo "Usage: $0 [local|dev|backend|compose|compose-prod] [extra args...]" >&2
    exit 1
    ;;
esac
