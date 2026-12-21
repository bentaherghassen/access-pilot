import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_ROOT_DIR = path.resolve(__dirname, '..');

const NON_SECRET_DEFAULTS = {
  ACCESS_TOKEN_EXPIRE_MINUTES: '15',
  API_V1_PREFIX: '/api/v1',
  APP_ENV: 'local',
  APP_NAME: 'AccessPilot',
  APP_PUBLIC_URL: 'http://localhost:5173',
  AUTH_RATE_LIMIT_REQUESTS: '20',
  AUTH_RATE_LIMIT_WINDOW_SECONDS: '60',
  CORS_ORIGINS: '["http://localhost:5173","http://127.0.0.1:5173"]',
  DATABASE_ECHO: 'false',
  DATABASE_MAX_OVERFLOW: '20',
  DATABASE_POOL_SIZE: '10',
  DEBUG: 'true',
  EMAIL_LOGIN_ALERTS_ENABLED: 'true',
  EMAIL_PROVIDER: 'auto',
  EMAIL_VERIFICATION_TOKEN_EXPIRE_HOURS: '24',
  INVITATION_TOKEN_EXPIRE_DAYS: '7',
  JWT_ALGORITHM: 'HS256',
  JWT_AUDIENCE: 'accesspilot-api',
  JWT_ISSUER: 'accesspilot',
  LOG_LEVEL: 'INFO',
  PASSWORD_RESET_TOKEN_EXPIRE_MINUTES: '30',
  POSTGRES_DB: 'accesspilot',
  POSTGRES_USER: 'accesspilot',
  REDIS_URL: 'redis://localhost:6379/0',
  REFRESH_TOKEN_EXPIRE_DAYS: '30',
  SMTP_FROM_EMAIL: 'no-reply@accesspilot.local',
  SMTP_FROM_NAME: 'AccessPilot',
  SMTP_PORT: '587',
  SMTP_USE_SSL: 'false',
  SMTP_USE_TLS: 'true',
};

export function generateStrongSecret(byteLength = 48) {
  return crypto.randomBytes(byteLength).toString('base64url');
}

function parseEnvLines(rawContent) {
  const entries = [];
  const keyIndex = new Map();

  for (const line of rawContent.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#') || !line.includes('=')) {
      entries.push({ type: 'raw', raw: line });
      continue;
    }

    const eqIdx = line.indexOf('=');
    const key = line.slice(0, eqIdx).trim();
    const value = line.slice(eqIdx + 1).trim();

    if (!keyIndex.has(key)) {
      keyIndex.set(key, entries.length);
      entries.push({ type: 'kv', key, value });
    }
  }

  return { entries, keyIndex };
}

function getEnvValue(parsed, key) {
  const idx = parsed.keyIndex.get(key);
  if (idx === undefined) return '';
  return parsed.entries[idx].value || '';
}

function setEnvValue(parsed, key, value) {
  const idx = parsed.keyIndex.get(key);
  if (idx !== undefined) {
    parsed.entries[idx].value = value;
  } else {
    parsed.keyIndex.set(key, parsed.entries.length);
    parsed.entries.push({ type: 'kv', key, value });
  }
}

function serializeEnv(parsed) {
  const lines = parsed.entries.map((entry) =>
    entry.type === 'kv' ? `${entry.key}=${entry.value}` : entry.raw
  );
  return `${lines.join('\n').replace(/\n+$/, '')}\n`;
}

function ensureWebEnv(rootDir) {
  const webEnvPath = path.join(rootDir, 'web', '.env');
  const webExamplePath = path.join(rootDir, 'web', '.env.example');
  if (!fs.existsSync(webEnvPath) && fs.existsSync(webExamplePath)) {
    fs.copyFileSync(webExamplePath, webEnvPath);
  }
}

export function injectSecrets({
  rootDir = DEFAULT_ROOT_DIR,
  rotateAll = false,
  quiet = false,
} = {}) {
  const envPath = path.join(rootDir, '.env');
  const examplePath = path.join(rootDir, '.env.example');

  let sourceContent = '';
  if (fs.existsSync(envPath)) {
    sourceContent = fs.readFileSync(envPath, 'utf8');
  } else if (fs.existsSync(examplePath)) {
    sourceContent = fs.readFileSync(examplePath, 'utf8');
  }

  const parsed = parseEnvLines(sourceContent);

  // Ensure non-secret typed settings have valid values if empty
  for (const [key, defaultVal] of Object.entries(NON_SECRET_DEFAULTS)) {
    if (!getEnvValue(parsed, key)) {
      setEnvValue(parsed, key, defaultVal);
    }
  }

  const rotatedKeys = [];

  // Always rotate JWT_SECRET_KEY with a fresh CSPRNG 64-character URL-safe secret on every run
  const jwtSecret = generateStrongSecret(48);
  setEnvValue(parsed, 'JWT_SECRET_KEY', jwtSecret);
  process.env.JWT_SECRET_KEY = jwtSecret;
  rotatedKeys.push('JWT_SECRET_KEY');

  // Generate POSTGRES_PASSWORD when missing/empty or explicitly requested via --rotate-all
  const existingDbPassword = getEnvValue(parsed, 'POSTGRES_PASSWORD');
  let dbPassword = existingDbPassword;
  if (rotateAll || !existingDbPassword) {
    dbPassword = generateStrongSecret(24);
    setEnvValue(parsed, 'POSTGRES_PASSWORD', dbPassword);
    rotatedKeys.push('POSTGRES_PASSWORD');
  }
  process.env.POSTGRES_PASSWORD = dbPassword;

  // Populate or update DATABASE_URL if missing or if POSTGRES_PASSWORD was rotated
  const pgUser = getEnvValue(parsed, 'POSTGRES_USER') || NON_SECRET_DEFAULTS.POSTGRES_USER;
  const pgDb = getEnvValue(parsed, 'POSTGRES_DB') || NON_SECRET_DEFAULTS.POSTGRES_DB;
  const existingDbUrl = getEnvValue(parsed, 'DATABASE_URL');
  if (!existingDbUrl || rotatedKeys.includes('POSTGRES_PASSWORD')) {
    const dbHost = existingDbUrl.includes('@postgres:') ? 'postgres' : 'localhost';
    const nextDbUrl = `postgresql+asyncpg://${encodeURIComponent(pgUser)}:${encodeURIComponent(
      dbPassword
    )}@${dbHost}:5432/${encodeURIComponent(pgDb)}`;
    setEnvValue(parsed, 'DATABASE_URL', nextDbUrl);
  }

  // Export all parsed env values into current process.env
  for (const entry of parsed.entries) {
    if (entry.type === 'kv' && entry.value !== '') {
      process.env[entry.key] = entry.value;
    }
  }

  const serialized = serializeEnv(parsed);
  const backendDir = path.join(rootDir, 'backend');
  const backendEnvPath = path.join(backendDir, '.env');
  const targetEnvPaths = [envPath];

  if (fs.existsSync(backendDir)) {
    targetEnvPaths.push(backendEnvPath);
  }

  for (const targetPath of targetEnvPaths) {
    fs.writeFileSync(targetPath, serialized, { encoding: 'utf8', mode: 0o600 });
    try {
      fs.chmodSync(targetPath, 0o600);
    } catch {
      // Ignore chmod failures on filesystems that do not support POSIX permissions.
    }
  }

  ensureWebEnv(rootDir);

  if (!quiet) {
    const targetLabels = targetEnvPaths
      .map((p) => path.relative(rootDir, p) || '.env')
      .join(' and ');
    console.log(
      `[secrets] Generated and injected strong random keys into ${targetLabels} (${rotatedKeys.join(', ')}).`
    );
  }

  return { envPath, backendEnvPath, rotatedKeys };
}

const isCliEntry =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isCliEntry) {
  const args = new Set(process.argv.slice(2));
  injectSecrets({
    rotateAll: args.has('--rotate-all'),
    quiet: args.has('--quiet'),
  });
}
