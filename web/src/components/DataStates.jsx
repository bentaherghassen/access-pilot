import { AlertCircle, CheckCircle2, Clock, Info, ShieldAlert, X, XCircle } from 'lucide-react';

export function formatDateTime(isoString) {
  if (!isoString) return '—';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

const TONE_MAP = {
  success: {
    text: 'text-emerald-700',
    Icon: CheckCircle2,
  },
  warning: {
    text: 'text-amber-700',
    Icon: Clock,
  },
  danger: {
    text: 'text-red-700',
    Icon: XCircle,
  },
  info: {
    text: 'text-sky-700',
    Icon: Info,
  },
  muted: {
    text: 'text-slate-600',
    Icon: ShieldAlert,
  },
};

export function StatusIndicator({ label, tone = 'muted' }) {
  const config = TONE_MAP[tone] || TONE_MAP.muted;
  const Icon = config.Icon;
  return (
    <span
      className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap ${config.text}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}

export function ErrorBanner({ error, onDismiss }) {
  if (!error) return null;
  const message = typeof error === 'string' ? error : error.message || 'Request failed.';
  const code = typeof error === 'object' ? error.code : null;
  const details = typeof error === 'object' && Array.isArray(error.details) ? error.details : [];
  const requestId = typeof error === 'object' ? error.requestId : null;

  return (
    <div
      role="alert"
      className="flex items-start justify-between gap-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900"
    >
      <div className="flex items-start gap-3">
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" aria-hidden="true" />
        <div className="space-y-1">
          <p className="font-medium text-red-900">{message}</p>
          {details.length > 0 && (
            <ul className="list-disc pl-4 text-xs text-red-800 space-y-0.5">
              {details.map((item, idx) => (
                <li key={`${item.field || 'detail'}-${idx}`}>
                  {item.field ? `${item.field}: ` : ''}
                  {item.message}
                </li>
              ))}
            </ul>
          )}
          {(code || requestId) && (
            <p className="text-xs font-mono text-red-700">
              {code ? `Code: ${code}` : ''}
              {code && requestId ? ' · ' : ''}
              {requestId ? `Request ID: ${requestId}` : ''}
            </p>
          )}
        </div>
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss error message"
          className="rounded p-1 text-red-700 hover:bg-red-100 hover:text-red-900 transition-colors"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

export function LoadingRows({ rows = 4, columns = 4 }) {
  return (
    <div
      className="rounded-lg border border-slate-200 bg-white overflow-hidden"
      aria-busy="true"
      aria-label="Loading data"
    >
      <div className="divide-y divide-slate-100">
        {Array.from({ length: rows }).map((_, rowIdx) => (
          <div
            key={rowIdx}
            className="grid gap-4 px-5 py-3.5"
            style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
          >
            {Array.from({ length: columns }).map((__, colIdx) => (
              <div
                key={colIdx}
                className="h-4 rounded bg-slate-100 animate-pulse"
                style={{ width: colIdx === 0 ? '78%' : '55%' }}
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export function EmptyState({ title, description, actionLabel, onAction }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white px-6 py-12 text-center">
      <h3 className="text-base font-semibold text-slate-900">{title}</h3>
      <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-600">{description}</p>
      {actionLabel && onAction && (
        <div className="mt-5">
          <button
            type="button"
            onClick={onAction}
            className="inline-flex items-center justify-center rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
          >
            {actionLabel}
          </button>
        </div>
      )}
    </div>
  );
}

export function PaginationControls({ page, totalPages, total, pageSize, onPageChange }) {
  if (!total || total <= pageSize) return null;
  const start = (page - 1) * pageSize + 1;
  const end = Math.min(page * pageSize, total);

  return (
    <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 bg-white px-5 py-3 text-xs text-slate-600">
      <p className="tabular-nums">
        Showing {start}–{end} of {total}
      </p>
      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          className="rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
        >
          Previous
        </button>
        <span className="px-2 font-mono tabular-nums text-slate-700">
          Page {page} / {totalPages || 1}
        </span>
        <button
          type="button"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
          className="rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
        >
          Next
        </button>
      </div>
    </div>
  );
}
