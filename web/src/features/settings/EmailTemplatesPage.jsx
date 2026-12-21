import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, Eye, Mail, RotateCcw, Save, Send, X } from 'lucide-react';
import { useAuth } from '../../app/providers/AuthContext';
import { emailTemplatesApi } from '../../services/apiClient';
import { PERMISSIONS } from '../../services/constants';
import {
  EmptyState,
  ErrorBanner,
  LoadingRows,
  StatusIndicator,
  formatDateTime,
} from '../../components/DataStates';
import { Modal } from '../../components/Modal';

const DELIVERY_STATUS_TONES = {
  sent: 'success',
  queued_local: 'info',
  failed: 'danger',
};

const DELIVERY_STATUS_LABELS = {
  sent: 'Sent via SMTP',
  queued_local: 'Recorded locally',
  failed: 'Failed',
};

const TEMPLATE_LABELS = {
  login_alert: 'Login Security Alert',
  email_verification: 'Email Verification',
  password_reset: 'Password Recovery',
  password_changed: 'Password Changed Confirmation',
  organization_invitation: 'Organization Invitation',
};

export function EmailTemplatesPage() {
  const { activeOrgId, activeOrganization, can, user, announce } = useAuth();
  const canRead = can(PERMISSIONS.EMAIL_TEMPLATE_READ);
  const canManage = can(PERMISSIONS.EMAIL_TEMPLATE_MANAGE);

  const [templates, setTemplates] = useState([]);
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingLogs, setLoadingLogs] = useState(true);
  const [backendUnavailable, setBackendUnavailable] = useState(false);
  const [error, setError] = useState(null);

  const [selectedKey, setSelectedKey] = useState('login_alert');
  const [subject, setSubject] = useState('');
  const [htmlBody, setHtmlBody] = useState('');
  const [textBody, setTextBody] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [activeField, setActiveField] = useState('html_body');

  const [viewMode, setViewMode] = useState('edit');
  const [previewData, setPreviewData] = useState(null);
  const [previewBusy, setPreviewBusy] = useState(false);

  const [saving, setSaving] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [testEmail, setTestEmail] = useState(user?.email || '');
  const [sendingTest, setSendingTest] = useState(false);

  const [toastMessage, setToastMessage] = useState(null);
  const toastTimerRef = useRef(null);

  const [inspectLog, setInspectLog] = useState(null);

  const selectedTemplate = useMemo(
    () => templates.find((item) => item.template_key === selectedKey) || templates[0] || null,
    [templates, selectedKey]
  );

  const showToast = useCallback((message) => {
    setToastMessage(message);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
      toastTimerRef.current = null;
    }, 4000);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const syncDraftFromTemplate = useCallback((tpl) => {
    if (!tpl) return;
    setSubject(tpl.subject || '');
    setHtmlBody(tpl.html_body || '');
    setTextBody(tpl.text_body || '');
    setIsActive(Boolean(tpl.is_active));
    setPreviewData(null);
  }, []);

  const loadData = useCallback(async () => {
    if (!activeOrgId || !canRead) {
      setTemplates([]);
      setLogs([]);
      setLoading(false);
      setLoadingLogs(false);
      return;
    }

    setLoading(true);
    setLoadingLogs(true);
    setError(null);
    setBackendUnavailable(false);

    try {
      const [tplRes, logsRes] = await Promise.all([
        emailTemplatesApi.list(),
        emailTemplatesApi.listLogs({ page: 1, page_size: 15 }),
      ]);
      const list = Array.isArray(tplRes) ? tplRes : [];
      setTemplates(list);
      setLogs(Array.isArray(logsRes?.items) ? logsRes.items : []);

      const initial = list.find((item) => item.template_key === selectedKey) || list[0];
      if (initial) {
        setSelectedKey(initial.template_key);
        syncDraftFromTemplate(initial);
      }
    } catch (err) {
      if (err?.status === 404 || err?.code === 'HTTP_404') {
        setBackendUnavailable(true);
      } else {
        setError(err);
      }
    } finally {
      setLoading(false);
      setLoadingLogs(false);
    }
  }, [activeOrgId, canRead, selectedKey, syncDraftFromTemplate]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (!testEmail && user?.email) {
      setTestEmail(user.email);
    }
  }, [testEmail, user?.email]);

  function handleSelectTemplate(tpl) {
    setSelectedKey(tpl.template_key);
    syncDraftFromTemplate(tpl);
    setViewMode('edit');
  }

  function insertVariable(variableName) {
    const token = `{{${variableName}}}`;
    if (activeField === 'subject') {
      setSubject((prev) => `${prev}${prev && !prev.endsWith(' ') ? ' ' : ''}${token}`);
    } else if (activeField === 'text_body') {
      setTextBody((prev) => `${prev}${token}`);
    } else {
      setHtmlBody((prev) => `${prev}${token}`);
    }
  }

  async function handleSaveTemplate(event) {
    event.preventDefault();
    if (!selectedTemplate || !canManage || saving) return;
    setError(null);
    setSaving(true);
    try {
      const updated = await emailTemplatesApi.update(selectedTemplate.template_key, {
        subject: subject.trim(),
        html_body: htmlBody,
        text_body: textBody,
        is_active: isActive,
      });
      setTemplates((prev) =>
        prev.map((item) => (item.template_key === updated.template_key ? updated : item))
      );
      syncDraftFromTemplate(updated);
      const msg = `${updated.name} template saved.`;
      showToast(msg);
      announce(msg);
    } catch (err) {
      setError(err);
    } finally {
      setSaving(false);
    }
  }

  async function handleResetTemplate() {
    if (!selectedTemplate || !canManage || resetting) return;
    setError(null);
    setResetting(true);
    try {
      const reset = await emailTemplatesApi.reset(selectedTemplate.template_key);
      setTemplates((prev) =>
        prev.map((item) => (item.template_key === reset.template_key ? reset : item))
      );
      syncDraftFromTemplate(reset);
      const msg = `${reset.name} reset to built-in default.`;
      showToast(msg);
      announce(msg);
    } catch (err) {
      setError(err);
    } finally {
      setResetting(false);
    }
  }

  async function handleOpenPreview() {
    if (!selectedTemplate) return;
    setViewMode('preview');
    setPreviewBusy(true);
    setError(null);
    try {
      const rendered = await emailTemplatesApi.preview(selectedTemplate.template_key, {
        subject: subject.trim() || selectedTemplate.subject,
        html_body: htmlBody || selectedTemplate.html_body,
        text_body: textBody || selectedTemplate.text_body,
      });
      setPreviewData(rendered);
    } catch (err) {
      setError(err);
    } finally {
      setPreviewBusy(false);
    }
  }

  async function handleSendTestEmail(event) {
    event.preventDefault();
    if (!selectedTemplate || !canManage || sendingTest || !testEmail.trim()) return;
    setError(null);
    setSendingTest(true);
    try {
      const res = await emailTemplatesApi.sendTest(selectedTemplate.template_key, testEmail.trim());
      const msg = res?.message || `Test email sent to ${testEmail.trim()}.`;
      showToast(msg);
      announce(msg);
      const logsRes = await emailTemplatesApi.listLogs({ page: 1, page_size: 15 });
      setLogs(Array.isArray(logsRes?.items) ? logsRes.items : []);
    } catch (err) {
      setError(err);
    } finally {
      setSendingTest(false);
    }
  }

  if (!activeOrganization) {
    return (
      <EmptyState
        icon={Mail}
        title="No organization selected"
        description="Select or create an organization in the sidebar to customize authentication and workspace email templates."
      />
    );
  }

  if (!canRead) {
    return (
      <EmptyState
        icon={Mail}
        title="Owner or Admin role required"
        description="Viewing and editing organization email templates requires owner or administrator permissions."
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">
            Email Notifications &amp; Templates
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Customize templates for login security alerts, password recovery, email verification,
            and workspace invitations for{' '}
            <span className="font-medium text-slate-900">{activeOrganization.name}</span>.
          </p>
        </div>
      </div>

      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 flex items-center gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-950 shadow-lg"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
          <span>{toastMessage}</span>
          <button
            type="button"
            onClick={() => setToastMessage(null)}
            aria-label="Dismiss notification"
            className="ml-1 rounded p-0.5 text-emerald-800 hover:bg-emerald-100"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      <ErrorBanner error={error} onDismiss={() => setError(null)} />

      {backendUnavailable ? (
        <section className="rounded-lg border border-amber-200 bg-amber-50 px-5 py-4 text-sm text-amber-950">
          <p className="font-semibold">Backend email template endpoints are not available</p>
          <p className="mt-1 text-xs text-amber-900 leading-relaxed">
            Apply migration <code className="font-mono">0005_email_templates_and_logs</code> and
            start the FastAPI backend to edit email templates and inspect delivery logs.
          </p>
        </section>
      ) : loading ? (
        <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
          <LoadingRows rows={5} columns={3} />
        </div>
      ) : (
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          {/* Template list */}
          <div
            role="listbox"
            aria-label="Email templates"
            className="lg:col-span-4 rounded-lg border border-slate-200 bg-white divide-y divide-slate-100 overflow-hidden"
          >
            {templates.map((tpl) => {
              const selected = selectedTemplate?.template_key === tpl.template_key;
              return (
                <button
                  key={tpl.template_key}
                  type="button"
                  role="option"
                  aria-selected={selected}
                  onClick={() => handleSelectTemplate(tpl)}
                  className={`w-full text-left px-4 py-3.5 transition-colors ${
                    selected
                      ? 'bg-slate-900 text-white'
                      : 'bg-white text-slate-900 hover:bg-slate-50'
                  }`}
                >
                  <p className="text-sm font-semibold">{tpl.name}</p>
                  <p className={`mt-0.5 text-xs ${selected ? 'text-slate-300' : 'text-slate-500'}`}>
                    {tpl.is_customized ? 'Edited template' : 'Built-in default'}
                    {' · '}
                    <span className="font-mono">{tpl.template_key}</span>
                  </p>
                </button>
              );
            })}
          </div>

          {/* Template editor + preview */}
          {selectedTemplate && (
            <div className="lg:col-span-8 space-y-5">
              <section className="rounded-lg border border-slate-200 bg-white p-5 space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
                  <div>
                    <h3 className="text-base font-semibold text-slate-900">
                      {selectedTemplate.name}
                    </h3>
                    <p className="mt-0.5 text-xs text-slate-600">{selectedTemplate.description}</p>
                  </div>

                  <div
                    className="inline-flex items-center gap-1 rounded-lg bg-slate-100 p-1"
                    role="group"
                    aria-label="Template view mode"
                  >
                    <button
                      type="button"
                      onClick={() => setViewMode('edit')}
                      className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                        viewMode === 'edit'
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-700 hover:text-slate-900'
                      }`}
                    >
                      Edit Template
                    </button>
                    <button
                      type="button"
                      onClick={handleOpenPreview}
                      className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                        viewMode === 'preview'
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-700 hover:text-slate-900'
                      }`}
                    >
                      <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Preview</span>
                    </button>
                  </div>
                </div>

                {viewMode === 'edit' ? (
                  <form onSubmit={handleSaveTemplate} className="space-y-4">
                    <div>
                      <label
                        htmlFor="email-template-subject"
                        className="block text-xs font-medium text-slate-700"
                      >
                        Email subject
                      </label>
                      <input
                        id="email-template-subject"
                        type="text"
                        required
                        maxLength={250}
                        disabled={!canManage}
                        placeholder="e.g. New sign-in to your {{app_name}} account"
                        value={subject}
                        onFocus={() => setActiveField('subject')}
                        onChange={(event) => setSubject(event.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-600 focus:outline-none disabled:bg-slate-50"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <p className="text-xs font-medium text-slate-700">
                        Available variables (click to insert into {activeField.replace('_', ' ')})
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {(selectedTemplate.variables || []).map((variable) => (
                          <button
                            key={variable}
                            type="button"
                            disabled={!canManage}
                            onClick={() => insertVariable(variable)}
                            className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 font-mono text-xs text-slate-800 hover:bg-slate-100 disabled:opacity-50"
                          >
                            {`{{${variable}}}`}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="email-template-html"
                        className="block text-xs font-medium text-slate-700"
                      >
                        HTML template body
                      </label>
                      <textarea
                        id="email-template-html"
                        rows={10}
                        required
                        disabled={!canManage}
                        placeholder="<p>Hello {{full_name}}, ...</p>"
                        value={htmlBody}
                        onFocus={() => setActiveField('html_body')}
                        onChange={(event) => setHtmlBody(event.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:border-sky-600 focus:outline-none disabled:bg-slate-50"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="email-template-text"
                        className="block text-xs font-medium text-slate-700"
                      >
                        Plain-text fallback body
                      </label>
                      <textarea
                        id="email-template-text"
                        rows={5}
                        required
                        disabled={!canManage}
                        placeholder="Hello {{full_name}}, open {{action_url}} to continue."
                        value={textBody}
                        onFocus={() => setActiveField('text_body')}
                        onChange={(event) => setTextBody(event.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:border-sky-600 focus:outline-none disabled:bg-slate-50"
                      />
                    </div>

                    <label className="flex items-center gap-2.5 text-xs font-medium text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        disabled={!canManage}
                        checked={isActive}
                        onChange={(event) => setIsActive(event.target.checked)}
                        className="h-4 w-4 rounded border-slate-300 text-slate-900"
                      />
                      <span>Use this edited template for outgoing workspace emails</span>
                    </label>

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
                      <div>
                        {selectedTemplate.is_customized && canManage && (
                          <button
                            type="button"
                            disabled={resetting}
                            onClick={handleResetTemplate}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                          >
                            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>{resetting ? 'Resetting...' : 'Reset to Default'}</span>
                          </button>
                        )}
                      </div>

                      {canManage && (
                        <button
                          type="submit"
                          disabled={saving}
                          className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
                        >
                          <Save className="h-4 w-4" aria-hidden="true" />
                          <span>{saving ? 'Saving...' : 'Save Template'}</span>
                        </button>
                      )}
                    </div>
                  </form>
                ) : (
                  <div className="space-y-4">
                    {previewBusy ? (
                      <LoadingRows rows={4} columns={1} />
                    ) : previewData ? (
                      <>
                        <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-xs">
                          <p className="text-slate-500">Rendered subject</p>
                          <p className="mt-1 text-sm font-semibold text-slate-900">
                            {previewData.subject}
                          </p>
                        </div>

                        <div className="rounded-lg border border-slate-200 overflow-hidden bg-slate-50">
                          <iframe
                            title="Sanitized HTML email preview"
                            sandbox=""
                            srcDoc={previewData.html_body}
                            className="w-full h-96 bg-white border-0"
                          />
                        </div>

                        <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                          <p className="text-xs font-medium text-slate-700">Plain-text version</p>
                          <pre className="mt-2 whitespace-pre-wrap font-mono text-xs text-slate-800">
                            {previewData.text_body}
                          </pre>
                        </div>
                      </>
                    ) : null}
                  </div>
                )}

                {canManage && (
                  <form
                    onSubmit={handleSendTestEmail}
                    className="pt-4 border-t border-slate-100 flex flex-wrap items-end gap-3"
                  >
                    <div className="flex-1 min-w-[220px]">
                      <label
                        htmlFor="test-email-recipient"
                        className="block text-xs font-medium text-slate-700"
                      >
                        Send test email
                      </label>
                      <input
                        id="test-email-recipient"
                        type="email"
                        required
                        placeholder="qa-team@company.com"
                        value={testEmail}
                        onChange={(event) => setTestEmail(event.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-600 focus:outline-none"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={sendingTest}
                      className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap"
                    >
                      <Send className="h-4 w-4" aria-hidden="true" />
                      <span>{sendingTest ? 'Sending...' : 'Send Test'}</span>
                    </button>
                  </form>
                )}
              </section>
            </div>
          )}
        </div>
      )}

      {/* Delivery log */}
      {!backendUnavailable && (
        <section className="rounded-lg border border-slate-200 bg-white overflow-hidden">
          <div className="border-b border-slate-200 px-5 py-4">
            <h3 className="text-sm font-semibold text-slate-900">Recent Email Activity</h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Audit log of login alerts, verification links, password recovery notices, and test
              dispatches (sensitive tokens are automatically redacted).
            </p>
          </div>

          {loadingLogs ? (
            <LoadingRows rows={3} columns={5} />
          ) : logs.length === 0 ? (
            <p className="px-5 py-8 text-center text-sm text-slate-500">
              No email dispatches recorded for this organization yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                  <tr>
                    <th className="px-5 py-3">Template</th>
                    <th className="px-5 py-3">Recipient</th>
                    <th className="px-5 py-3">Subject</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3">Dispatched</th>
                    <th className="px-5 py-3 text-right">Preview</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {logs.map((entry) => (
                    <tr key={entry.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3.5 text-xs font-medium text-slate-900 whitespace-nowrap">
                        {TEMPLATE_LABELS[entry.template_key] || entry.template_key}
                      </td>
                      <td className="px-5 py-3.5 text-xs text-slate-700 font-mono">
                        {entry.recipient_email}
                      </td>
                      <td className="px-5 py-3.5 text-xs text-slate-700 max-w-xs truncate">
                        {entry.subject}
                      </td>
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        <StatusIndicator
                          label={DELIVERY_STATUS_LABELS[entry.status] || entry.status}
                          tone={DELIVERY_STATUS_TONES[entry.status] || 'neutral'}
                        />
                      </td>
                      <td className="px-5 py-3.5 text-xs text-slate-500 tabular-nums whitespace-nowrap">
                        {formatDateTime(entry.created_at)}
                      </td>
                      <td className="px-5 py-3.5 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setInspectLog(entry)}
                          className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                          Inspect
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      <Modal
        open={Boolean(inspectLog)}
        onClose={() => setInspectLog(null)}
        title={inspectLog?.subject || 'Email dispatch preview'}
        subtitle={
          inspectLog
            ? `To: ${inspectLog.recipient_email} · ${formatDateTime(inspectLog.created_at)}`
            : ''
        }
      >
        <div className="space-y-3">
          {inspectLog?.error_message && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-900">
              Delivery error: {inspectLog.error_message}
            </div>
          )}
          <pre className="whitespace-pre-wrap rounded-lg border border-slate-200 bg-slate-50 p-3.5 font-mono text-xs text-slate-800 max-h-80 overflow-y-auto">
            {inspectLog?.preview_text || ''}
          </pre>
        </div>
      </Modal>
    </div>
  );
}
