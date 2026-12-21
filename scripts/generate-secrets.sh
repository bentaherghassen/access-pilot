#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"

if command -v node >/dev/null 2>&1; then
  node "${SCRIPT_DIR}/generate-secrets.mjs" "$@"
  exit 0
fi

if command -v python3 >/dev/null 2>&1; then
  python3 - "$ROOT_DIR" "$@" <<'PYEOF'
import os
import secrets
import shutil
import sys
from pathlib import Path
from urllib.parse import quote

root_dir = Path(sys.argv[1])
rotate_all = "--rotate-all" in sys.argv[2:]
quiet = "--quiet" in sys.argv[2:]

non_secret_defaults = {
    "ACCESS_TOKEN_EXPIRE_MINUTES": "15",
    "API_V1_PREFIX": "/api/v1",
    "APP_ENV": "local",
    "APP_NAME": "AccessPilot",
    "AUTH_RATE_LIMIT_REQUESTS": "20",
    "AUTH_RATE_LIMIT_WINDOW_SECONDS": "60",
    "CORS_ORIGINS": '["http://localhost:5173","http://127.0.0.1:5173"]',
    "DATABASE_ECHO": "false",
    "DATABASE_MAX_OVERFLOW": "20",
    "DATABASE_POOL_SIZE": "10",
    "DEBUG": "true",
    "EMAIL_VERIFICATION_TOKEN_EXPIRE_HOURS": "24",
    "INVITATION_TOKEN_EXPIRE_DAYS": "7",
    "JWT_ALGORITHM": "HS256",
    "JWT_AUDIENCE": "accesspilot-api",
    "JWT_ISSUER": "accesspilot",
    "LOG_LEVEL": "INFO",
    "PASSWORD_RESET_TOKEN_EXPIRE_MINUTES": "30",
    "POSTGRES_DB": "accesspilot",
    "POSTGRES_USER": "accesspilot",
    "REDIS_URL": "redis://localhost:6379/0",
    "REFRESH_TOKEN_EXPIRE_DAYS": "30",
}

env_path = root_dir / ".env"
example_path = root_dir / ".env.example"

raw = ""
if env_path.exists():
    raw = env_path.read_text(encoding="utf-8")
elif example_path.exists():
    raw = example_path.read_text(encoding="utf-8")

lines = raw.splitlines()
kv_positions = {}
entries = []
for line in lines:
    stripped = line.strip()
    if not stripped or stripped.startswith("#") or "=" not in line:
        entries.append(("raw", line))
        continue
    k, v = line.split("=", 1)
    key = k.strip()
    if key not in kv_positions:
        kv_positions[key] = len(entries)
        entries.append(("kv", key, v.strip()))

def set_kv(key: str, value: str) -> None:
    if key in kv_positions:
        entries[kv_positions[key]] = ("kv", key, value)
    else:
        kv_positions[key] = len(entries)
        entries.append(("kv", key, value))

def get_kv(key: str) -> str:
    if key not in kv_positions:
        return ""
    return entries[kv_positions[key]][2]

for k, v in non_secret_defaults.items():
    if not get_kv(k):
        set_kv(k, v)

rotated = []
set_kv("JWT_SECRET_KEY", secrets.token_urlsafe(48)[:64])
rotated.append("JWT_SECRET_KEY")

db_password = get_kv("POSTGRES_PASSWORD")
if rotate_all or not db_password:
    db_password = secrets.token_urlsafe(24)[:32]
    set_kv("POSTGRES_PASSWORD", db_password)
    rotated.append("POSTGRES_PASSWORD")

pg_user = get_kv("POSTGRES_USER") or non_secret_defaults["POSTGRES_USER"]
pg_db = get_kv("POSTGRES_DB") or non_secret_defaults["POSTGRES_DB"]
existing_db_url = get_kv("DATABASE_URL")
if not existing_db_url or "POSTGRES_PASSWORD" in rotated:
    db_host = "postgres" if "@postgres:" in existing_db_url else "localhost"
    next_db_url = (
        f"postgresql+asyncpg://{quote(pg_user, safe='')}:{quote(db_password, safe='')}"
        f"@{db_host}:5432/{quote(pg_db, safe='')}"
    )
    set_kv("DATABASE_URL", next_db_url)

out_lines = [
    f"{e[1]}={e[2]}" if e[0] == "kv" else e[1]
    for e in entries
]
serialized = "\n".join(out_lines).rstrip() + "\n"

targets = [env_path]
backend_dir = root_dir / "backend"
if backend_dir.is_dir():
    targets.append(backend_dir / ".env")

for target in targets:
    target.write_text(serialized, encoding="utf-8")
    os.chmod(target, 0o600)

web_env = root_dir / "web" / ".env"
web_example = root_dir / "web" / ".env.example"
if not web_env.exists() and web_example.exists():
    shutil.copyfile(web_example, web_env)

if not quiet:
    labels = " and ".join(str(t.relative_to(root_dir)) for t in targets)
    print(f"[secrets] Generated and injected strong random keys into {labels} ({', '.join(rotated)}).")
PYEOF
  exit 0
fi

echo "Neither node nor python3 is installed to generate secrets." >&2
exit 1
