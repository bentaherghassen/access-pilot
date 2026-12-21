import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { RotateCcw, Search } from 'lucide-react';
import { useAuth } from '../../app/providers/AuthContext';
import {
  WCAG_22_AA_CRITERIA,
  loadChecklistStatuses,
  matchesCriterionTag,
  saveChecklistStatuses,
} from '../../utils/wcag';

const PRINCIPLES = ['All', 'Perceivable', 'Operable', 'Understandable', 'Robust'];

const STATUS_LABELS = {
  unreviewed: 'Unreviewed',
  verified: 'Verified',
  needs_fix: 'Needs fix',
  not_applicable: 'N/A',
};

function statusSelectStyle(status) {
  if (status === 'verified') {
    return 'border-emerald-300 bg-emerald-50 text-emerald-900';
  }
  if (status === 'needs_fix') {
    return 'border-amber-300 bg-amber-50 text-amber-950';
  }
  if (status === 'not_applicable') {
    return 'border-slate-200 bg-slate-100 text-slate-700';
  }
  return 'border-slate-300 bg-white text-slate-800';
}

export function WcagChecklist({
  orgId,
  openFindings = [],
  loadingFindings = false,
  statuses: controlledStatuses,
  onStatusesChange,
}) {
  const { announce } = useAuth();

  const [internalStatuses, setInternalStatuses] = useState(() => loadChecklistStatuses(orgId));
  const [principleFilter, setPrincipleFilter] = useState('All');
  const [viewFilter, setViewFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    if (controlledStatuses === undefined) {
      setInternalStatuses(loadChecklistStatuses(orgId));
    }
  }, [orgId, controlledStatuses]);

  const statuses = controlledStatuses !== undefined ? controlledStatuses : internalStatuses;

  const findingsByCriterion = useMemo(() => {
    const counts = {};
    for (const criterion of WCAG_22_AA_CRITERIA) {
      counts[criterion.id] = openFindings.filter((finding) =>
        matchesCriterionTag(finding.wcag_tags, criterion.tag)
      ).length;
    }
    return counts;
  }, [openFindings]);

  const summary = useMemo(() => {
    let verifiedCount = 0;
    let needsFixCount = 0;
    let naCount = 0;
    let flaggedCount = 0;

    for (const criterion of WCAG_22_AA_CRITERIA) {
      const current = statuses[criterion.id] || 'unreviewed';
      if (current === 'verified') verifiedCount += 1;
      if (current === 'needs_fix') needsFixCount += 1;
      if (current === 'not_applicable') naCount += 1;
      if ((findingsByCriterion[criterion.id] || 0) > 0) flaggedCount += 1;
    }

    const applicableTotal = WCAG_22_AA_CRITERIA.length - naCount;
    const percent = applicableTotal > 0 ? Math.round((verifiedCount / applicableTotal) * 100) : 0;

    return {
      verifiedCount,
      needsFixCount,
      naCount,
      flaggedCount,
      applicableTotal,
      percent,
      hasCustomizations: Object.keys(statuses).length > 0,
    };
  }, [statuses, findingsByCriterion]);

  const filteredCriteria = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return WCAG_22_AA_CRITERIA.filter((criterion) => {
      if (principleFilter !== 'All' && criterion.principle !== principleFilter) {
        return false;
      }

      const currentStatus = statuses[criterion.id] || 'unreviewed';
      const findingCount = findingsByCriterion[criterion.id] || 0;

      if (viewFilter === 'A' && criterion.level !== 'A') return false;
      if (viewFilter === 'AA' && criterion.level !== 'AA') return false;
      if (viewFilter === 'unreviewed' && currentStatus !== 'unreviewed') return false;
      if (viewFilter === 'verified' && currentStatus !== 'verified') return false;
      if (viewFilter === 'needs_fix' && currentStatus !== 'needs_fix') return false;
      if (viewFilter === 'with_findings' && findingCount === 0) return false;

      if (!query) return true;
      return (
        criterion.id.toLowerCase().includes(query) ||
        criterion.title.toLowerCase().includes(query) ||
        criterion.guidance.toLowerCase().includes(query)
      );
    });
  }, [principleFilter, viewFilter, searchQuery, statuses, findingsByCriterion]);

  function commitStatuses(nextStatuses) {
    saveChecklistStatuses(orgId, nextStatuses);
    if (onStatusesChange) {
      onStatusesChange(nextStatuses);
    }
    if (controlledStatuses === undefined) {
      setInternalStatuses(nextStatuses);
    }
  }

  function updateCriterionStatus(criterion, nextStatus) {
    const next = { ...statuses };
    if (nextStatus === 'unreviewed') {
      delete next[criterion.id];
    } else {
      next[criterion.id] = nextStatus;
    }
    commitStatuses(next);
    announce(
      `${criterion.id} ${criterion.title} marked as ${STATUS_LABELS[nextStatus] || nextStatus}.`
    );
  }

  function handleResetChecklist() {
    commitStatuses({});
    announce('Reset WCAG 2.2 AA compliance checklist progress.');
  }

  function clearFilters() {
    setPrincipleFilter('All');
    setViewFilter('all');
    setSearchQuery('');
  }

  return (
    <section
      aria-labelledby="wcag-checklist-heading"
      className="rounded-lg border border-slate-200 bg-white overflow-hidden"
    >
      <div className="border-b border-slate-200 px-5 py-4 space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <h3 id="wcag-checklist-heading" className="text-sm font-semibold text-slate-900">
              WCAG 2.2 AA compliance checklist
            </h3>
            <p className="text-xs text-slate-600 tabular-nums">
              <span>
                {summary.verifiedCount} of {summary.applicableTotal} applicable criteria verified (
                {summary.percent}%)
              </span>
              <span className="mx-1.5" aria-hidden="true">
                ·
              </span>
              <span>{summary.needsFixCount} needs fix</span>
              <span className="mx-1.5" aria-hidden="true">
                ·
              </span>
              <span>
                {loadingFindings
                  ? 'Checking automated findings...'
                  : `${summary.flaggedCount} ${
                      summary.flaggedCount === 1 ? 'criterion' : 'criteria'
                    } with open findings`}
              </span>
            </p>
          </div>

          <button
            type="button"
            onClick={handleResetChecklist}
            disabled={!summary.hasCustomizations}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Reset progress</span>
          </button>
        </div>

        <div
          role="progressbar"
          aria-label="WCAG 2.2 AA checklist completion"
          aria-valuenow={summary.percent}
          aria-valuemin={0}
          aria-valuemax={100}
          className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden"
        >
          <div
            className="h-full bg-emerald-600 transition-all duration-200"
            style={{ width: `${summary.percent}%` }}
          />
        </div>
      </div>

      <div className="border-b border-slate-200 bg-slate-50/70 px-5 py-3 flex flex-wrap items-center justify-between gap-3">
        <div
          role="group"
          aria-label="Filter by WCAG principle"
          className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1"
        >
          {PRINCIPLES.map((principle) => {
            const active = principleFilter === principle;
            return (
              <button
                key={principle}
                type="button"
                aria-pressed={active}
                onClick={() => setPrincipleFilter(principle)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {principle}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              aria-label="Search WCAG 2.2 criteria"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Search 2.5.8 or contrast..."
              className="w-48 sm:w-56 rounded-md border border-slate-300 bg-white pl-8 pr-2.5 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-sky-600"
            />
          </div>

          <select
            aria-label="Filter checklist by level or verification status"
            value={viewFilter}
            onChange={(event) => setViewFilter(event.target.value)}
            className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:border-sky-600"
          >
            <option value="all">All levels &amp; statuses</option>
            <option value="A">Level A only</option>
            <option value="AA">Level AA only</option>
            <option value="unreviewed">Unreviewed</option>
            <option value="verified">Verified</option>
            <option value="needs_fix">Needs fix</option>
            <option value="with_findings">With open findings</option>
          </select>
        </div>
      </div>

      {filteredCriteria.length === 0 ? (
        <div className="px-5 py-8 text-center space-y-2">
          <p className="text-sm font-medium text-slate-900">
            No WCAG 2.2 criteria match the current filters
          </p>
          <p className="text-xs text-slate-600">
            Clear your search or switch principles to review all Level A and AA checkpoints.
          </p>
          <button
            type="button"
            onClick={clearFilters}
            className="mt-2 inline-flex items-center rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            Clear filters
          </button>
        </div>
      ) : (
        <ul className="divide-y divide-slate-100">
          {filteredCriteria.map((criterion) => {
            const currentStatus = statuses[criterion.id] || 'unreviewed';
            const isVerified = currentStatus === 'verified';
            const openCount = findingsByCriterion[criterion.id] || 0;

            return (
              <li
                key={criterion.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-3.5 hover:bg-slate-50/70 transition-colors"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <label className="flex h-6 w-6 items-center justify-center cursor-pointer shrink-0 mt-0.5">
                    <input
                      type="checkbox"
                      checked={isVerified}
                      onChange={(event) =>
                        updateCriterionStatus(
                          criterion,
                          event.target.checked ? 'verified' : 'unreviewed'
                        )
                      }
                      aria-label={`Mark ${criterion.id} ${criterion.title} verified`}
                      className="h-4 w-4 rounded border-slate-300 text-emerald-700 focus:ring-sky-600"
                    />
                  </label>

                  <div className="min-w-0 space-y-1">
                    <p className="text-sm text-slate-900 leading-snug">
                      <span className="font-mono text-xs font-semibold text-slate-700 tabular-nums mr-2">
                        {criterion.id}
                      </span>
                      <span className={`font-medium ${isVerified ? 'text-slate-700' : ''}`}>
                        {criterion.title}
                      </span>
                    </p>
                    <p className="text-xs text-slate-600 leading-relaxed">{criterion.guidance}</p>
                    <p className="text-xs text-slate-500">
                      <span>{criterion.principle}</span>
                      <span className="mx-1.5" aria-hidden="true">
                        ·
                      </span>
                      <span>Level {criterion.level}</span>
                      <span className="mx-1.5" aria-hidden="true">
                        ·
                      </span>
                      <span>{criterion.testingMode}</span>
                      {openCount > 0 && (
                        <>
                          <span className="mx-1.5" aria-hidden="true">
                            ·
                          </span>
                          <Link
                            to="/findings"
                            className="font-medium text-amber-800 hover:text-amber-950 hover:underline tabular-nums"
                          >
                            {openCount} {openCount === 1 ? 'open finding' : 'open findings'}
                          </Link>
                        </>
                      )}
                    </p>
                  </div>
                </div>

                <div className="pl-9 sm:pl-0 shrink-0">
                  <select
                    aria-label={`Verification status for ${criterion.id} ${criterion.title}`}
                    value={currentStatus}
                    onChange={(event) => updateCriterionStatus(criterion, event.target.value)}
                    className={`rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${statusSelectStyle(
                      currentStatus
                    )}`}
                  >
                    <option value="unreviewed">Unreviewed</option>
                    <option value="verified">Verified</option>
                    <option value="needs_fix">Needs fix</option>
                    <option value="not_applicable">N/A</option>
                  </select>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
