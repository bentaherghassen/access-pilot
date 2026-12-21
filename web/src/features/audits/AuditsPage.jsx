import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Eye, Play, RefreshCw, Square } from 'lucide-react';
import { useAuth } from '../../app/providers/AuthContext';
import { auditsApi, projectsApi, websitesApi } from '../../services/apiClient';
import { AUDIT_STATUSES, PERMISSIONS } from '../../services/constants';
import { ENV } from '../../services/env';
import {
  EmptyState,
  ErrorBanner,
  LoadingRows,
  PaginationControls,
  StatusIndicator,
  formatDateTime,
} from '../../components/DataStates';
import { Modal } from '../../components/Modal';

function auditTone(status) {
  if (status === 'completed') return 'success';
  if (status === 'partial' || status === 'queued' || status === 'running') return 'warning';
  if (status === 'failed') return 'danger';
  return 'muted';
}

export function AuditsPage() {
  const { activeOrgId, can, announce } = useAuth();
  const canRun = can(PERMISSIONS.AUDIT_RUN);
  const [searchParams, setSearchParams] = useSearchParams();

  const [activeTab, setActiveTab] = useState('audits');
  const [crawlJobs, setCrawlJobs] = useState([]);
  const [jobsPage, setJobsPage] = useState(1);
  const [jobsTotal, setJobsTotal] = useState(0);
  const [jobsTotalPages, setJobsTotalPages] = useState(0);
  const [jobsLoading, setJobsLoading] = useState(false);

  const [audits, setAudits] = useState([]);
  const [websites, setWebsites] = useState([]);
  const [projects, setProjects] = useState([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const pageSize = 20;

  const [websiteFilter, setWebsiteFilter] = useState('');
  const [projectFilter, setProjectFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [startModalOpen, setStartModalOpen] = useState(false);
  const [startForm, setStartForm] = useState({
    website_id: '',
    wcag_version: 'WCAG 2.2 AA',
    viewport_width: 1280,
    viewport_height: 720,
  });
  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState(null);

  const [selectedAudit, setSelectedAudit] = useState(null);
  const [crawlJob, setCrawlJob] = useState(null);
  const [auditPages, setAuditPages] = useState([]);
  const [pagesTotal, setPagesTotal] = useState(0);
  const [pagesPage, setPagesPage] = useState(1);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState(null);

  const loadAudits = useCallback(
    async ({ silent = false } = {}) => {
      if (!activeOrgId) return;
      if (!silent) setLoading(true);
      setError(null);
      try {
        const [auditsPage, sitesPage, projPage] = await Promise.all([
          auditsApi.list({
            page,
            page_size: pageSize,
            website_id: websiteFilter || undefined,
            project_id: projectFilter || undefined,
            status: statusFilter || undefined,
          }),
          websitesApi.list({ page: 1, page_size: 100 }),
          projectsApi.list({ page: 1, page_size: 100 }),
        ]);
        setAudits(auditsPage?.items || []);
        setTotal(auditsPage?.total || 0);
        setTotalPages(auditsPage?.total_pages || 0);
        setWebsites(sitesPage?.items || []);
        setProjects(projPage?.items || []);
      } catch (err) {
        setError(err);
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [activeOrgId, page, websiteFilter, projectFilter, statusFilter]
  );

  const loadCrawlJobs = useCallback(
    async ({ silent = false } = {}) => {
      if (!activeOrgId) return;
      if (!silent) setJobsLoading(true);
      setError(null);
      try {
        const res = await auditsApi.listCrawlJobs({
          page: jobsPage,
          page_size: pageSize,
          website_id: websiteFilter || undefined,
          status: statusFilter || undefined,
        });
        setCrawlJobs(res?.items || []);
        setJobsTotal(res?.total || 0);
        setJobsTotalPages(res?.total_pages || 0);
      } catch (err) {
        setError(err);
      } finally {
        if (!silent) setJobsLoading(false);
      }
    },
    [activeOrgId, jobsPage, websiteFilter, statusFilter]
  );

  useEffect(() => {
    loadAudits();
  }, [loadAudits]);

  useEffect(() => {
    if (activeTab === 'crawl-jobs') {
      loadCrawlJobs();
    }
  }, [activeTab, loadCrawlJobs]);

  const hasActiveRun = useMemo(
    () => audits.some((item) => item.status === 'queued' || item.status === 'running'),
    [audits]
  );

  useEffect(() => {
    if (!hasActiveRun) return undefined;
    const timer = window.setInterval(() => {
      loadAudits({ silent: true });
      if (activeTab === 'crawl-jobs') {
        loadCrawlJobs({ silent: true });
      }
    }, ENV.auditPollIntervalMs);
    return () => window.clearInterval(timer);
  }, [hasActiveRun, activeTab, loadAudits, loadCrawlJobs]);

  const loadAuditDetails = useCallback(async (auditId, pageNumber = 1) => {
    setDetailLoading(true);
    setDetailError(null);
    try {
      const auditData = await auditsApi.get(auditId);
      setSelectedAudit(auditData);
      const [jobData, pagesRes] = await Promise.all([
        auditsApi.getCrawlJob(auditData.crawl_job_id),
        auditsApi.listPages(auditId, { page: pageNumber, page_size: 20 }),
      ]);
      setCrawlJob(jobData);
      setAuditPages(pagesRes?.items || []);
      setPagesTotal(pagesRes?.total || 0);
    } catch (err) {
      setDetailError(err);
    } finally {
      setDetailLoading(false);
    }
  }, []);

  const queryAuditId = searchParams.get('auditId');
  useEffect(() => {
    if (queryAuditId && activeOrgId) {
      setPagesPage(1);
      loadAuditDetails(queryAuditId, 1);
    }
  }, [queryAuditId, activeOrgId, loadAuditDetails]);

  const websiteMap = useMemo(
    () => Object.fromEntries(websites.map((site) => [site.id, site])),
    [websites]
  );
  const authorizedWebsites = useMemo(
    () => websites.filter((site) => site.authorization_status === 'confirmed'),
    [websites]
  );

  function openStartAudit() {
    setStartError(null);
    setStartForm({
      website_id: authorizedWebsites[0]?.id || '',
      wcag_version: 'WCAG 2.2 AA',
      viewport_width: 1280,
      viewport_height: 720,
    });
    setStartModalOpen(true);
  }

  async function handleStartAudit(event) {
    event.preventDefault();
    setStartError(null);
    setStarting(true);
    try {
      const created = await auditsApi.start({
        website_id: startForm.website_id,
        wcag_version: startForm.wcag_version.trim(),
        viewport_width: Number(startForm.viewport_width),
        viewport_height: Number(startForm.viewport_height),
      });
      announce('Accessibility audit queued.');
      setStartModalOpen(false);
      await loadAudits();
      setPagesPage(1);
      await loadAuditDetails(created.id, 1);
    } catch (err) {
      setStartError(err);
    } finally {
      setStarting(false);
    }
  }

  async function handleCancelAudit(audit) {
    setError(null);
    try {
      await auditsApi.cancel(audit.id);
      announce('Audit cancelled.');
      await loadAudits();
      if (selectedAudit?.id === audit.id) {
        await loadAuditDetails(audit.id, pagesPage);
      }
    } catch (err) {
      setError(err);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">Accessibility Audits</h2>
          <p className="mt-1 text-sm text-slate-600">
            Queue bounded WCAG 2.2 AA crawls for authorized websites and inspect evaluated pages.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => (activeTab === 'crawl-jobs' ? loadCrawlJobs() : loadAudits())}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            <RefreshCw
              className={`h-4 w-4 ${loading || jobsLoading ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>Refresh</span>
          </button>

          {canRun && (
            <button
              type="button"
              onClick={openStartAudit}
              className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              <Play className="h-4 w-4" aria-hidden="true" />
              <span>Start Audit</span>
            </button>
          )}
        </div>
      </div>

      <div
        role="tablist"
        aria-label="Audit views"
        className="inline-flex rounded-lg border border-slate-200 bg-white p-1 gap-1"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'audits'}
          onClick={() => setActiveTab('audits')}
          className={`rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors ${
            activeTab === 'audits' ? 'bg-slate-900 text-white' : 'text-slate-700 hover:bg-slate-100'
          }`}
        >
          Accessibility Audits
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'crawl-jobs'}
          onClick={() => setActiveTab('crawl-jobs')}
          className={`rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors ${
            activeTab === 'crawl-jobs'
              ? 'bg-slate-900 text-white'
              : 'text-slate-700 hover:bg-slate-100'
          }`}
        >
          Crawl Jobs
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        {activeTab === 'audits' && (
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
        )}

        <select
          aria-label="Filter by website"
          value={websiteFilter}
          onChange={(event) => {
            setWebsiteFilter(event.target.value);
            setPage(1);
            setJobsPage(1);
          }}
          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700"
        >
          <option value="">All websites</option>
          {websites.map((site) => (
            <option key={site.id} value={site.id}>
              {site.name}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by status"
          value={statusFilter}
          onChange={(event) => {
            setStatusFilter(event.target.value);
            setPage(1);
            setJobsPage(1);
          }}
          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700"
        >
          <option value="">All statuses</option>
          {AUDIT_STATUSES.map((status) => (
            <option key={status} value={status}>
              {status}
            </option>
          ))}
        </select>
      </div>

      <ErrorBanner error={error} onDismiss={() => setError(null)} />

      {activeTab === 'crawl-jobs' ? (
        jobsLoading ? (
          <LoadingRows rows={4} columns={6} />
        ) : crawlJobs.length === 0 ? (
          <EmptyState
            title="No crawl jobs found"
            description="Crawl jobs are automatically created and bounded when an accessibility audit is queued."
          />
        ) : (
          <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                  <tr>
                    <th className="px-5 py-3">Website</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3 text-right">Discovered</th>
                    <th className="px-5 py-3 text-right">Crawled</th>
                    <th className="px-5 py-3 text-right">Failed</th>
                    <th className="px-5 py-3">Snapshot Budget</th>
                    <th className="px-5 py-3">Created</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {crawlJobs.map((job) => {
                    const site = websiteMap[job.website_id];
                    return (
                      <tr key={job.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="px-5 py-3.5">
                          <p className="font-medium text-slate-900">
                            {site ? site.name : job.website_id.slice(0, 8)}
                          </p>
                          <p className="font-mono text-xs text-slate-500 truncate max-w-xs">
                            {job.seed_url}
                          </p>
                        </td>
                        <td className="px-5 py-3.5">
                          <StatusIndicator label={job.status} tone={auditTone(job.status)} />
                        </td>
                        <td className="px-5 py-3.5 text-right font-mono tabular-nums text-slate-700">
                          {job.pages_discovered}
                        </td>
                        <td className="px-5 py-3.5 text-right font-mono tabular-nums text-slate-700">
                          {job.pages_crawled}
                        </td>
                        <td className="px-5 py-3.5 text-right font-mono tabular-nums text-slate-700">
                          {job.pages_failed}
                        </td>
                        <td className="px-5 py-3.5 font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                          {job.max_pages_snapshot}p · depth {job.max_depth_snapshot} ·{' '}
                          {job.max_duration_seconds_snapshot}s
                        </td>
                        <td className="px-5 py-3.5 text-xs text-slate-500 tabular-nums whitespace-nowrap">
                          {formatDateTime(job.created_at)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <PaginationControls
              page={jobsPage}
              totalPages={jobsTotalPages}
              total={jobsTotal}
              pageSize={pageSize}
              onPageChange={setJobsPage}
            />
          </div>
        )
      ) : loading ? (
        <LoadingRows rows={5} columns={6} />
      ) : audits.length === 0 ? (
        <EmptyState
          title="No audits found"
          description={
            authorizedWebsites.length === 0
              ? 'Confirm authorization on a registered website before starting an accessibility audit.'
              : 'Start an audit to crawl an authorized website and collect normalized WCAG findings.'
          }
          actionLabel={canRun && authorizedWebsites.length > 0 ? 'Start Audit' : undefined}
          onAction={canRun && authorizedWebsites.length > 0 ? openStartAudit : undefined}
        />
      ) : (
        <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                <tr>
                  <th className="px-5 py-3">Website</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Pages</th>
                  <th className="px-5 py-3 text-right">Critical / Serious</th>
                  <th className="px-5 py-3 text-right">Total Findings</th>
                  <th className="px-5 py-3">Created</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {audits.map((audit) => {
                  const site = websiteMap[audit.website_id];
                  const canCancel =
                    canRun && (audit.status === 'queued' || audit.status === 'running');
                  return (
                    <tr key={audit.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-5 py-3.5">
                        <p className="font-medium text-slate-900">
                          {site ? site.name : audit.website_id.slice(0, 8)}
                        </p>
                        <p className="text-xs text-slate-500">
                          {audit.wcag_version} · {audit.viewport_width}×{audit.viewport_height}
                        </p>
                      </td>
                      <td className="px-5 py-3.5">
                        <StatusIndicator label={audit.status} tone={auditTone(audit.status)} />
                      </td>
                      <td className="px-5 py-3.5 text-right font-mono tabular-nums text-slate-700">
                        {audit.total_pages_scanned}
                      </td>
                      <td className="px-5 py-3.5 text-right font-mono tabular-nums text-slate-700">
                        {audit.critical_count} / {audit.serious_count}
                      </td>
                      <td className="px-5 py-3.5 text-right font-mono tabular-nums font-medium text-slate-900">
                        {audit.total_findings}
                      </td>
                      <td className="px-5 py-3.5 text-xs text-slate-500 tabular-nums whitespace-nowrap">
                        {formatDateTime(audit.created_at)}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setPagesPage(1);
                              loadAuditDetails(audit.id, 1);
                            }}
                            title="Inspect audit details"
                            aria-label={`Inspect audit ${audit.id}`}
                            className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                          >
                            <Eye className="h-4 w-4" aria-hidden="true" />
                          </button>
                          {canCancel && (
                            <button
                              type="button"
                              onClick={() => handleCancelAudit(audit)}
                              title="Cancel audit"
                              aria-label={`Cancel audit ${audit.id}`}
                              className="rounded-md p-1.5 text-amber-700 hover:bg-amber-50"
                            >
                              <Square className="h-4 w-4" aria-hidden="true" />
                            </button>
                          )}
                        </div>
                      </td>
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
            pageSize={pageSize}
            onPageChange={setPage}
          />
        </div>
      )}

      <Modal
        open={startModalOpen}
        onClose={() => setStartModalOpen(false)}
        title="Start accessibility audit"
        subtitle="Only websites with confirmed authorization can be queued for auditing."
      >
        <form onSubmit={handleStartAudit} className="space-y-4">
          <ErrorBanner error={startError} onDismiss={() => setStartError(null)} />

          {authorizedWebsites.length === 0 ? (
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
              No websites have confirmed authorization yet. Visit the{' '}
              <Link to="/websites" className="font-medium underline">
                Websites
              </Link>{' '}
              view to confirm target authorization.
            </div>
          ) : (
            <>
              <div>
                <label htmlFor="audit-website" className="block text-sm font-medium text-slate-700">
                  Authorized website
                </label>
                <select
                  id="audit-website"
                  required
                  value={startForm.website_id}
                  onChange={(event) =>
                    setStartForm((prev) => ({ ...prev, website_id: event.target.value }))
                  }
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  {authorizedWebsites.map((site) => (
                    <option key={site.id} value={site.id}>
                      {site.name} ({site.base_url})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="audit-wcag" className="block text-sm font-medium text-slate-700">
                  WCAG reference target
                </label>
                <input
                  id="audit-wcag"
                  type="text"
                  required
                  minLength={3}
                  maxLength={32}
                  placeholder="WCAG 2.2 AA"
                  value={startForm.wcag_version}
                  onChange={(event) =>
                    setStartForm((prev) => ({ ...prev, wcag_version: event.target.value }))
                  }
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm placeholder:text-slate-400"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label htmlFor="audit-vw" className="block text-sm font-medium text-slate-700">
                    Viewport width (px)
                  </label>
                  <input
                    id="audit-vw"
                    type="number"
                    min={320}
                    max={3840}
                    required
                    placeholder="1280"
                    value={startForm.viewport_width}
                    onChange={(event) =>
                      setStartForm((prev) => ({ ...prev, viewport_width: event.target.value }))
                    }
                    className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono tabular-nums placeholder:text-slate-400"
                  />
                </div>
                <div>
                  <label htmlFor="audit-vh" className="block text-sm font-medium text-slate-700">
                    Viewport height (px)
                  </label>
                  <input
                    id="audit-vh"
                    type="number"
                    min={320}
                    max={2160}
                    required
                    placeholder="800"
                    value={startForm.viewport_height}
                    onChange={(event) =>
                      setStartForm((prev) => ({ ...prev, viewport_height: event.target.value }))
                    }
                    className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono tabular-nums placeholder:text-slate-400"
                  />
                </div>
              </div>
            </>
          )}

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setStartModalOpen(false)}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            {authorizedWebsites.length > 0 && (
              <button
                type="submit"
                disabled={starting}
                className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
              >
                {starting ? 'Queueing...' : 'Queue Audit'}
              </button>
            )}
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(selectedAudit || detailLoading)}
        onClose={() => {
          setSelectedAudit(null);
          setCrawlJob(null);
          setAuditPages([]);
          setDetailError(null);
          if (searchParams.has('auditId')) {
            searchParams.delete('auditId');
            setSearchParams(searchParams, { replace: true });
          }
        }}
        title={
          selectedAudit
            ? `Audit · ${websiteMap[selectedAudit.website_id]?.name || selectedAudit.id.slice(0, 8)}`
            : 'Loading audit...'
        }
        subtitle={
          selectedAudit ? `${selectedAudit.wcag_version} · ${selectedAudit.engine_name}` : ''
        }
        maxWidthClass="max-w-4xl"
      >
        <div className="space-y-5">
          <ErrorBanner error={detailError} onDismiss={() => setDetailError(null)} />

          {detailLoading && !selectedAudit ? (
            <LoadingRows rows={4} columns={3} />
          ) : (
            selectedAudit && (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
                  <div className="flex items-center gap-4 text-xs text-slate-600">
                    <StatusIndicator
                      label={selectedAudit.status}
                      tone={auditTone(selectedAudit.status)}
                    />
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">
                      {selectedAudit.engine_version} ({selectedAudit.browser_name}
                      {selectedAudit.browser_version ? ` ${selectedAudit.browser_version}` : ''})
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">
                      {selectedAudit.viewport_width}×{selectedAudit.viewport_height}
                    </span>
                  </div>

                  <Link
                    to={`/findings?auditId=${selectedAudit.id}`}
                    className="rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap"
                  >
                    View Findings ({selectedAudit.total_findings})
                  </Link>
                </div>

                {selectedAudit.error_summary && (
                  <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-900">
                    <strong className="font-semibold">Error summary: </strong>
                    {selectedAudit.error_summary}
                  </div>
                )}

                <div className="grid grid-cols-2 sm:grid-cols-6 gap-3 text-center">
                  <div className="rounded-lg border border-slate-200 p-3">
                    <p className="text-xs text-slate-500">Critical</p>
                    <p className="mt-1 text-lg font-semibold text-red-700 tabular-nums">
                      {selectedAudit.critical_count}
                    </p>
                  </div>
                  <div className="rounded-lg border border-slate-200 p-3">
                    <p className="text-xs text-slate-500">Serious</p>
                    <p className="mt-1 text-lg font-semibold text-amber-700 tabular-nums">
                      {selectedAudit.serious_count}
                    </p>
                  </div>
                  <div className="rounded-lg border border-slate-200 p-3">
                    <p className="text-xs text-slate-500">Moderate</p>
                    <p className="mt-1 text-lg font-semibold text-slate-900 tabular-nums">
                      {selectedAudit.moderate_count}
                    </p>
                  </div>
                  <div className="rounded-lg border border-slate-200 p-3">
                    <p className="text-xs text-slate-500">Minor</p>
                    <p className="mt-1 text-lg font-semibold text-slate-700 tabular-nums">
                      {selectedAudit.minor_count}
                    </p>
                  </div>
                  <div className="rounded-lg border border-slate-200 p-3">
                    <p className="text-xs text-slate-500">Needs review</p>
                    <p className="mt-1 text-lg font-semibold text-sky-700 tabular-nums">
                      {selectedAudit.incomplete_rules_count}
                    </p>
                  </div>
                  <div className="rounded-lg border border-slate-200 p-3">
                    <p className="text-xs text-slate-500">Passed rules</p>
                    <p className="mt-1 text-lg font-semibold text-emerald-700 tabular-nums">
                      {selectedAudit.passed_rules_count}
                    </p>
                  </div>
                </div>

                {crawlJob && (
                  <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-700 flex flex-wrap items-center gap-x-5 gap-y-1">
                    <span>
                      Crawl job: <strong className="font-mono">{crawlJob.status}</strong>
                    </span>
                    <span className="tabular-nums">Discovered: {crawlJob.pages_discovered}</span>
                    <span className="tabular-nums">Crawled: {crawlJob.pages_crawled}</span>
                    <span className="tabular-nums">Failed: {crawlJob.pages_failed}</span>
                    <span className="tabular-nums">
                      Budget: {crawlJob.max_pages_snapshot} pages / depth{' '}
                      {crawlJob.max_depth_snapshot}
                    </span>
                  </div>
                )}

                <div className="rounded-lg border border-slate-200 overflow-hidden">
                  <div className="border-b border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-semibold text-slate-700">
                    Evaluated pages ({pagesTotal})
                  </div>
                  {auditPages.length === 0 ? (
                    <p className="px-4 py-6 text-center text-xs text-slate-500">
                      No pages evaluated yet.
                    </p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="border-b border-slate-200 text-slate-500">
                          <tr>
                            <th className="px-4 py-2">URL &amp; Title</th>
                            <th className="px-4 py-2">Status</th>
                            <th className="px-4 py-2 text-right">HTTP</th>
                            <th className="px-4 py-2 text-right">Depth</th>
                            <th className="px-4 py-2 text-right">Findings</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {auditPages.map((pg) => (
                            <tr key={pg.id}>
                              <td className="px-4 py-2.5">
                                <p className="font-mono text-slate-900 break-all">{pg.url}</p>
                                {pg.page_title && (
                                  <p className="text-slate-500 mt-0.5">{pg.page_title}</p>
                                )}
                                {pg.error_message && (
                                  <p className="text-red-700 mt-0.5">{pg.error_message}</p>
                                )}
                              </td>
                              <td className="px-4 py-2.5">{pg.scan_status}</td>
                              <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                                {pg.http_status ?? '—'}
                              </td>
                              <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                                {pg.depth}
                              </td>
                              <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                                {pg.findings_count}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                  <PaginationControls
                    page={pagesPage}
                    totalPages={Math.ceil(pagesTotal / 20)}
                    total={pagesTotal}
                    pageSize={20}
                    onPageChange={(nextPage) => {
                      setPagesPage(nextPage);
                      loadAuditDetails(selectedAudit.id, nextPage);
                    }}
                  />
                </div>

                <p className="text-xs text-slate-500 leading-relaxed">
                  {selectedAudit.coverage_limitations}
                </p>
              </>
            )
          )}
        </div>
      </Modal>
    </div>
  );
}
