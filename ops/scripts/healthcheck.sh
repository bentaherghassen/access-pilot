#!/usr/bin/env bash
set -euo pipefail

API_URL="${API_URL:-http://127.0.0.1:8000}"
WEB_URL="${WEB_URL:-http://127.0.0.1:5173}"

echo "Checking API liveness at ${API_URL}/api/v1/health/live..."
curl -fsS "${API_URL}/api/v1/health/live"
echo ""

echo "Checking API readiness at ${API_URL}/api/v1/health/ready..."
curl -fsS "${API_URL}/api/v1/health/ready"
echo ""

echo "Checking Web frontend at ${WEB_URL}/..."
curl -fsS -o /dev/null "${WEB_URL}/"
echo "All AccessPilot endpoints healthy."
