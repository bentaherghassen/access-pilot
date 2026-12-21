import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Info, RefreshCw } from 'lucide-react';
import { useAuth } from '../../app/providers/AuthContext';
import { auditsApi, findingsApi, projectsApi, websitesApi } from '../../services/apiClient';
import { DEFAULT_COVERAGE_DISCLAIMER, PERMISSIONS } from '../../services/constants';
import {
  EmptyState,
  ErrorBanner,
  LoadingRows,
  StatusIndicator,
  formatDateTime,
} from '../../components/DataStates';
import { loadChecklistStatuses } from '../../utils/wcag';
import { ComplianceDonutCharts } from './ComplianceDonutCharts';
import { WcagChecklist } from './WcagChecklist';

function auditTone(status) {
  if (status === 'completed') return 'success';
  if (status === 'partial' || status === 'queued' || status === 'running') return 'warning';
  if (status === 'failed') return 'danger';
  return 'muted';
}

export function OverviewPage() {
  const { activeOrgId, activeOrganization, can } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [stats, setStats] = useState({
    projectsTotal: 0,
    websitesTotal: 0,
    authorizedWebsites: 0,
    auditsTotal: 0,
    openFindingsTotal: 0,
  });
  const [allAudits, setAllAudits] = useState([]);
  const [recentAudits, setRecentAudits] = useState([]);
  const [allFindings, setAllFindings] = useState([]);
  const [openFindings, setOpenFindings] = useState([]);
  const [websitesMap, setWebsitesMap] = useState({});
  const [checklistStatuses, setChecklistStatuses] = useState(() =>
    loadChecklistStatuses(activeOrgId)
  );

  useEffect(() => {
    setChecklistStatuses(loadChecklistStatuses(activeOrgId));
  }, [activeOrgId]);

  const loadOverview = useCallback(async () => {
    if (!activeOrgId) return;
    setLoading(true);
    setError(null);
    try {
      const [projectsPage, websitesPage, auditsPage, openFindingsPage, allFindingsPage] =
        await Promise.all([
          can(PERMISSIONS.PROJECT_READ)
            ? projectsApi.list({ page: 1, page_size: 1 })
            : Promise.resolve({ total: 0 }),
          can(PERMISSIONS.WEBSITE_READ)
            ? websitesApi.list({ page: 1, page_size: 100 })
            : Promise.resolve({ items: [], total: 0 }),
          can(PERMISSIONS.AUDIT_READ)
            ? auditsApi.list({ page: 1, page_size: 100 })
            : Promise.resolve({ items: [], total: 0 }),
          can(PERMISSIONS.FINDING_READ)
            ? findingsApi.list({ page: 1, page_size: 100, review_status: 'open' })
            : Promise.resolve({ items: [], total: 0 }),
          can(PERMISSIONS.FINDING_READ)
            ? findingsApi.list({ page: 1, page_size: 100 })
            : Promise.resolve({ items: [], total: 0 }),
        ]);

      const sites = websitesPage?.items || [];
      const map = {};
      sites.forEach((site) => {
        map[site.id] = site;
      });
      const auditItems = auditsPage?.items || [];
      setWebsitesMap(map);
      setAllAudits(auditItems);
      setRecentAudits(auditItems.slice(0, 8));
      setOpenFindings(openFindingsPage?.items || []);
      setAllFindings(allFindingsPage?.items || []);
      setStats({
        projectsTotal: projectsPage?.total ?? 0,
        websitesTotal: websitesPage?.total ?? 0,
        authorizedWebsites: sites.filter((s) => s.authorization_status === 'confirmed').length,
        auditsTotal: auditsPage?.total ?? 0,
        openFindingsTotal: openFindingsPage?.total ?? 0,
      });
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [activeOrgId, can]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">
            {activeOrganization?.name || 'Workspace'} overview
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Accessibility audit readiness, authorized targets, and open WCAG 2.2 AA findings.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={loadOverview}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>Refresh</span>
          </button>
          {can(PERMISSIONS.AUDIT_RUN) && (
            <Link
              to="/audits"
              className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 transition-colors whitespace-nowrap"
            >
              <span>Run Audit</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          )}
        </div>
      </div>

      <ErrorBanner error={error} onDismiss={() => setError(null)} />

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Active Projects</p>
          <p className="mt-2 text-2xl font-semibold text-slate-900 tabular-nums">
            {loading ? '—' : stats.projectsTotal}
          </p>
          <Link
            to="/projects"
            className="mt-3 inline-block text-xs font-medium text-sky-700 hover:text-sky-900"
          >
            Manage projects
          </Link>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Authorized Websites</p>
          <p className="mt-2 text-2xl font-semibold text-slate-900 tabular-nums">
            {loading ? '—' : `${stats.authorizedWebsites} / ${stats.websitesTotal}`}
          </p>
          <Link
            to="/websites"
            className="mt-3 inline-block text-xs font-medium text-sky-700 hover:text-sky-900"
          >
            Configure targets
          </Link>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Total Audits</p>
          <p className="mt-2 text-2xl font-semibold text-slate-900 tabular-nums">
            {loading ? '—' : stats.auditsTotal}
          </p>
          <Link
            to="/audits"
            className="mt-3 inline-block text-xs font-medium text-sky-700 hover:text-sky-900"
          >
            View audit runs
          </Link>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Open Findings</p>
          <p className="mt-2 text-2xl font-semibold text-slate-900 tabular-nums">
            {loading ? '—' : stats.openFindingsTotal}
          </p>
          <Link
            to="/findings"
            className="mt-3 inline-block text-xs font-medium text-sky-700 hover:text-sky-900"
          >
            Triage findings
          </Link>
        </div>
      </div>

      <ComplianceDonutCharts
        audits={allAudits}
        findings={allFindings}
        checklistStatuses={checklistStatuses}
        loading={loading}
      />

      <section className="rounded-lg border border-slate-200 bg-white overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <h3 className="text-sm font-semibold text-slate-900">Recent accessibility audits</h3>
          <Link to="/audits" className="text-xs font-medium text-sky-700 hover:text-sky-900">
            All audits
          </Link>
        </div>

        {loading ? (
          <LoadingRows rows={4} columns={5} />
        ) : recentAudits.length === 0 ? (
          <div className="p-6">
            <EmptyState
              title="No audits run yet"
              description="Register a website under a project, confirm authorization, and start your first bounded WCAG 2.2 AA audit."
              actionLabel={can(PERMISSIONS.WEBSITE_WRITE) ? 'Register a Website' : undefined}
              onAction={can(PERMISSIONS.WEBSITE_WRITE) ? () => navigate('/websites') : undefined}
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                <tr>
                  <th className="px-5 py-3">Website</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Pages</th>
                  <th className="px-5 py-3 text-right">Findings</th>
                  <th className="px-5 py-3">Standard</th>
                  <th className="px-5 py-3">Created</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recentAudits.map((audit) => {
                  const site = websitesMap[audit.website_id];
                  return (
                    <tr key={audit.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-5 py-3 font-medium text-slate-900">
                        <Link to={`/audits?auditId=${audit.id}`} className="hover:underline">
                          {site ? site.name : audit.website_id.slice(0, 8)}
                        </Link>
                      </td>
                      <td className="px-5 py-3">
                        <StatusIndicator label={audit.status} tone={auditTone(audit.status)} />
                      </td>
                      <td className="px-5 py-3 text-right font-mono tabular-nums text-slate-700">
                        {audit.total_pages_scanned}
                      </td>
                      <td className="px-5 py-3 text-right font-mono tabular-nums text-slate-900">
                        {audit.total_findings}
                      </td>
                      <td className="px-5 py-3 text-slate-600 whitespace-nowrap">
                        {audit.wcag_version}
                      </td>
                      <td className="px-5 py-3 text-xs text-slate-500 tabular-nums whitespace-nowrap">
                        {formatDateTime(audit.created_at)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <WcagChecklist
        orgId={activeOrgId}
        openFindings={openFindings}
        loadingFindings={loading}
        statuses={checklistStatuses}
        onStatusesChange={setChecklistStatuses}
      />

      <div className="flex items-start gap-3 rounded-lg border border-slate-200 bg-white px-5 py-4 text-xs text-slate-600">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-700" aria-hidden="true" />
        <p className="leading-relaxed">
          <strong className="font-semibold text-slate-800">
            Audit scope &amp; coverage notice:{' '}
          </strong>
          {DEFAULT_COVERAGE_DISCLAIMER}
        </p>
      </div>
    </div>
  );
}
