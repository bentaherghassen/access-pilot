function parsePositiveInt(rawValue, fallback) {
  const parsed = Number.parseInt(String(rawValue ?? ''), 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

const rawApiBase = import.meta.env.VITE_API_BASE_URL;
const rawAppName = import.meta.env.VITE_APP_NAME;
const rawStoragePrefix = import.meta.env.VITE_STORAGE_PREFIX;

export const ENV = Object.freeze({
  appName: typeof rawAppName === 'string' && rawAppName.trim() ? rawAppName.trim() : 'AccessPilot',
  apiBaseUrl: (typeof rawApiBase === 'string' && rawApiBase.trim()
    ? rawApiBase.trim()
    : '/api/v1'
  ).replace(/\/$/, ''),
  requestTimeoutMs: parsePositiveInt(import.meta.env.VITE_REQUEST_TIMEOUT_MS, 15000),
  auditPollIntervalMs: parsePositiveInt(import.meta.env.VITE_AUDIT_POLL_INTERVAL_MS, 5000),
  storagePrefix:
    typeof rawStoragePrefix === 'string' && rawStoragePrefix.trim()
      ? rawStoragePrefix.trim()
      : 'accesspilot',
});
