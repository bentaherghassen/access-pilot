import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Info,
  KeyRound,
  Plus,
  ShieldAlert,
  Trash2,
  X,
} from 'lucide-react';
import { useAuth } from '../../app/providers/AuthContext';
import { apiKeysApi } from '../../services/apiClient';
import {
  API_KEY_EXPIRATIONS,
  API_KEY_SCOPES,
  API_KEY_SCOPE_PRESETS,
  PERMISSIONS,
} from '../../services/constants';
import {
  EmptyState,
  ErrorBanner,
  LoadingRows,
  PaginationControls,
  StatusIndicator,
  formatDateTime,
} from '../../components/DataStates';
import { Modal } from '../../components/Modal';

const DEFAULT_SCOPES = ['audits:read', 'findings:read'];

function toUtcIsoDateOffset(daysFromToday) {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + daysFromToday);
  return date.toISOString().slice(0, 10);
}

function getKeyStatus(apiKey) {
  if (apiKey.revoked_at) {
    return { label: 'Revoked', tone: 'danger', isRevoked: true };
  }
  if (apiKey.expires_at && new Date(apiKey.expires_at).getTime() <= Date.now()) {
    return { label: 'Expired', tone: 'warning', isRevoked: false };
  }
  return { label: 'Active', tone: 'success', isRevoked: false };
}

function getRevealSecret(createdRecord) {
  if (!createdRecord) return '';
  return createdRecord.plaintext_key || createdRecord.secret_key || createdRecord.key || '';
}

export function ApiKeysPage() {
  const { activeOrgId, activeOrganization, can, announce } = useAuth();

  const canReadKeys = can(PERMISSIONS.API_KEY_READ);
  const canManageKeys = can(PERMISSIONS.API_KEY_MANAGE);

  const [keys, setKeys] = useState([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [statusFilter, setStatusFilter] = useState('all');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [endpointUnavailable, setEndpointUnavailable] = useState(false);

  const [createOpen, setCreateOpen] = useState(false);
  const [keyName, setKeyName] = useState('');
  const [selectedScopes, setSelectedScopes] = useState(DEFAULT_SCOPES);
  const [expirationMode, setExpirationMode] = useState('90');
  const [customExpirationDate, setCustomExpirationDate] = useState(() => toUtcIsoDateOffset(30));
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState(null);

  const [revealedKey, setRevealedKey] = useState(null);
  const [copied, setCopied] = useState(false);
  const [copyToast, setCopyToast] = useState(null);
  const toastTimerRef = useRef(null);

  const [revokeTarget, setRevokeTarget] = useState(null);
  const [revoking, setRevoking] = useState(false);

  const minCustomDate = useMemo(() => toUtcIsoDateOffset(1), []);
  const maxCustomDate = useMemo(() => toUtcIsoDateOffset(3650), []);

  const groupedScopes = useMemo(() => {
    const groups = new Map();
    for (const scope of API_KEY_SCOPES) {
      if (!groups.has(scope.group)) {
        groups.set(scope.group, []);
      }
      groups.get(scope.group).push(scope);
    }
    return Array.from(groups.entries());
  }, []);

  const loadApiKeys = useCallback(async () => {
    if (!activeOrgId || !canReadKeys) {
      setLoading(false);
      setKeys([]);
      setTotal(0);
      setTotalPages(0);
      return;
    }

    setLoading(true);
    setError(null);
    setEndpointUnavailable(false);

    try {
      const response = await apiKeysApi.list({
        page,
        page_size: 20,
        status: statusFilter === 'all' ? undefined : statusFilter,
      });
      setKeys(response?.items || []);
      setTotal(response?.total || 0);
      setTotalPages(response?.total_pages || 0);
    } catch (err) {
      if (err?.status === 404 || err?.status === 501) {
        setEndpointUnavailable(true);
        setKeys([]);
        setTotal(0);
        setTotalPages(0);
      } else {
        setError(err);
      }
    } finally {
      setLoading(false);
    }
  }, [activeOrgId, canReadKeys, page, statusFilter]);

  useEffect(() => {
    loadApiKeys();
  }, [loadApiKeys]);

  useEffect(
    () => () => {
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
    },
    []
  );

  const dismissCopyToast = useCallback(() => {
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
    setCopyToast(null);
  }, []);

  const showCopyToast = useCallback((name) => {
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    setCopyToast({
      id: Date.now(),
      message: name ? `API key for "${name}" copied to clipboard.` : 'API key copied to clipboard.',
    });
    toastTimerRef.current = window.setTimeout(() => {
      setCopyToast(null);
      toastTimerRef.current = null;
    }, 3500);
  }, []);

  function toggleScope(scopeValue) {
    setSelectedScopes((prev) =>
      prev.includes(scopeValue) ? prev.filter((item) => item !== scopeValue) : [...prev, scopeValue]
    );
  }

  function applyScopePreset(presetScopes) {
    setSelectedScopes([...presetScopes]);
    setCreateError(null);
  }

  function resetCreateForm() {
    setKeyName('');
    setSelectedScopes(DEFAULT_SCOPES);
    setExpirationMode('90');
    setCustomExpirationDate(toUtcIsoDateOffset(30));
    setCreateError(null);
  }

  async function handleCreateKey(event) {
    event.preventDefault();
    if (selectedScopes.length === 0) {
      setCreateError('Select at least one granular scope for this API key.');
      return;
    }

    const payload = {
      name: keyName.trim(),
      scopes: selectedScopes,
    };

    if (expirationMode === 'custom') {
      if (!customExpirationDate) {
        setCreateError('Choose a future expiration date for this API key.');
        return;
      }
      const parsedExpiresAt = new Date(`${customExpirationDate}T23:59:59Z`);
      if (Number.isNaN(parsedExpiresAt.getTime()) || parsedExpiresAt.getTime() <= Date.now()) {
        setCreateError('Expiration date must be in the future.');
        return;
      }
      payload.expires_at = parsedExpiresAt.toISOString();
    } else if (expirationMode === 'never') {
      payload.expires_in_days = null;
    } else {
      payload.expires_in_days = Number(expirationMode);
    }

    setCreating(true);
    setCreateError(null);

    try {
      const created = await apiKeysApi.create(payload);
      setCreateOpen(false);
      resetCreateForm();
      setRevealedKey(created);
      setCopied(false);
      announce(`Generated API key ${created?.name || keyName.trim()}.`);
      await loadApiKeys();
    } catch (err) {
      setCreateError(err);
    } finally {
      setCreating(false);
    }
  }

  async function handleCopySecret() {
    const secret = getRevealSecret(revealedKey);
    if (!secret || !navigator.clipboard?.writeText) return;
    try {
      await navigator.clipboard.writeText(secret);
      setCopied(true);
      showCopyToast(revealedKey?.name);
      announce('Copied API key to clipboard.');
    } catch {
      setCopied(false);
    }
  }

  async function handleConfirmRevoke() {
    if (!revokeTarget) return;
    setRevoking(true);
    setError(null);
    try {
      await apiKeysApi.revoke(revokeTarget.id);
      announce(`Revoked API key ${revokeTarget.name}.`);
      setRevokeTarget(null);
      await loadApiKeys();
    } catch (err) {
      setError(err);
    } finally {
      setRevoking(false);
    }
  }

  if (!activeOrganization) {
    return (
      <EmptyState
        title="Select or create an organization"
        description="API keys are scoped to an organization workspace. Create or select an organization to issue integration credentials."
      />
    );
  }

  if (!canReadKeys) {
    return (
      <div className="rounded-lg border border-slate-200 bg-white p-6 flex items-start gap-3">
        <ShieldAlert className="h-5 w-5 text-slate-500 mt-0.5 shrink-0" aria-hidden="true" />
        <div>
          <h3 className="text-sm font-semibold text-slate-900">Restricted access</h3>
          <p className="mt-1 text-sm text-slate-600">
            Only organization Owners and Admins can view, generate, or revoke API keys for external
            integrations.
          </p>
        </div>
      </div>
    );
  }

  const revealSecret = getRevealSecret(revealedKey);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">API Keys &amp; Integrations</h2>
          <p className="mt-1 text-sm text-slate-600">
            Generate granularly scoped API keys with explicit expirations for CI/CD pipelines,
            webhooks, and external apps connecting to{' '}
            <span className="font-medium text-slate-800">{activeOrganization.name}</span>.
          </p>
        </div>

        {canManageKeys && (
          <button
            type="button"
            disabled={endpointUnavailable}
            onClick={() => {
              resetCreateForm();
              setCreateOpen(true);
            }}
            className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Generate API Key</span>
          </button>
        )}
      </div>

      <ErrorBanner error={error} onDismiss={() => setError(null)} />

      {endpointUnavailable && (
        <div
          role="status"
          className="rounded-lg border border-sky-200 bg-sky-50 px-5 py-4 text-sm text-sky-950 flex items-start gap-3"
        >
          <Info className="h-5 w-5 text-sky-700 shrink-0 mt-0.5" aria-hidden="true" />
          <div className="space-y-1">
            <p className="font-semibold text-sky-950">
              Backend API key endpoints are not enabled yet
            </p>
            <p className="text-xs text-sky-900 leading-relaxed">
              This workspace expects <code className="font-mono">GET /api/v1/api-keys</code>,{' '}
              <code className="font-mono">POST /api/v1/api-keys</code>, and{' '}
              <code className="font-mono">DELETE /api/v1/api-keys/:id</code> on the FastAPI server.
              Once those endpoints are active, external integration keys generated here will appear
              and authenticate via <code className="font-mono">X-API-Key</code>.
            </p>
          </div>
        </div>
      )}

      {!endpointUnavailable && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-4 py-3">
            <div className="flex items-center gap-2 text-xs text-slate-600">
              <KeyRound className="h-4 w-4 text-slate-500 shrink-0" aria-hidden="true" />
              <span>
                Send keys in the <code className="font-mono text-slate-800">X-API-Key</code> header.
                Full secrets are shown only once at creation time.
              </span>
            </div>

            <div className="flex items-center gap-2">
              <label htmlFor="api-key-status-filter" className="text-xs font-medium text-slate-700">
                Status
              </label>
              <select
                id="api-key-status-filter"
                value={statusFilter}
                onChange={(event) => {
                  setStatusFilter(event.target.value);
                  setPage(1);
                }}
                className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800"
              >
                <option value="all">All keys</option>
                <option value="active">Active only</option>
                <option value="revoked">Revoked only</option>
              </select>
            </div>
          </div>

          {loading ? (
            <LoadingRows rows={3} columns={5} />
          ) : keys.length === 0 ? (
            <EmptyState
              title="No API keys generated yet"
              description="Create an API key to let external applications, CI pipelines, or reporting tools trigger audits and read findings."
              actionLabel={canManageKeys ? 'Generate API Key' : undefined}
              onAction={
                canManageKeys
                  ? () => {
                      resetCreateForm();
                      setCreateOpen(true);
                    }
                  : undefined
              }
            />
          ) : (
            <section className="rounded-lg border border-slate-200 bg-white overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                    <tr>
                      <th className="px-5 py-3">Name &amp; Prefix</th>
                      <th className="px-5 py-3">Scopes</th>
                      <th className="px-5 py-3">Status</th>
                      <th className="px-5 py-3">Last Used</th>
                      <th className="px-5 py-3">Expires</th>
                      {canManageKeys && <th className="px-5 py-3 text-right">Actions</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {keys.map((apiKey) => {
                      const status = getKeyStatus(apiKey);
                      return (
                        <tr key={apiKey.id}>
                          <td className="px-5 py-3.5">
                            <p className="font-medium text-slate-900">{apiKey.name}</p>
                            <p className="mt-0.5 font-mono text-xs text-slate-500">
                              {apiKey.key_prefix}••••••••
                            </p>
                          </td>
                          <td className="px-5 py-3.5">
                            <div className="flex flex-wrap gap-1.5">
                              {(apiKey.scopes || []).map((scope) => (
                                <span
                                  key={scope}
                                  className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-xs text-slate-700"
                                >
                                  {scope}
                                </span>
                              ))}
                            </div>
                          </td>
                          <td className="px-5 py-3.5">
                            <StatusIndicator label={status.label} tone={status.tone} />
                          </td>
                          <td className="px-5 py-3.5 text-xs text-slate-500 tabular-nums whitespace-nowrap">
                            {apiKey.last_used_at ? formatDateTime(apiKey.last_used_at) : 'Never'}
                          </td>
                          <td className="px-5 py-3.5 text-xs text-slate-500 tabular-nums whitespace-nowrap">
                            {apiKey.expires_at
                              ? formatDateTime(apiKey.expires_at)
                              : 'No expiration'}
                          </td>
                          {canManageKeys && (
                            <td className="px-5 py-3.5 text-right">
                              {!status.isRevoked && (
                                <button
                                  type="button"
                                  onClick={() => setRevokeTarget(apiKey)}
                                  aria-label={`Revoke API key ${apiKey.name}`}
                                  className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-50 whitespace-nowrap"
                                >
                                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span>Revoke</span>
                                </button>
                              )}
                            </td>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <PaginationControls
                page={page}
                totalPages={totalPages}
                total={total}
                pageSize={20}
                onPageChange={setPage}
              />
            </section>
          )}
        </>
      )}

      <Modal
        open={createOpen}
        onClose={() => {
          setCreateOpen(false);
          setCreateError(null);
        }}
        maxWidthClass="max-w-2xl"
        title="Generate integration API key"
        subtitle="Assign specific resource scopes and an expiration policy for this key."
      >
        <form onSubmit={handleCreateKey} className="space-y-5">
          <ErrorBanner error={createError} onDismiss={() => setCreateError(null)} />

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="api-key-name" className="block text-sm font-medium text-slate-700">
                Integration name
              </label>
              <input
                id="api-key-name"
                type="text"
                required
                minLength={2}
                maxLength={100}
                value={keyName}
                onChange={(event) => setKeyName(event.target.value)}
                placeholder="GitHub Actions CI"
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-sky-600"
              />
            </div>

            <div>
              <label
                htmlFor="api-key-expiration"
                className="block text-sm font-medium text-slate-700"
              >
                Expiration
              </label>
              <select
                id="api-key-expiration"
                value={expirationMode}
                onChange={(event) => setExpirationMode(event.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sky-600"
              >
                {API_KEY_EXPIRATIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {expirationMode === 'custom' && (
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 space-y-1.5">
              <label
                htmlFor="api-key-expiration-date"
                className="block text-xs font-medium text-slate-700"
              >
                Expiration date (expires at 23:59 UTC)
              </label>
              <input
                id="api-key-expiration-date"
                type="date"
                required
                min={minCustomDate}
                max={maxCustomDate}
                value={customExpirationDate}
                onChange={(event) => setCustomExpirationDate(event.target.value)}
                className="w-full sm:w-64 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sky-600"
              />
            </div>
          )}

          <fieldset className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <legend className="text-sm font-medium text-slate-700">
                Granular permission scopes ({selectedScopes.length} of {API_KEY_SCOPES.length}{' '}
                selected)
              </legend>
              <div className="flex flex-wrap items-center gap-1.5">
                {API_KEY_SCOPE_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => applyScopePreset(preset.scopes)}
                    className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 transition-colors"
                  >
                    {preset.label}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setSelectedScopes([])}
                  className="rounded-md px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100 transition-colors"
                >
                  Clear
                </button>
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              {groupedScopes.map(([groupName, items]) => (
                <div
                  key={groupName}
                  className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-2.5"
                >
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                    {groupName}
                  </p>
                  <div className="space-y-2">
                    {items.map((scope) => {
                      const checked = selectedScopes.includes(scope.value);
                      return (
                        <label
                          key={scope.value}
                          className="flex items-start gap-2.5 text-sm text-slate-800 cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleScope(scope.value)}
                            className="mt-1 h-4 w-4 rounded border-slate-300 text-slate-900"
                          />
                          <span>
                            <span className="font-mono text-xs font-semibold text-slate-900">
                              {scope.value}
                            </span>
                            <span className="block text-xs text-slate-600">
                              {scope.description}
                            </span>
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </fieldset>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={creating}
              className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
            >
              {creating ? 'Generating...' : 'Generate Key'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(revealedKey)}
        onClose={() => {
          setRevealedKey(null);
          setCopied(false);
        }}
        title="Copy your new API key"
        subtitle="This secret is displayed only once. Store it securely in your integration environment."
      >
        <div className="space-y-4">
          <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-950">
            AccessPilot stores only a one-way cryptographic hash of this key and cannot recover the
            full value once you close this dialog.
          </div>

          <div>
            <label htmlFor="revealed-api-key" className="block text-xs font-medium text-slate-700">
              API key for {revealedKey?.name}
            </label>
            <div className="mt-1.5 flex items-center gap-2">
              <input
                id="revealed-api-key"
                type="text"
                readOnly
                value={revealSecret}
                onFocus={(event) => event.target.select()}
                className="flex-1 rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-900"
              />
              <button
                type="button"
                onClick={handleCopySecret}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 whitespace-nowrap"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Copy Key</span>
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-700 space-y-1.5">
            <p>
              <span className="font-medium text-slate-900">Expires:</span>{' '}
              {revealedKey?.expires_at ? formatDateTime(revealedKey.expires_at) : 'No expiration'}
            </p>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-medium text-slate-900">Granted scopes:</span>
              {(revealedKey?.scopes || []).map((scope) => (
                <span
                  key={scope}
                  className="rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-xs text-slate-700"
                >
                  {scope}
                </span>
              ))}
            </div>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-900 p-3 text-xs text-slate-100 overflow-x-auto">
            <pre className="font-mono">{`curl -H "X-API-Key: ${revealSecret || 'ap_live_...'}" \\
  /api/v1/audits`}</pre>
          </div>

          <div className="flex justify-end pt-1">
            <button
              type="button"
              onClick={() => {
                setRevealedKey(null);
                setCopied(false);
              }}
              className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
            >
              Done
            </button>
          </div>
        </div>
      </Modal>

      <Modal
        open={Boolean(revokeTarget)}
        onClose={() => setRevokeTarget(null)}
        title="Revoke API key"
        subtitle="External integrations using this credential will lose access immediately."
      >
        <div className="space-y-4">
          <p className="text-sm text-slate-700">
            Are you sure you want to revoke{' '}
            <strong className="font-semibold text-slate-900">{revokeTarget?.name}</strong> (
            <code className="font-mono text-xs">{revokeTarget?.key_prefix}••••••••</code>)? This
            action cannot be undone.
          </p>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setRevokeTarget(null)}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={revoking}
              onClick={handleConfirmRevoke}
              className="rounded-lg bg-red-700 px-4 py-2 text-sm font-medium text-white hover:bg-red-800 disabled:opacity-50"
            >
              {revoking ? 'Revoking...' : 'Confirm Revoke'}
            </button>
          </div>
        </div>
      </Modal>

      {copyToast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-[60] flex max-w-sm items-center gap-3 rounded-lg border border-emerald-700 bg-emerald-950 px-4 py-3 text-sm text-white shadow-lg"
        >
          <CheckCircle2 className="h-4 w-4 text-emerald-300 shrink-0" aria-hidden="true" />
          <p className="font-medium leading-snug">{copyToast.message}</p>
          <button
            type="button"
            onClick={dismissCopyToast}
            aria-label="Dismiss notification"
            className="ml-1 rounded p-1 text-emerald-200 hover:bg-emerald-900 hover:text-white transition-colors"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}
