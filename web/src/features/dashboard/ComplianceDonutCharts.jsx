import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Cell, Pie, PieChart, Tooltip } from 'recharts';
import { WCAG_22_AA_CRITERIA } from '../../utils/wcag';

const EMPTY_RING_COLOR = '#e2e8f0';

function DonutTooltip({ active, payload }) {
  if (!active || !payload || payload.length === 0) return null;
  const entry = payload[0]?.payload;
  if (!entry || entry.isPlaceholder) return null;

  return (
    <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs shadow-md">
      <p className="font-semibold text-slate-900">{entry.name}</p>
      <p className="mt-0.5 text-slate-600 tabular-nums">
        {entry.value} {entry.unit || 'items'} ({entry.percent}%)
      </p>
    </div>
  );
}

function ChartSkeleton() {
  return (
    <div className="flex flex-col sm:flex-row items-center gap-6 py-2">
      <div className="h-[196px] w-[196px] shrink-0 rounded-full border-[22px] border-slate-100 animate-pulse" />
      <div className="w-full space-y-3">
        <div className="h-4 w-3/4 rounded bg-slate-100 animate-pulse" />
        <div className="h-4 w-2/3 rounded bg-slate-100 animate-pulse" />
        <div className="h-4 w-1/2 rounded bg-slate-100 animate-pulse" />
      </div>
    </div>
  );
}

function DonutBreakdown({
  segments,
  total,
  centerValue,
  centerLabel,
  emptyLabel,
  chartAriaLabel,
  unit,
}) {
  const hasValues = total > 0;
  const pieData = useMemo(() => {
    if (!hasValues) {
      return [{ name: emptyLabel, value: 1, color: EMPTY_RING_COLOR, isPlaceholder: true }];
    }
    return segments
      .filter((item) => item.value > 0)
      .map((item) => ({
        ...item,
        unit,
        percent: Math.round((item.value / total) * 100),
      }));
  }, [hasValues, segments, total, emptyLabel, unit]);

  return (
    <div className="flex flex-col sm:flex-row items-center gap-6">
      <div
        className="relative h-[196px] w-[196px] shrink-0 flex items-center justify-center"
        role="img"
        aria-label={chartAriaLabel}
      >
        <PieChart width={196} height={196}>
          <Pie
            data={pieData}
            dataKey="value"
            nameKey="name"
            cx="50%"
            cy="50%"
            innerRadius={58}
            outerRadius={84}
            paddingAngle={hasValues && pieData.length > 1 ? 2 : 0}
            stroke="none"
            isAnimationActive={false}
          >
            {pieData.map((entry) => (
              <Cell key={entry.name} fill={entry.color} />
            ))}
          </Pie>
          {hasValues && <Tooltip content={<DonutTooltip />} />}
        </PieChart>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-6">
          <span className="text-2xl font-semibold text-slate-900 tabular-nums leading-none">
            {centerValue}
          </span>
          <span className="mt-1 text-xs text-slate-600 leading-tight">{centerLabel}</span>
        </div>
      </div>

      <dl className="w-full divide-y divide-slate-100 text-xs">
        {segments.map((item) => {
          const percent = hasValues ? Math.round((item.value / total) * 100) : 0;
          return (
            <div key={item.name} className="flex items-center justify-between gap-3 py-2">
              <dt className="flex items-center gap-2.5 text-slate-700 min-w-0">
                <span
                  className="h-2.5 w-2.5 rounded-xs shrink-0"
                  style={{ backgroundColor: item.color }}
                  aria-hidden="true"
                />
                <span className="truncate">{item.name}</span>
              </dt>
              <dd className="font-mono tabular-nums text-slate-900 whitespace-nowrap shrink-0">
                {item.value} <span className="text-slate-500 font-sans">({percent}%)</span>
              </dd>
            </div>
          );
        })}
      </dl>
    </div>
  );
}

export function ComplianceDonutCharts({
  audits = [],
  findings = [],
  checklistStatuses = {},
  loading = false,
}) {
  const [completionMode, setCompletionMode] = useState('checklist');

  const checklistBreakdown = useMemo(() => {
    let verified = 0;
    let needsFix = 0;
    let notApplicable = 0;
    let unreviewed = 0;

    for (const criterion of WCAG_22_AA_CRITERIA) {
      const status = checklistStatuses[criterion.id] || 'unreviewed';
      if (status === 'verified') verified += 1;
      else if (status === 'needs_fix') needsFix += 1;
      else if (status === 'not_applicable') notApplicable += 1;
      else unreviewed += 1;
    }

    const applicable = WCAG_22_AA_CRITERIA.length - notApplicable;
    const rate = applicable > 0 ? Math.round((verified / applicable) * 100) : 0;

    return {
      total: WCAG_22_AA_CRITERIA.length,
      rate,
      segments: [
        { name: 'Verified', value: verified, color: '#15803d' },
        { name: 'Needs fix', value: needsFix, color: '#d97706' },
        { name: 'Unreviewed', value: unreviewed, color: '#94a3b8' },
        { name: 'N/A', value: notApplicable, color: '#cbd5e1' },
      ],
    };
  }, [checklistStatuses]);

  const auditRunBreakdown = useMemo(() => {
    let completed = 0;
    let activeOrPartial = 0;
    let failedOrCancelled = 0;

    for (const audit of audits) {
      if (audit.status === 'completed') completed += 1;
      else if (
        audit.status === 'partial' ||
        audit.status === 'queued' ||
        audit.status === 'running'
      ) {
        activeOrPartial += 1;
      } else {
        failedOrCancelled += 1;
      }
    }

    const total = audits.length;
    const rate = total > 0 ? Math.round((completed / total) * 100) : 0;

    return {
      total,
      rate,
      segments: [
        { name: 'Completed', value: completed, color: '#15803d' },
        { name: 'In progress / Partial', value: activeOrPartial, color: '#d97706' },
        { name: 'Failed / Cancelled', value: failedOrCancelled, color: '#b91c1c' },
      ],
    };
  }, [audits]);

  const remediationBreakdown = useMemo(() => {
    let open = 0;
    let inProgress = 0;
    let remediated = 0;
    let closedOther = 0;

    for (const finding of findings) {
      const status = finding.review_status;
      if (status === 'open') open += 1;
      else if (status === 'triaged' || status === 'in_progress') inProgress += 1;
      else if (status === 'resolved' || status === 'verified') remediated += 1;
      else closedOther += 1;
    }

    const total = findings.length;
    const rate = total > 0 ? Math.round(((remediated + closedOther) / total) * 100) : 0;

    return {
      total,
      rate,
      segments: [
        { name: 'Open', value: open, color: '#b91c1c' },
        { name: 'Triaged & In progress', value: inProgress, color: '#d97706' },
        { name: 'Resolved & Verified', value: remediated, color: '#15803d' },
        { name: "Won't fix / False positive", value: closedOther, color: '#64748b' },
      ],
    };
  }, [findings]);

  const showingChecklist = completionMode === 'checklist';
  const activeCompletion = showingChecklist ? checklistBreakdown : auditRunBreakdown;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <section
        aria-labelledby="wcag-completion-chart-heading"
        className="rounded-lg border border-slate-200 bg-white p-5 space-y-4"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 id="wcag-completion-chart-heading" className="text-sm font-semibold text-slate-900">
              WCAG audit completion
            </h3>
            <p className="mt-0.5 text-xs text-slate-600 tabular-nums">
              {showingChecklist
                ? `${checklistBreakdown.total} WCAG 2.2 Level A & AA criteria`
                : `${auditRunBreakdown.total} recorded audit ${
                    auditRunBreakdown.total === 1 ? 'run' : 'runs'
                  }`}
            </p>
          </div>

          <div
            role="group"
            aria-label="Completion chart view"
            className="flex items-center gap-1 rounded-lg bg-slate-100 p-1"
          >
            <button
              type="button"
              aria-pressed={showingChecklist}
              onClick={() => setCompletionMode('checklist')}
              className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                showingChecklist
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Checklist
            </button>
            <button
              type="button"
              aria-pressed={!showingChecklist}
              onClick={() => setCompletionMode('audits')}
              className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                !showingChecklist
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Audit runs
            </button>
          </div>
        </div>

        {loading && !showingChecklist ? (
          <ChartSkeleton />
        ) : (
          <DonutBreakdown
            segments={activeCompletion.segments}
            total={activeCompletion.total}
            centerValue={activeCompletion.total > 0 ? `${activeCompletion.rate}%` : '0'}
            centerLabel={
              showingChecklist ? 'verified' : activeCompletion.total > 0 ? 'completed' : 'audits'
            }
            emptyLabel="No audit runs recorded yet"
            chartAriaLabel={
              showingChecklist
                ? `WCAG 2.2 checklist completion chart: ${checklistBreakdown.rate}% verified`
                : `WCAG audit run completion chart: ${auditRunBreakdown.rate}% completed across ${auditRunBreakdown.total} runs`
            }
            unit={showingChecklist ? 'criteria' : 'audits'}
          />
        )}
      </section>

      <section
        aria-labelledby="remediation-status-chart-heading"
        className="rounded-lg border border-slate-200 bg-white p-5 space-y-4"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3
              id="remediation-status-chart-heading"
              className="text-sm font-semibold text-slate-900"
            >
              Remediation status
            </h3>
            <p className="mt-0.5 text-xs text-slate-600 tabular-nums">
              {loading
                ? 'Loading finding triage status...'
                : remediationBreakdown.total > 0
                  ? `${remediationBreakdown.total} tracked ${
                      remediationBreakdown.total === 1 ? 'finding' : 'findings'
                    } across workflow states`
                  : 'Run an audit to track finding remediation'}
            </p>
          </div>

          <Link
            to="/findings"
            className="text-xs font-medium text-sky-700 hover:text-sky-900 whitespace-nowrap shrink-0"
          >
            Triage findings
          </Link>
        </div>

        {loading ? (
          <ChartSkeleton />
        ) : (
          <DonutBreakdown
            segments={remediationBreakdown.segments}
            total={remediationBreakdown.total}
            centerValue={remediationBreakdown.total > 0 ? `${remediationBreakdown.rate}%` : '0'}
            centerLabel={remediationBreakdown.total > 0 ? 'closed' : 'findings'}
            emptyLabel="No findings recorded yet"
            chartAriaLabel={`Finding remediation status chart: ${remediationBreakdown.rate}% closed across ${remediationBreakdown.total} findings`}
            unit="findings"
          />
        )}
      </section>
    </div>
  );
}
