import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, LogOut, Trash2 } from 'lucide-react';
import { useAuth } from '../../app/providers/AuthContext';
import { authApi, usersApi } from '../../services/apiClient';
import {
  ErrorBanner,
  LoadingRows,
  StatusIndicator,
  formatDateTime,
} from '../../components/DataStates';

export function AccountPage() {
  const { user, refreshProfile, logout, announce } = useAuth();

  const [fullName, setFullName] = useState(user?.full_name || '');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileNotice, setProfileNotice] = useState(null);

  const [verifyToken, setVerifyToken] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [resending, setResending] = useState(false);

  const [sessions, setSessions] = useState([]);
  const [loadingSessions, setLoadingSessions] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    setFullName(user?.full_name || '');
  }, [user]);

  const loadSessions = useCallback(async () => {
    setLoadingSessions(true);
    try {
      const list = await authApi.listSessions();
      setSessions(Array.isArray(list) ? list : []);
    } catch (err) {
      setError(err);
    } finally {
      setLoadingSessions(false);
    }
  }, []);

  useEffect(() => {
    loadSessions();
  }, [loadSessions]);

  async function handleSaveProfile(event) {
    event.preventDefault();
    setError(null);
    setProfileNotice(null);
    setSavingProfile(true);
    try {
      await usersApi.updateMe({ full_name: fullName.trim() });
      await refreshProfile();
      setProfileNotice('Profile updated.');
      announce('Profile updated.');
    } catch (err) {
      setError(err);
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleResendVerification() {
    setError(null);
    setProfileNotice(null);
    setResending(true);
    try {
      const res = await authApi.resendVerification();
      setProfileNotice(res.message);
    } catch (err) {
      setError(err);
    } finally {
      setResending(false);
    }
  }

  async function handleVerifyToken(event) {
    event.preventDefault();
    setError(null);
    setProfileNotice(null);
    setVerifying(true);
    try {
      const res = await authApi.verifyEmail(verifyToken.trim());
      await refreshProfile();
      setVerifyToken('');
      setProfileNotice(res.message);
      announce('Email verified.');
    } catch (err) {
      setError(err);
    } finally {
      setVerifying(false);
    }
  }

  async function handleRevokeSession(sessionId) {
    setError(null);
    try {
      await authApi.revokeSession(sessionId);
      announce('Session revoked.');
      await loadSessions();
    } catch (err) {
      setError(err);
    }
  }

  return (
    <div className="space-y-8 max-w-4xl">
      <div>
        <h2 className="text-xl font-semibold text-slate-900">Account &amp; Sessions</h2>
        <p className="mt-1 text-sm text-slate-600">
          Update your user profile, verify your email address, and manage active refresh-token
          sessions.
        </p>
      </div>

      <ErrorBanner error={error} onDismiss={() => setError(null)} />

      {profileNotice && (
        <div
          role="status"
          className="flex items-center gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
          <span>{profileNotice}</span>
        </div>
      )}

      <div className="grid md:grid-cols-2 gap-6">
        <section className="rounded-lg border border-slate-200 bg-white p-6">
          <h3 className="text-sm font-semibold text-slate-900">User profile</h3>
          <form onSubmit={handleSaveProfile} className="mt-4 space-y-4">
            <div>
              <label htmlFor="account-email" className="block text-xs font-medium text-slate-700">
                Email address
              </label>
              <input
                id="account-email"
                type="email"
                disabled
                placeholder="name@company.com"
                value={user?.email || ''}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-600 placeholder:text-slate-400"
              />
            </div>

            <div>
              <label
                htmlFor="account-full-name"
                className="block text-xs font-medium text-slate-700"
              >
                Full name
              </label>
              <input
                id="account-full-name"
                type="text"
                required
                minLength={1}
                maxLength={200}
                placeholder="Ada Lovelace"
                value={fullName}
                onChange={(event) => setFullName(event.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400"
              />
            </div>

            <button
              type="submit"
              disabled={savingProfile}
              className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
            >
              {savingProfile ? 'Saving...' : 'Save Profile'}
            </button>
          </form>
        </section>

        <section className="rounded-lg border border-slate-200 bg-white p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-slate-900">Email verification</h3>
            <StatusIndicator
              label={user?.is_email_verified ? 'Verified' : 'Unverified'}
              tone={user?.is_email_verified ? 'success' : 'warning'}
            />
          </div>

          {user?.is_email_verified ? (
            <p className="text-sm text-slate-600">Your email address is verified and active.</p>
          ) : (
            <>
              <p className="text-xs text-slate-600 leading-relaxed">
                Request a verification link or paste the single-use verification token below.
              </p>
              <button
                type="button"
                disabled={resending}
                onClick={handleResendVerification}
                className="rounded-lg border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                {resending ? 'Sending...' : 'Resend Verification Email'}
              </button>
              <form
                onSubmit={handleVerifyToken}
                className="space-y-3 pt-2 border-t border-slate-100"
              >
                <div>
                  <label
                    htmlFor="account-verify-token"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Verification token
                  </label>
                  <input
                    id="account-verify-token"
                    type="text"
                    required
                    minLength={16}
                    maxLength={512}
                    value={verifyToken}
                    onChange={(event) => setVerifyToken(event.target.value)}
                    placeholder="Paste verification token"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
                  />
                </div>
                <button
                  type="submit"
                  disabled={verifying}
                  className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50"
                >
                  {verifying ? 'Verifying...' : 'Confirm Verification'}
                </button>
              </form>
            </>
          )}
        </section>
      </div>

      <section className="rounded-lg border border-slate-200 bg-white overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 px-5 py-4">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">Active sessions</h3>
            <p className="text-xs text-slate-500">
              Refresh-token sessions issued for your account.
            </p>
          </div>
          <button
            type="button"
            onClick={() => logout({ allSessions: true })}
            className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-medium text-red-800 hover:bg-red-100 whitespace-nowrap"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Sign out all sessions</span>
          </button>
        </div>

        {loadingSessions ? (
          <LoadingRows rows={3} columns={4} />
        ) : sessions.length === 0 ? (
          <p className="px-5 py-8 text-center text-sm text-slate-500">
            No active refresh-token sessions found.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                <tr>
                  <th className="px-5 py-3">User Agent</th>
                  <th className="px-5 py-3">IP Address</th>
                  <th className="px-5 py-3">Created</th>
                  <th className="px-5 py-3">Expires</th>
                  <th className="px-5 py-3 text-right">Revoke</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {sessions.map((session) => (
                  <tr key={session.id}>
                    <td className="px-5 py-3.5 text-xs text-slate-700 max-w-xs truncate">
                      {session.user_agent || 'Unknown client'}
                    </td>
                    <td className="px-5 py-3.5 font-mono text-xs text-slate-600">
                      {session.ip_address || '—'}
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-500 tabular-nums whitespace-nowrap">
                      {formatDateTime(session.created_at)}
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-500 tabular-nums whitespace-nowrap">
                      {formatDateTime(session.expires_at)}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => handleRevokeSession(session.id)}
                        aria-label={`Revoke session ${session.id}`}
                        title="Revoke session"
                        className="rounded-md p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-700"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
