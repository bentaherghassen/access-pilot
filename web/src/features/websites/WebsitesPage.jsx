import { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Pencil,
  Plus,
  SearchCheck,
  ShieldCheck,
  ShieldOff,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../../app/providers/AuthContext';
import { projectsApi, websitesApi } from '../../services/apiClient';
import {
  AUTHORIZATION_STATUS_LABELS,
  PERMISSIONS,
  VERIFICATION_METHODS,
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

function authTone(status) {
  if (status === 'confirmed') return 'success';
  if (status === 'pending') return 'warning';
  if (status === 'revoked') return 'danger';
  return 'muted';
}

function parsePrefixLines(value) {
  return value
    .split(/[\n,]/)
    .map((item) => item.trim())
    .filter(Boolean);
}

export function WebsitesPage() {
  const { activeOrgId, can, announce } = useAuth();
  const canWrite = can(PERMISSIONS.WEBSITE_WRITE);

  const [websites, setWebsites] = useState([]);
  const [projects, setProjects] = useState([]);
  const [projectFilter, setProjectFilter] = useState('');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const pageSize = 20;

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingWebsite, setEditingWebsite] = useState(null);
  const [formState, setFormState] = useState({
    project_id: '',
    name: '',
    base_url: '',
    max_pages: 25,
    max_depth: 2,
    max_concurrency: 2,
    request_timeout_seconds: 15,
    max_duration_seconds: 300,
    allowed_path_prefixes: '',
    excluded_path_prefixes: '',
    respect_robots_txt: true,
  });
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState(null);

  const [authModalWebsite, setAuthModalWebsite] = useState(null);
  const [confirmChecked, setConfirmChecked] = useState(false);
  const [verificationMethod, setVerificationMethod] = useState('attestation');
  const [authorizationNote, setAuthorizationNote] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState(null);

  const [validateWebsite, setValidateWebsite] = useState(null);
  const [candidateUrl, setCandidateUrl] = useState('');
  const [validateBusy, setValidateBusy] = useState(false);
  const [validateError, setValidateError] = useState(null);
  const [validateResult, setValidateResult] = useState(null);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadData = useCallback(async () => {
    if (!activeOrgId) return;
    setLoading(true);
    setError(null);
    try {
      const [projPage, sitePage] = await Promise.all([
        projectsApi.list({ page: 1, page_size: 100, include_archived: false }),
        websitesApi.list({
          page,
          page_size: pageSize,
          project_id: projectFilter || undefined,
        }),
      ]);
      setProjects(projPage?.items || []);
      setWebsites(sitePage?.items || []);
      setTotal(sitePage?.total || 0);
      setTotalPages(sitePage?.total_pages || 0);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [activeOrgId, page, projectFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const projectMap = Object.fromEntries(projects.map((proj) => [proj.id, proj.name]));

  function openCreate() {
    setEditingWebsite(null);
    setFormError(null);
    setFormState({
      project_id: projectFilter || projects[0]?.id || '',
      name: '',
      base_url: 'https://',
      max_pages: 25,
      max_depth: 2,
      max_concurrency: 2,
      request_timeout_seconds: 15,
      max_duration_seconds: 300,
      allowed_path_prefixes: '',
      excluded_path_prefixes: '',
      respect_robots_txt: true,
    });
    setFormModalOpen(true);
  }

  function openEdit(site) {
    setEditingWebsite(site);
    setFormError(null);
    setFormState({
      project_id: site.project_id,
      name: site.name,
      base_url: site.base_url,
      max_pages: site.max_pages,
      max_depth: site.max_depth,
      max_concurrency: site.max_concurrency,
      request_timeout_seconds: site.request_timeout_seconds,
      max_duration_seconds: site.max_duration_seconds,
      allowed_path_prefixes: (site.allowed_path_prefixes || []).join('\n'),
      excluded_path_prefixes: (site.excluded_path_prefixes || []).join('\n'),
      respect_robots_txt: site.respect_robots_txt,
    });
    setFormModalOpen(true);
  }

  async function handleSaveWebsite(event) {
    event.preventDefault();
    setFormError(null);
    setSaving(true);
    try {
      const allowed = parsePrefixLines(formState.allowed_path_prefixes);
      const excluded = parsePrefixLines(formState.excluded_path_prefixes);

      if (editingWebsite) {
        await websitesApi.update(editingWebsite.id, {
          name: formState.name.trim(),
          max_pages: Number(formState.max_pages),
          max_depth: Number(formState.max_depth),
          max_concurrency: Number(formState.max_concurrency),
          request_timeout_seconds: Number(formState.request_timeout_seconds),
          max_duration_seconds: Number(formState.max_duration_seconds),
          allowed_path_prefixes: allowed,
          excluded_path_prefixes: excluded,
          respect_robots_txt: Boolean(formState.respect_robots_txt),
        });
        announce(`Updated website ${formState.name.trim()}.`);
      } else {
        await websitesApi.create({
          project_id: formState.project_id,
          name: formState.name.trim(),
          base_url: formState.base_url.trim(),
          crawl_policy: {
            max_pages: Number(formState.max_pages),
            max_depth: Number(formState.max_depth),
            max_concurrency: Number(formState.max_concurrency),
            request_timeout_seconds: Number(formState.request_timeout_seconds),
            max_duration_seconds: Number(formState.max_duration_seconds),
            allowed_path_prefixes: allowed,
            excluded_path_prefixes: excluded,
            respect_robots_txt: Boolean(formState.respect_robots_txt),
          },
        });
        announce(`Registered website ${formState.name.trim()}.`);
      }
      setFormModalOpen(false);
      await loadData();
    } catch (err) {
      setFormError(err);
    } finally {
      setSaving(false);
    }
  }

  function openAuthorize(site) {
    setAuthModalWebsite(site);
    setConfirmChecked(false);
    setVerificationMethod(site.verification_method || 'attestation');
    setAuthorizationNote(site.authorization_note || '');
    setAuthError(null);
  }

  async function handleConfirmAuthorization(event) {
    event.preventDefault();
    if (!authModalWebsite) return;
    setAuthBusy(true);
    setAuthError(null);
    try {
      await websitesApi.confirmAuthorization(authModalWebsite.id, {
        confirmed_authorized: confirmChecked,
        verification_method: verificationMethod,
        authorization_note: authorizationNote.trim() || null,
      });
      announce(`Confirmed authorization for ${authModalWebsite.name}.`);
      setAuthModalWebsite(null);
      await loadData();
    } catch (err) {
      setAuthError(err);
    } finally {
      setAuthBusy(false);
    }
  }

  async function handleRevokeAuthorization(site) {
    setError(null);
    try {
      await websitesApi.revokeAuthorization(site.id);
      announce(`Revoked authorization for ${site.name}.`);
      await loadData();
    } catch (err) {
      setError(err);
    }
  }

  function openValidate(site) {
    setValidateWebsite(site);
    setCandidateUrl(site.base_url);
    setValidateResult(null);
    setValidateError(null);
  }

  async function handleValidateTarget(event) {
    event.preventDefault();
    if (!validateWebsite) return;
    setValidateBusy(true);
    setValidateError(null);
    setValidateResult(null);
    try {
      const res = await websitesApi.validateTarget(validateWebsite.id, candidateUrl.trim());
      setValidateResult(res);
    } catch (err) {
      setValidateError(err);
    } finally {
      setValidateBusy(false);
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    setError(null);
    try {
      await websitesApi.delete(deleteTarget.id);
      announce(`Deleted website ${deleteTarget.name}.`);
      setDeleteTarget(null);
      await loadData();
    } catch (err) {
      setError(err);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">Websites</h2>
          <p className="mt-1 text-sm text-slate-600">
            Configure SSRF-validated target websites, explicit authorization, and bounded crawl
            limits.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            aria-label="Filter by project"
            value={projectFilter}
            onChange={(event) => {
              setProjectFilter(event.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700"
          >
            <option value="">All projects</option>
            {projects.map((proj) => (
              <option key={proj.id} value={proj.id}>
                {proj.name}
              </option>
            ))}
          </select>

          {canWrite && (
            <button
              type="button"
              disabled={projects.length === 0}
              onClick={openCreate}
              className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-45 transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Register Website</span>
            </button>
          )}
        </div>
      </div>

      <ErrorBanner error={error} onDismiss={() => setError(null)} />

      {loading ? (
        <LoadingRows rows={4} columns={5} />
      ) : projects.length === 0 ? (
        <EmptyState
          title="Create a project before registering websites"
          description="Websites belong to a project inside your organization. Create a project first."
        />
      ) : websites.length === 0 ? (
        <EmptyState
          title="No websites registered"
          description="Register a public http/https website URL, confirm authorization, and configure bounded crawl budgets."
          actionLabel={canWrite ? 'Register Website' : undefined}
          onAction={canWrite ? openCreate : undefined}
        />
      ) : (
        <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                <tr>
                  <th className="px-5 py-3">Website</th>
                  <th className="px-5 py-3">Project</th>
                  <th className="px-5 py-3">Authorization</th>
                  <th className="px-5 py-3">Crawl Budget</th>
                  <th className="px-5 py-3">Updated</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {websites.map((site) => (
                  <tr key={site.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="px-5 py-3.5">
                      <p className="font-medium text-slate-900">{site.name}</p>
                      <p className="mt-0.5 font-mono text-xs text-slate-500">{site.base_url}</p>
                    </td>
                    <td className="px-5 py-3.5 text-slate-700">
                      {projectMap[site.project_id] || site.project_id.slice(0, 8)}
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusIndicator
                        label={
                          AUTHORIZATION_STATUS_LABELS[site.authorization_status] ||
                          site.authorization_status
                        }
                        tone={authTone(site.authorization_status)}
                      />
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-600 font-mono tabular-nums whitespace-nowrap">
                      {site.max_pages}p · depth {site.max_depth} · {site.max_duration_seconds}s
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-500 tabular-nums whitespace-nowrap">
                      {formatDateTime(site.updated_at)}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openValidate(site)}
                          title="Validate candidate URL"
                          aria-label={`Validate target URL for ${site.name}`}
                          className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                        >
                          <SearchCheck className="h-4 w-4" aria-hidden="true" />
                        </button>
                        {canWrite && (
                          <>
                            {site.authorization_status !== 'confirmed' ? (
                              <button
                                type="button"
                                onClick={() => openAuthorize(site)}
                                title="Confirm authorization"
                                aria-label={`Confirm authorization for ${site.name}`}
                                className="rounded-md p-1.5 text-emerald-700 hover:bg-emerald-50"
                              >
                                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => handleRevokeAuthorization(site)}
                                title="Revoke authorization"
                                aria-label={`Revoke authorization for ${site.name}`}
                                className="rounded-md p-1.5 text-amber-700 hover:bg-amber-50"
                              >
                                <ShieldOff className="h-4 w-4" aria-hidden="true" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => openEdit(site)}
                              title="Edit crawl policy"
                              aria-label={`Edit ${site.name}`}
                              className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                            >
                              <Pencil className="h-4 w-4" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(site)}
                              title="Delete website"
                              aria-label={`Delete ${site.name}`}
                              className="rounded-md p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-700"
                            >
                              <Trash2 className="h-4 w-4" aria-hidden="true" />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <PaginationControls
            page={page}
            totalPages={totalPages}
            total={total}
            pageSize={pageSize}
            onPageChange={setPage}
          />
        </div>
      )}

      <Modal
        open={formModalOpen}
        onClose={() => setFormModalOpen(false)}
        title={editingWebsite ? 'Edit website & crawl policy' : 'Register website'}
        subtitle="Targets must use public domain names over http or https (ports 80 or 443)."
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={handleSaveWebsite} className="space-y-4">
          <ErrorBanner error={formError} onDismiss={() => setFormError(null)} />

          {!editingWebsite && (
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="site-project" className="block text-sm font-medium text-slate-700">
                  Project
                </label>
                <select
                  id="site-project"
                  required
                  value={formState.project_id}
                  onChange={(event) =>
                    setFormState((prev) => ({ ...prev, project_id: event.target.value }))
                  }
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                >
                  {projects.map((proj) => (
                    <option key={proj.id} value={proj.id}>
                      {proj.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="site-base-url" className="block text-sm font-medium text-slate-700">
                  Base URL
                </label>
                <input
                  id="site-base-url"
                  type="url"
                  required
                  value={formState.base_url}
                  onChange={(event) =>
                    setFormState((prev) => ({ ...prev, base_url: event.target.value }))
                  }
                  placeholder="https://example.com"
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono text-slate-900"
                />
              </div>
            </div>
          )}

          <div>
            <label htmlFor="site-name" className="block text-sm font-medium text-slate-700">
              Website name
            </label>
            <input
              id="site-name"
              type="text"
              required
              minLength={2}
              maxLength={200}
              value={formState.name}
              onChange={(event) => setFormState((prev) => ({ ...prev, name: event.target.value }))}
              placeholder="Marketing Site"
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 border-t border-slate-100 pt-4">
            <div>
              <label htmlFor="site-max-pages" className="block text-xs font-medium text-slate-700">
                Max pages (1–500)
              </label>
              <input
                id="site-max-pages"
                type="number"
                min={1}
                max={500}
                required
                placeholder="25"
                value={formState.max_pages}
                onChange={(event) =>
                  setFormState((prev) => ({ ...prev, max_pages: event.target.value }))
                }
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-mono tabular-nums placeholder:text-slate-400"
              />
            </div>
            <div>
              <label htmlFor="site-max-depth" className="block text-xs font-medium text-slate-700">
                Max depth (0–5)
              </label>
              <input
                id="site-max-depth"
                type="number"
                min={0}
                max={5}
                required
                placeholder="2"
                value={formState.max_depth}
                onChange={(event) =>
                  setFormState((prev) => ({ ...prev, max_depth: event.target.value }))
                }
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-mono tabular-nums placeholder:text-slate-400"
              />
            </div>
            <div>
              <label
                htmlFor="site-concurrency"
                className="block text-xs font-medium text-slate-700"
              >
                Concurrency (1–5)
              </label>
              <input
                id="site-concurrency"
                type="number"
                min={1}
                max={5}
                required
                placeholder="2"
                value={formState.max_concurrency}
                onChange={(event) =>
                  setFormState((prev) => ({ ...prev, max_concurrency: event.target.value }))
                }
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-mono tabular-nums placeholder:text-slate-400"
              />
            </div>
            <div>
              <label htmlFor="site-timeout" className="block text-xs font-medium text-slate-700">
                Timeout sec (5–60)
              </label>
              <input
                id="site-timeout"
                type="number"
                min={5}
                max={60}
                required
                placeholder="15"
                value={formState.request_timeout_seconds}
                onChange={(event) =>
                  setFormState((prev) => ({ ...prev, request_timeout_seconds: event.target.value }))
                }
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-mono tabular-nums placeholder:text-slate-400"
              />
            </div>
            <div>
              <label htmlFor="site-duration" className="block text-xs font-medium text-slate-700">
                Max duration sec (30–1800)
              </label>
              <input
                id="site-duration"
                type="number"
                min={30}
                max={1800}
                required
                placeholder="300"
                value={formState.max_duration_seconds}
                onChange={(event) =>
                  setFormState((prev) => ({ ...prev, max_duration_seconds: event.target.value }))
                }
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-mono tabular-nums placeholder:text-slate-400"
              />
            </div>
            <div className="flex items-end pb-1.5">
              <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formState.respect_robots_txt}
                  onChange={(event) =>
                    setFormState((prev) => ({
                      ...prev,
                      respect_robots_txt: event.target.checked,
                    }))
                  }
                  className="h-4 w-4 rounded border-slate-300 text-sky-600"
                />
                <span>Respect robots.txt</span>
              </label>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="site-allowed-paths"
                className="block text-xs font-medium text-slate-700"
              >
                Allowed path prefixes{' '}
                <span className="font-normal text-slate-500">(one per line)</span>
              </label>
              <textarea
                id="site-allowed-paths"
                rows={3}
                value={formState.allowed_path_prefixes}
                onChange={(event) =>
                  setFormState((prev) => ({ ...prev, allowed_path_prefixes: event.target.value }))
                }
                placeholder="/docs&#10;/app"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono"
              />
            </div>
            <div>
              <label
                htmlFor="site-excluded-paths"
                className="block text-xs font-medium text-slate-700"
              >
                Excluded path prefixes{' '}
                <span className="font-normal text-slate-500">(one per line)</span>
              </label>
              <textarea
                id="site-excluded-paths"
                rows={3}
                value={formState.excluded_path_prefixes}
                onChange={(event) =>
                  setFormState((prev) => ({ ...prev, excluded_path_prefixes: event.target.value }))
                }
                placeholder="/logout&#10;/admin"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono"
              />
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setFormModalOpen(false)}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
            >
              {saving ? 'Saving...' : editingWebsite ? 'Save Policy' : 'Register Website'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(authModalWebsite)}
        onClose={() => setAuthModalWebsite(null)}
        title="Confirm target authorization"
        subtitle={authModalWebsite ? `${authModalWebsite.name} (${authModalWebsite.base_url})` : ''}
      >
        <form onSubmit={handleConfirmAuthorization} className="space-y-4">
          <ErrorBanner error={authError} onDismiss={() => setAuthError(null)} />

          {authModalWebsite && (
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs space-y-1">
              <p className="font-medium text-slate-700">Site verification token</p>
              <p className="font-mono text-slate-900 break-all">
                {authModalWebsite.verification_token}
              </p>
            </div>
          )}

          <div>
            <label htmlFor="auth-method" className="block text-sm font-medium text-slate-700">
              Verification method
            </label>
            <select
              id="auth-method"
              value={verificationMethod}
              onChange={(event) => setVerificationMethod(event.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              {VERIFICATION_METHODS.map((method) => (
                <option key={method.value} value={method.value}>
                  {method.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="auth-note" className="block text-sm font-medium text-slate-700">
              Authorization note <span className="font-normal text-slate-500">(optional)</span>
            </label>
            <input
              id="auth-note"
              type="text"
              maxLength={500}
              value={authorizationNote}
              onChange={(event) => setAuthorizationNote(event.target.value)}
              placeholder="Owned domain or written testing authorization reference"
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <label className="flex items-start gap-2.5 text-sm text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={confirmChecked}
              onChange={(event) => setConfirmChecked(event.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-sky-600"
            />
            <span>
              I confirm that our organization owns this website or holds explicit authorization to
              run automated accessibility audits on it.
            </span>
          </label>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setAuthModalWebsite(null)}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={authBusy}
              className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-800 disabled:opacity-50"
            >
              {authBusy ? 'Confirming...' : 'Confirm Authorization'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(validateWebsite)}
        onClose={() => setValidateWebsite(null)}
        title="Validate candidate crawl target"
        subtitle={
          validateWebsite
            ? `Checks SSRF DNS policy and path scope for ${validateWebsite.canonical_host}`
            : ''
        }
      >
        <form onSubmit={handleValidateTarget} className="space-y-4">
          <ErrorBanner error={validateError} onDismiss={() => setValidateError(null)} />
          <div>
            <label htmlFor="candidate-url" className="block text-sm font-medium text-slate-700">
              Candidate URL
            </label>
            <input
              id="candidate-url"
              type="url"
              required
              placeholder="https://example.com/pricing"
              value={candidateUrl}
              onChange={(event) => setCandidateUrl(event.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono placeholder:text-slate-400"
            />
          </div>

          {validateResult && (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-xs space-y-1.5">
              <div className="flex items-center gap-2 font-semibold text-emerald-900">
                <CheckCircle2 className="h-4 w-4 text-emerald-700" aria-hidden="true" />
                <span>Target URL passed SSRF and scope validation</span>
              </div>
              <p className="font-mono text-emerald-900 break-all">
                Normalized: {validateResult.normalized_url}
              </p>
              <p className="font-mono text-emerald-800">
                Host: {validateResult.host} · Port: {validateResult.port} · Path:{' '}
                {validateResult.path}
              </p>
              <p className="font-mono text-emerald-800">
                Resolved IPs: {(validateResult.resolved_ips || []).join(', ')}
              </p>
            </div>
          )}

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setValidateWebsite(null)}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Close
            </button>
            <button
              type="submit"
              disabled={validateBusy}
              className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
            >
              {validateBusy ? 'Validating...' : 'Validate URL'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete website"
        subtitle="This removes the website and all associated audit records."
      >
        <div className="space-y-4">
          <p className="text-sm text-slate-700">
            Delete <strong>{deleteTarget?.name}</strong> ({deleteTarget?.base_url})?
          </p>
          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setDeleteTarget(null)}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={deleting}
              onClick={handleDelete}
              className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-50"
            >
              {deleting ? 'Deleting...' : 'Delete Website'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
