import { ENV } from './env';

const TOKEN_STORAGE_KEY = `${ENV.storagePrefix}_session_tokens`;
const ORG_STORAGE_KEY = `${ENV.storagePrefix}_active_org_id`;

export class ApiError extends Error {
  constructor({ status, code, message, details = [], requestId = null }) {
    super(message || 'Request failed.');
    this.name = 'ApiError';
    this.status = status;
    this.code = code || `HTTP_${status}`;
    this.details = Array.isArray(details) ? details : [];
    this.requestId = requestId;
  }
}

let inMemoryTokens = readStoredTokens();
let inMemoryOrgId = readStoredOrgId();
let refreshPromise = null;
let sessionExpiredHandler = null;

function readStoredTokens() {
  try {
    const raw = window.sessionStorage.getItem(TOKEN_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (
      parsed &&
      typeof parsed.access_token === 'string' &&
      typeof parsed.refresh_token === 'string'
    ) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

function readStoredOrgId() {
  try {
    return window.sessionStorage.getItem(ORG_STORAGE_KEY) || null;
  } catch {
    return null;
  }
}

export function getStoredTokens() {
  return inMemoryTokens;
}

export function setStoredTokens(tokens) {
  inMemoryTokens = tokens;
  try {
    if (tokens) {
      window.sessionStorage.setItem(TOKEN_STORAGE_KEY, JSON.stringify(tokens));
    } else {
      window.sessionStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // Ignore storage quota/privacy mode errors; memory state remains active.
  }
}

export function getStoredOrganizationId() {
  return inMemoryOrgId;
}

export function setStoredOrganizationId(orgId) {
  inMemoryOrgId = orgId || null;
  try {
    if (orgId) {
      window.sessionStorage.setItem(ORG_STORAGE_KEY, orgId);
    } else {
      window.sessionStorage.removeItem(ORG_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors.
  }
}

export function registerSessionExpiredHandler(handler) {
  sessionExpiredHandler = handler;
}

function createCorrelationId() {
  if (typeof window !== 'undefined' && window.crypto?.randomUUID) {
    return window.crypto.randomUUID();
  }
  return `req-${Date.now()}-${Math.random().toString(16).slice(2, 10)}`;
}

function buildQuery(params) {
  if (!params) return '';
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      search.set(key, String(value));
    }
  });
  const encoded = search.toString();
  return encoded ? `?${encoded}` : '';
}

async function parseErrorResponse(response, fallbackRequestId) {
  const headerReqId = response.headers.get('X-Request-ID') || fallbackRequestId;
  let payload = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (payload && payload.error) {
    return new ApiError({
      status: response.status,
      code: payload.error.code,
      message: payload.error.message,
      details: payload.error.details,
      requestId: payload.error.request_id || headerReqId,
    });
  }

  return new ApiError({
    status: response.status,
    code: `HTTP_${response.status}`,
    message: response.statusText || 'Unexpected server response.',
    requestId: headerReqId,
  });
}

async function fetchWithTimeout(url, options, timeoutMs, requestId) {
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), timeoutMs);

  try {
    return await fetch(url, {
      ...options,
      signal: controller.signal,
    });
  } catch (err) {
    if (err?.name === 'AbortError') {
      throw new ApiError({
        status: 408,
        code: 'REQUEST_TIMEOUT',
        message: 'The request timed out before the server responded. Please try again.',
        requestId,
      });
    }
    throw new ApiError({
      status: 0,
      code: 'NETWORK_ERROR',
      message: 'Unable to reach the AccessPilot API server. Verify the backend is running.',
      requestId,
    });
  } finally {
    window.clearTimeout(timeoutId);
  }
}

async function refreshAccessToken() {
  if (!inMemoryTokens?.refresh_token) {
    throw new ApiError({
      status: 401,
      code: 'AUTHENTICATION_REQUIRED',
      message: 'Session expired. Please sign in again.',
    });
  }

  if (!refreshPromise) {
    refreshPromise = (async () => {
      const requestId = createCorrelationId();
      try {
        const res = await fetchWithTimeout(
          `${ENV.apiBaseUrl}/auth/refresh`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'X-Request-ID': requestId,
            },
            body: JSON.stringify({ refresh_token: inMemoryTokens.refresh_token }),
          },
          ENV.requestTimeoutMs,
          requestId
        );

        if (!res.ok) {
          throw await parseErrorResponse(res, requestId);
        }

        const nextTokens = await res.json();
        setStoredTokens(nextTokens);
        return nextTokens;
      } catch (err) {
        setStoredTokens(null);
        if (sessionExpiredHandler) {
          sessionExpiredHandler();
        }
        throw err;
      } finally {
        refreshPromise = null;
      }
    })();
  }

  return refreshPromise;
}

export async function apiRequest(
  path,
  {
    method = 'GET',
    body,
    query,
    auth = true,
    orgScoped = false,
    organizationId,
    retryOnUnauthorized = true,
    timeoutMs = ENV.requestTimeoutMs,
  } = {}
) {
  const requestId = createCorrelationId();
  const headers = {
    'X-Request-ID': requestId,
  };
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (auth && inMemoryTokens?.access_token) {
    headers.Authorization = `Bearer ${inMemoryTokens.access_token}`;
  }
  const activeOrgId = organizationId || (orgScoped ? inMemoryOrgId : null);
  if (orgScoped && activeOrgId) {
    headers['X-Organization-Id'] = activeOrgId;
  }

  const url = `${ENV.apiBaseUrl}${path}${buildQuery(query)}`;
  const response = await fetchWithTimeout(
    url,
    {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    },
    timeoutMs,
    requestId
  );

  if (response.status === 401 && auth && retryOnUnauthorized && inMemoryTokens?.refresh_token) {
    await refreshAccessToken();
    return apiRequest(path, {
      method,
      body,
      query,
      auth,
      orgScoped,
      organizationId,
      retryOnUnauthorized: false,
      timeoutMs,
    });
  }

  if (!response.ok) {
    throw await parseErrorResponse(response, requestId);
  }

  if (response.status === 204) {
    return null;
  }

  const text = await response.text();
  return text ? JSON.parse(text) : null;
}

export const healthApi = {
  live: () => apiRequest('/health/live', { auth: false }),
  ready: () => apiRequest('/health/ready', { auth: false }),
};

export const authApi = {
  register: (payload) =>
    apiRequest('/auth/register', { method: 'POST', body: payload, auth: false }),
  login: (payload) => apiRequest('/auth/login', { method: 'POST', body: payload, auth: false }),
  refresh: (refreshToken) =>
    apiRequest('/auth/refresh', {
      method: 'POST',
      body: { refresh_token: refreshToken },
      auth: false,
      retryOnUnauthorized: false,
    }),
  logout: (payload) =>
    apiRequest('/auth/logout', {
      method: 'POST',
      body: payload,
      auth: Boolean(inMemoryTokens?.access_token),
      retryOnUnauthorized: false,
    }),
  verifyEmail: (token) =>
    apiRequest('/auth/verify-email', { method: 'POST', body: { token }, auth: false }),
  resendVerification: () => apiRequest('/auth/verify-email/resend', { method: 'POST' }),
  requestPasswordReset: (email) =>
    apiRequest('/auth/password-reset/request', {
      method: 'POST',
      body: { email },
      auth: false,
    }),
  confirmPasswordReset: (payload) =>
    apiRequest('/auth/password-reset/confirm', {
      method: 'POST',
      body: payload,
      auth: false,
    }),
  listSessions: () => apiRequest('/auth/sessions'),
  revokeSession: (sessionId) => apiRequest(`/auth/sessions/${sessionId}`, { method: 'DELETE' }),
};

export const usersApi = {
  getMe: () => apiRequest('/users/me'),
  updateMe: (payload) => apiRequest('/users/me', { method: 'PATCH', body: payload }),
};

export const organizationsApi = {
  list: (query) => apiRequest('/organizations', { query }),
  create: (payload) => apiRequest('/organizations', { method: 'POST', body: payload }),
  get: (organizationId) => apiRequest(`/organizations/${organizationId}`),
  update: (organizationId, payload) =>
    apiRequest(`/organizations/${organizationId}`, { method: 'PATCH', body: payload }),
  acceptInvitation: (token) =>
    apiRequest('/organizations/invitations/accept', { method: 'POST', body: { token } }),
  listMemberships: (organizationId, query) =>
    apiRequest(`/organizations/${organizationId}/memberships`, { query }),
  updateMembershipRole: (organizationId, membershipId, role) =>
    apiRequest(`/organizations/${organizationId}/memberships/${membershipId}`, {
      method: 'PATCH',
      body: { role },
    }),
  removeMembership: (organizationId, membershipId) =>
    apiRequest(`/organizations/${organizationId}/memberships/${membershipId}`, {
      method: 'DELETE',
    }),
  listInvitations: (organizationId, query) =>
    apiRequest(`/organizations/${organizationId}/invitations`, { query }),
  createInvitation: (organizationId, payload) =>
    apiRequest(`/organizations/${organizationId}/invitations`, { method: 'POST', body: payload }),
  revokeInvitation: (organizationId, invitationId) =>
    apiRequest(`/organizations/${organizationId}/invitations/${invitationId}`, {
      method: 'DELETE',
    }),
};

export const projectsApi = {
  list: (query) => apiRequest('/projects', { query, orgScoped: true }),
  create: (payload) => apiRequest('/projects', { method: 'POST', body: payload, orgScoped: true }),
  get: (projectId) => apiRequest(`/projects/${projectId}`, { orgScoped: true }),
  update: (projectId, payload) =>
    apiRequest(`/projects/${projectId}`, { method: 'PATCH', body: payload, orgScoped: true }),
  delete: (projectId) =>
    apiRequest(`/projects/${projectId}`, { method: 'DELETE', orgScoped: true }),
};

export const websitesApi = {
  list: (query) => apiRequest('/websites', { query, orgScoped: true }),
  create: (payload) => apiRequest('/websites', { method: 'POST', body: payload, orgScoped: true }),
  get: (websiteId) => apiRequest(`/websites/${websiteId}`, { orgScoped: true }),
  update: (websiteId, payload) =>
    apiRequest(`/websites/${websiteId}`, { method: 'PATCH', body: payload, orgScoped: true }),
  confirmAuthorization: (websiteId, payload) =>
    apiRequest(`/websites/${websiteId}/confirm-authorization`, {
      method: 'POST',
      body: payload,
      orgScoped: true,
    }),
  revokeAuthorization: (websiteId) =>
    apiRequest(`/websites/${websiteId}/revoke-authorization`, {
      method: 'POST',
      orgScoped: true,
    }),
  validateTarget: (websiteId, url) =>
    apiRequest(`/websites/${websiteId}/validate-target`, {
      method: 'POST',
      body: { url },
      orgScoped: true,
    }),
  delete: (websiteId) =>
    apiRequest(`/websites/${websiteId}`, { method: 'DELETE', orgScoped: true }),
};

export const auditsApi = {
  list: (query) => apiRequest('/audits', { query, orgScoped: true }),
  start: (payload) => apiRequest('/audits', { method: 'POST', body: payload, orgScoped: true }),
  get: (auditId) => apiRequest(`/audits/${auditId}`, { orgScoped: true }),
  listPages: (auditId, query) => apiRequest(`/audits/${auditId}/pages`, { query, orgScoped: true }),
  cancel: (auditId) => apiRequest(`/audits/${auditId}/cancel`, { method: 'POST', orgScoped: true }),
  listCrawlJobs: (query) => apiRequest('/crawl-jobs', { query, orgScoped: true }),
  getCrawlJob: (crawlJobId) => apiRequest(`/crawl-jobs/${crawlJobId}`, { orgScoped: true }),
};

export const findingsApi = {
  list: (query) => apiRequest('/findings', { query, orgScoped: true }),
  get: (findingId) => apiRequest(`/findings/${findingId}`, { orgScoped: true }),
  update: (findingId, payload) =>
    apiRequest(`/findings/${findingId}`, { method: 'PATCH', body: payload, orgScoped: true }),
};

export const apiKeysApi = {
  list: (query) => apiRequest('/api-keys', { query, orgScoped: true }),
  create: (payload) => apiRequest('/api-keys', { method: 'POST', body: payload, orgScoped: true }),
  revoke: (apiKeyId) => apiRequest(`/api-keys/${apiKeyId}`, { method: 'DELETE', orgScoped: true }),
};

export const emailTemplatesApi = {
  list: () => apiRequest('/email-templates', { orgScoped: true }),
  get: (templateKey) => apiRequest(`/email-templates/${templateKey}`, { orgScoped: true }),
  update: (templateKey, payload) =>
    apiRequest(`/email-templates/${templateKey}`, {
      method: 'PUT',
      body: payload,
      orgScoped: true,
    }),
  reset: (templateKey) =>
    apiRequest(`/email-templates/${templateKey}`, {
      method: 'DELETE',
      orgScoped: true,
    }),
  preview: (templateKey, payload) =>
    apiRequest(`/email-templates/${templateKey}/preview`, {
      method: 'POST',
      body: payload,
      orgScoped: true,
    }),
  sendTest: (templateKey, recipientEmail) =>
    apiRequest(`/email-templates/${templateKey}/test`, {
      method: 'POST',
      body: { recipient_email: recipientEmail },
      orgScoped: true,
    }),
  listLogs: (query) => apiRequest('/email-templates/logs', { query, orgScoped: true }),
};
