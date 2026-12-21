import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { FileBarChart2, Info, RefreshCw } from 'lucide-react';
import { useAuth } from '../../app/providers/AuthContext';
import { auditsApi, websitesApi } from '../../services/apiClient';
import { DEFAULT_COVERAGE_DISCLAIMER } from '../../services/constants';
import {
  EmptyState,
  ErrorBanner,
  LoadingRows,
  PaginationControls,
  StatusIndicator,
  formatDateTime,
} from '../../components/DataStates';

function auditTone(status) {
  if (status === 'completed') return 'success';
  if (status === 'partial' || status === 'queued' || status === 'running') return 'warning';
  if (status === 'failed') return 'danger';
  return 'muted';
}

export function ReportsPage() {
  const { activeOrgId } = useAuth();
  const [audits, setAudits] = useState([]);
  const [websites, setWebsites] = useState([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const pageSize = 20;

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadReports = useCallback(async () => {
    if (!activeOrgId) return;
    setLoading(true);
    setError(null);
    try {
      const [auditsRes, websitesRes] = await Promise.all([
        auditsApi.list({ page, page_size: pageSize }),
        websitesApi.list({ page: 1, page_size: 100 }),
      ]);
      setAudits(auditsRes?.items || []);
      setTotal(auditsRes?.total || 0);
      setTotalPages(auditsRes?.total_pages || 0);
      setWebsites(websitesRes?.items || []);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [activeOrgId, page]);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  const websiteMap = useMemo(
    () => Object.fromEntries(websites.map((site) => [site.id, site])),
    [websites]
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">Audit Summaries &amp; Reports</h2>
          <p className="mt-1 text-sm text-slate-600">
            Review persisted audit severity breakdowns and engine reproducibility metadata.
          </p>
        </div>

        <button
          type="button"
          onClick={loadReports}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
          <span>Refresh</span>
        </button>
      </div>

      <div className="rounded-lg border border-sky-200 bg-sky-50 px-5 py-4 text-sm text-sky-950 flex items-start gap-3">
        <FileBarChart2 className="mt-0.5 h-4 w-4 shrink-0 text-sky-700" aria-hidden="true" />
        <div className="space-y-1">
          <p className="font-semibold">File exports (CSV / PDF / JSON) — Planned capability</p>
          <p className="text-xs text-sky-900 leading-relaxed">
            Dedicated downloadable report exports under{' '}
            <code className="font-mono">/api/v1/reports</code> are not yet implemented in the
            FastAPI backend. Below are live audit summaries returned by{' '}
            <code className="font-mono">/api/v1/audits</code>.
          </p>
        </div>
      </div>

      <ErrorBanner error={error} onDismiss={() => setError(null)} />

      {loading ? (
        <LoadingRows rows={4} columns={7} />
      ) : audits.length === 0 ? (
        <EmptyState
          title="No audit summaries available"
          description="Run an accessibility audit on an authorized website to review summary metrics and rule outcomes here."
        />
      ) : (
        <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                <tr>
                  <th className="px-5 py-3">Website &amp; Engine</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Pages</th>
                  <th className="px-5 py-3 text-right">Critical</th>
                  <th className="px-5 py-3 text-right">Serious</th>
                  <th className="px-5 py-3 text-right">Moderate / Minor</th>
                  <th className="px-5 py-3 text-right">Needs Review / Passed</th>
                  <th className="px-5 py-3">Completed</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {audits.map((audit) => {
                  const site = websiteMap[audit.website_id];
                  return (
                    <tr key={audit.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-5 py-3.5">
                        <Link
                          to={`/audits?auditId=${audit.id}`}
                          className="font-medium text-slate-900 hover:underline"
                        >
                          {site ? site.name : audit.website_id.slice(0, 8)}
                        </Link>
                        <p className="text-xs font-mono text-slate-500">
                          {audit.wcag_version} · {audit.engine_name} ({audit.engine_version})
                        </p>
                      </td>
                      <td className="px-5 py-3.5">
                        <StatusIndicator label={audit.status} tone={auditTone(audit.status)} />
                      </td>
                      <td className="px-5 py-3.5 text-right font-mono tabular-nums text-slate-700">
                        {audit.total_pages_scanned}
                      </td>
                      <td className="px-5 py-3.5 text-right font-mono tabular-nums text-red-700 font-medium">
                        {audit.critical_count}
                      </td>
                      <td className="px-5 py-3.5 text-right font-mono tabular-nums text-amber-700 font-medium">
                        {audit.serious_count}
                      </td>
                      <td className="px-5 py-3.5 text-right font-mono tabular-nums text-slate-700">
                        {audit.moderate_count} / {audit.minor_count}
                      </td>
                      <td className="px-5 py-3.5 text-right font-mono tabular-nums text-slate-700">
                        {audit.incomplete_rules_count} / {audit.passed_rules_count}
                      </td>
                      <td className="px-5 py-3.5 text-xs text-slate-500 tabular-nums whitespace-nowrap">
                        {formatDateTime(audit.completed_at || audit.created_at)}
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

      <div className="flex items-start gap-3 rounded-lg border border-slate-200 bg-white px-5 py-4 text-xs text-slate-600">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-700" aria-hidden="true" />
        <p className="leading-relaxed">
          <strong className="font-semibold text-slate-800">Coverage notice: </strong>
          {DEFAULT_COVERAGE_DISCLAIMER}
        </p>
      </div>
    </div>
  );
}
