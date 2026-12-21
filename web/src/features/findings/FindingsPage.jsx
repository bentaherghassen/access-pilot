import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ExternalLink, SlidersHorizontal } from 'lucide-react';
import { useAuth } from '../../app/providers/AuthContext';
import { findingsApi, organizationsApi, websitesApi } from '../../services/apiClient';
import {
  FINDING_CATEGORY_LABELS,
  FINDING_IMPACTS,
  FINDING_REVIEW_STATUSES,
  PERMISSIONS,
  WCAG_CRITERIA_LEVELS,
} from '../../services/constants';
import { extractWcagLevels, matchesWcagLevel } from '../../utils/wcag';
import {
  EmptyState,
  ErrorBanner,
  LoadingRows,
  PaginationControls,
  StatusIndicator,
  formatDateTime,
} from '../../components/DataStates';
import { Modal } from '../../components/Modal';

function impactTone(impact) {
  if (impact === 'critical' || impact === 'serious') return 'danger';
  if (impact === 'moderate') return 'warning';
  if (impact === 'minor') return 'info';
  return 'muted';
}

export function FindingsPage() {
  const { activeOrgId, can, announce } = useAuth();
  const canWrite = can(PERMISSIONS.FINDING_WRITE);
  const [searchParams, setSearchParams] = useSearchParams();

  const [findings, setFindings] = useState([]);
  const [websites, setWebsites] = useState([]);
  const [memberships, setMemberships] = useState([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const pageSize = 20;

  const [auditIdFilter, setAuditIdFilter] = useState(() => searchParams.get('auditId') || '');
  const [websiteFilter, setWebsiteFilter] = useState('');
  const [impactFilter, setImpactFilter] = useState('');
  const [wcagLevelFilter, setWcagLevelFilter] = useState('');
  const [reviewFilter, setReviewFilter] = useState('');
  const [ruleFilter, setRuleFilter] = useState('');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [selectedFinding, setSelectedFinding] = useState(null);
  const [triageStatus, setTriageStatus] = useState('open');
  const [assigneeId, setAssigneeId] = useState('');
  const [savingTriage, setSavingTriage] = useState(false);
  const [triageError, setTriageError] = useState(null);

  const loadFindings = useCallback(async () => {
    if (!activeOrgId) return;
    setLoading(true);
    setError(null);
    try {
      const requestPage = wcagLevelFilter ? 1 : page;
      const requestPageSize = wcagLevelFilter ? 100 : pageSize;

      const [findingsPage, sitesPage, membersPage] = await Promise.all([
        findingsApi.list({
          page: requestPage,
          page_size: requestPageSize,
          audit_id: auditIdFilter.trim() || undefined,
          website_id: websiteFilter || undefined,
          impact: impactFilter || undefined,
          review_status: reviewFilter || undefined,
          rule_id: ruleFilter.trim() || undefined,
        }),
        websitesApi.list({ page: 1, page_size: 100 }),
        can(PERMISSIONS.MEMBERSHIP_READ)
          ? organizationsApi.listMemberships(activeOrgId, { page: 1, page_size: 100 })
          : Promise.resolve({ items: [] }),
      ]);

      const rawItems = findingsPage?.items || [];
      if (wcagLevelFilter) {
        const filtered = rawItems.filter((item) =>
          matchesWcagLevel(item.wcag_tags, wcagLevelFilter)
        );
        const startIdx = (page - 1) * pageSize;
        setFindings(filtered.slice(startIdx, startIdx + pageSize));
        setTotal(filtered.length);
        setTotalPages(filtered.length > 0 ? Math.ceil(filtered.length / pageSize) : 0);
      } else {
        setFindings(rawItems);
        setTotal(findingsPage?.total || 0);
        setTotalPages(findingsPage?.total_pages || 0);
      }

      setWebsites(sitesPage?.items || []);
      setMemberships(membersPage?.items || []);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [
    activeOrgId,
    page,
    auditIdFilter,
    websiteFilter,
    impactFilter,
    wcagLevelFilter,
    reviewFilter,
    ruleFilter,
    can,
  ]);

  useEffect(() => {
    loadFindings();
  }, [loadFindings]);

  const memberMap = useMemo(
    () => Object.fromEntries(memberships.map((m) => [m.user_id, m])),
    [memberships]
  );

  function openFinding(item) {
    setSelectedFinding(item);
    setTriageStatus(item.review_status);
    setAssigneeId(item.assigned_to_user_id || '');
    setTriageError(null);
  }

  async function handleSaveTriage(event) {
    event.preventDefault();
    if (!selectedFinding) return;
    setSavingTriage(true);
    setTriageError(null);
    try {
      const payload = {
        review_status: triageStatus,
      };
      if (!assigneeId) {
        payload.unassign = true;
      } else {
        payload.assigned_to_user_id = assigneeId;
      }
      const updated = await findingsApi.update(selectedFinding.id, payload);
      setSelectedFinding(updated);
      announce(`Updated finding ${updated.rule_id}.`);
      await loadFindings();
    } catch (err) {
      setTriageError(err);
    } finally {
      setSavingTriage(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold text-slate-900">Findings &amp; Triage</h2>
        <p className="mt-1 text-sm text-slate-600">
          Review normalized WCAG violations, inspect sanitized DOM evidence, and track human
          remediation status.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
        <select
          aria-label="Filter by website"
          value={websiteFilter}
          onChange={(event) => {
            setWebsiteFilter(event.target.value);
            setPage(1);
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
          aria-label="Filter by impact"
          value={impactFilter}
          onChange={(event) => {
            setImpactFilter(event.target.value);
            setPage(1);
          }}
          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700"
        >
          <option value="">All impact levels</option>
          {FINDING_IMPACTS.map((impact) => (
            <option key={impact} value={impact}>
              {impact}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by WCAG 2.2 criteria level"
          value={wcagLevelFilter}
          onChange={(event) => {
            setWcagLevelFilter(event.target.value);
            setPage(1);
          }}
          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700"
        >
          <option value="">All WCAG levels</option>
          {WCAG_CRITERIA_LEVELS.map((level) => (
            <option key={level.value} value={level.value}>
              {level.label}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by review status"
          value={reviewFilter}
          onChange={(event) => {
            setReviewFilter(event.target.value);
            setPage(1);
          }}
          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700"
        >
          <option value="">All review statuses</option>
          {FINDING_REVIEW_STATUSES.map((status) => (
            <option key={status.value} value={status.value}>
              {status.label}
            </option>
          ))}
        </select>

        <input
          type="text"
          aria-label="Filter by rule ID"
          placeholder="Rule ID (e.g. color-contrast)"
          value={ruleFilter}
          onChange={(event) => {
            setRuleFilter(event.target.value);
            setPage(1);
          }}
          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
        />

        <div className="flex items-center gap-2">
          <input
            type="text"
            aria-label="Filter by audit UUID"
            placeholder="Audit ID (optional)"
            value={auditIdFilter}
            onChange={(event) => {
              const next = event.target.value;
              setAuditIdFilter(next);
              setPage(1);
              if (!next && searchParams.has('auditId')) {
                searchParams.delete('auditId');
                setSearchParams(searchParams, { replace: true });
              }
            }}
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-mono text-slate-900"
          />
        </div>
      </div>

      <ErrorBanner error={error} onDismiss={() => setError(null)} />

      {loading ? (
        <LoadingRows rows={5} columns={5} />
      ) : findings.length === 0 ? (
        <EmptyState
          title="No findings match the current filters"
          description="Adjust your filters or run an accessibility audit on an authorized website to discover issues."
        />
      ) : (
        <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                <tr>
                  <th className="px-5 py-3">Rule &amp; Page</th>
                  <th className="px-5 py-3">Impact</th>
                  <th className="px-5 py-3">Review Status</th>
                  <th className="px-5 py-3">Assignee</th>
                  <th className="px-5 py-3 text-right">Nodes</th>
                  <th className="px-5 py-3 text-right">Inspect</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {findings.map((finding) => {
                  const assignee = finding.assigned_to_user_id
                    ? memberMap[finding.assigned_to_user_id]
                    : null;
                  const wcagLevels = extractWcagLevels(finding.wcag_tags);
                  return (
                    <tr key={finding.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-5 py-3.5 max-w-md">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-mono text-xs font-semibold text-slate-900">
                            {finding.rule_id}
                          </p>
                          {wcagLevels.length > 0 && (
                            <span className="text-xs font-medium text-sky-700">
                              WCAG {wcagLevels.join(' / ')}
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 text-sm text-slate-800 line-clamp-1">
                          {finding.help_text}
                        </p>
                        <p className="mt-0.5 font-mono text-xs text-slate-500 truncate">
                          {finding.page_url}
                        </p>
                      </td>
                      <td className="px-5 py-3.5">
                        <StatusIndicator label={finding.impact} tone={impactTone(finding.impact)} />
                      </td>
                      <td className="px-5 py-3.5 text-xs font-medium text-slate-700 whitespace-nowrap">
                        {FINDING_REVIEW_STATUSES.find((s) => s.value === finding.review_status)
                          ?.label || finding.review_status}
                      </td>
                      <td className="px-5 py-3.5 text-xs text-slate-600">
                        {assignee ? assignee.user_full_name : 'Unassigned'}
                      </td>
                      <td className="px-5 py-3.5 text-right font-mono tabular-nums text-slate-700">
                        {finding.affected_nodes_count}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => openFinding(finding)}
                          className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                        >
                          <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Inspect</span>
                        </button>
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
        open={Boolean(selectedFinding)}
        onClose={() => setSelectedFinding(null)}
        title={selectedFinding ? `Finding · ${selectedFinding.rule_id}` : ''}
        subtitle={
          selectedFinding
            ? `${FINDING_CATEGORY_LABELS[selectedFinding.result_category] || selectedFinding.result_category} · ${selectedFinding.rule_version}`
            : ''
        }
        maxWidthClass="max-w-3xl"
      >
        {selectedFinding && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 border-b border-slate-200 pb-4">
              <StatusIndicator
                label={selectedFinding.impact}
                tone={impactTone(selectedFinding.impact)}
              />
              <span aria-hidden="true">·</span>
              <span>Affected nodes: {selectedFinding.affected_nodes_count}</span>
              <span aria-hidden="true">·</span>
              <span>First seen: {formatDateTime(selectedFinding.first_seen_at)}</span>
              {selectedFinding.wcag_tags?.length > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono text-slate-700">
                    {selectedFinding.wcag_tags.join(', ')}
                  </span>
                </>
              )}
            </div>

            <div className="space-y-2">
              <h3 className="text-sm font-semibold text-slate-900">{selectedFinding.help_text}</h3>
              <p className="text-sm text-slate-700 leading-relaxed">
                {selectedFinding.description}
              </p>
              {selectedFinding.help_url && (
                <a
                  href={selectedFinding.help_url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-medium text-sky-700 hover:text-sky-900"
                >
                  <span>Rule documentation</span>
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              )}
            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-xs space-y-2">
              <p>
                <span className="font-semibold text-slate-700">Page URL: </span>
                <span className="font-mono text-slate-900 break-all">
                  {selectedFinding.page_url}
                </span>
              </p>
              {selectedFinding.target_selector && (
                <p>
                  <span className="font-semibold text-slate-700">Target selector: </span>
                  <span className="font-mono text-slate-900 break-all">
                    {selectedFinding.target_selector}
                  </span>
                </p>
              )}
              <p>
                <span className="font-semibold text-slate-700">Fingerprint: </span>
                <span className="font-mono text-slate-600 break-all">
                  {selectedFinding.fingerprint}
                </span>
              </p>
            </div>

            {selectedFinding.evidence?.length > 0 && (
              <div className="space-y-2">
                <h4 className="text-xs font-semibold text-slate-700">Sanitized DOM evidence</h4>
                {selectedFinding.evidence.map((ev) => (
                  <div key={ev.id} className="rounded-lg border border-slate-200 p-3.5 space-y-2">
                    {ev.failure_summary && (
                      <p className="text-xs text-slate-700">{ev.failure_summary}</p>
                    )}
                    {ev.html_snippet && (
                      <pre className="overflow-x-auto rounded bg-slate-900 p-3 text-xs font-mono text-slate-100">
                        {ev.html_snippet}
                      </pre>
                    )}
                  </div>
                ))}
              </div>
            )}

            {canWrite && (
              <form
                onSubmit={handleSaveTriage}
                className="border-t border-slate-200 pt-4 space-y-4"
              >
                <h4 className="text-sm font-semibold text-slate-900">Triage &amp; Assignment</h4>
                <ErrorBanner error={triageError} onDismiss={() => setTriageError(null)} />

                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="triage-status"
                      className="block text-xs font-medium text-slate-700"
                    >
                      Review status
                    </label>
                    <select
                      id="triage-status"
                      value={triageStatus}
                      onChange={(event) => setTriageStatus(event.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    >
                      {FINDING_REVIEW_STATUSES.map((st) => (
                        <option key={st.value} value={st.value}>
                          {st.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="triage-assignee"
                      className="block text-xs font-medium text-slate-700"
                    >
                      Assignee
                    </label>
                    <select
                      id="triage-assignee"
                      value={assigneeId}
                      onChange={(event) => setAssigneeId(event.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    >
                      <option value="">Unassigned</option>
                      {memberships.map((member) => (
                        <option key={member.user_id} value={member.user_id}>
                          {member.user_full_name} ({member.user_email})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="flex justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => setSelectedFinding(null)}
                    className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Close
                  </button>
                  <button
                    type="submit"
                    disabled={savingTriage}
                    className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
                  >
                    {savingTriage ? 'Updating...' : 'Save Triage'}
                  </button>
                </div>
              </form>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
