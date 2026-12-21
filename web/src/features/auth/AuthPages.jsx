import { useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import {
  CheckCircle2,
  Circle,
  Eye,
  EyeOff,
  Lock,
  RefreshCw,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../../app/providers/AuthContext';
import { authApi, healthApi } from '../../services/apiClient';
import { ENV } from '../../services/env';
import { ErrorBanner } from '../../components/DataStates';
import {
  getPasswordRuleChecks,
  validateEmail,
  validatePasswordStrength,
} from '../../utils/validators';

function inputBorderClass(tone = 'neutral') {
  if (tone === 'valid') {
    return 'border-emerald-600 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20';
  }
  if (tone === 'invalid') {
    return 'border-red-600 focus:border-red-600 focus:ring-2 focus:ring-red-600/20';
  }
  return 'border-slate-300 focus:border-sky-600';
}

function PasswordInput({
  id,
  value,
  onChange,
  placeholder,
  autoComplete,
  ariaDescribedBy,
  ariaInvalid = false,
  tone = 'neutral',
}) {
  const [visible, setVisible] = useState(false);

  return (
    <div className="relative mt-1.5">
      <input
        id={id}
        type={visible ? 'text' : 'password'}
        required
        autoComplete={autoComplete}
        placeholder={placeholder}
        aria-invalid={ariaInvalid}
        aria-describedby={ariaDescribedBy}
        value={value}
        onChange={onChange}
        className={`w-full rounded-lg border px-3 py-2 pr-10 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:outline-none ${inputBorderClass(
          tone
        )}`}
      />
      <button
        type="button"
        onClick={() => setVisible((prev) => !prev)}
        aria-label={visible ? 'Hide characters' : 'Show characters'}
        aria-pressed={visible}
        className="absolute inset-y-0 right-1.5 my-auto flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-800 transition-colors"
      >
        {visible ? (
          <EyeOff className="h-4 w-4" aria-hidden="true" />
        ) : (
          <Eye className="h-4 w-4" aria-hidden="true" />
        )}
      </button>
    </div>
  );
}

function PasswordRequirements({ id, rules, hasInput, showErrors }) {
  const showFeedback = hasInput || showErrors;
  const allPassed = rules.length > 0 && rules.every((rule) => rule.passed);

  return (
    <div
      id={id}
      className={`mt-2.5 rounded-lg border px-3.5 py-2.5 text-xs transition-colors ${
        !showFeedback
          ? 'border-slate-200 bg-slate-50 text-slate-600'
          : allPassed
            ? 'border-emerald-200 bg-emerald-50/70 text-emerald-900'
            : 'border-red-200 bg-red-50/70 text-red-900'
      }`}
    >
      <p className="flex items-center gap-1.5 font-medium" aria-live="polite">
        {!showFeedback ? (
          <span>Password rules</span>
        ) : allPassed ? (
          <>
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-700" aria-hidden="true" />
            <span className="text-emerald-800">Strong password — all rules met</span>
          </>
        ) : (
          <>
            <XCircle className="h-3.5 w-3.5 shrink-0 text-red-700" aria-hidden="true" />
            <span className="text-red-800">Complete all rules below to continue</span>
          </>
        )}
      </p>

      <ul className="mt-2 space-y-1.5">
        {rules.map((rule) => {
          const passed = rule.passed;
          const toneClass = passed
            ? 'text-emerald-700 font-medium'
            : showFeedback
              ? 'text-red-700 font-medium'
              : 'text-slate-600';

          return (
            <li key={rule.id} className={`flex items-center gap-2 ${toneClass}`}>
              {passed ? (
                <CheckCircle2
                  className="h-3.5 w-3.5 shrink-0 text-emerald-700"
                  aria-hidden="true"
                />
              ) : showFeedback ? (
                <XCircle className="h-3.5 w-3.5 shrink-0 text-red-700" aria-hidden="true" />
              ) : (
                <Circle className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
              )}
              <span>{rule.label}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function AuthLayout({ title, subtitle, footerLinks, children }) {
  const location = useLocation();
  const [healthState, setHealthState] = useState(null);
  const [healthBusy, setHealthBusy] = useState(false);

  async function checkBackendHealth() {
    setHealthBusy(true);
    try {
      const ready = await healthApi.ready();
      setHealthState({ ok: true, data: ready });
    } catch (err) {
      setHealthState({
        ok: false,
        message: err?.message || 'Unable to reach FastAPI backend.',
      });
    } finally {
      setHealthBusy(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col lg:flex-row">
      <aside className="lg:w-[42%] bg-slate-900 text-slate-100 px-8 py-10 lg:px-14 lg:py-14 flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between gap-4">
            <Link to="/" className="text-xl font-bold tracking-tight text-white">
              {ENV.appName}
            </Link>
            <button
              type="button"
              onClick={checkBackendHealth}
              disabled={healthBusy}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700 transition-colors whitespace-nowrap"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${healthBusy ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>{healthBusy ? 'Checking API...' : 'Check API Status'}</span>
            </button>
          </div>

          {healthState && (
            <div
              role="status"
              className="mt-4 rounded-lg border border-slate-700 bg-slate-800/80 px-3.5 py-2.5 text-xs"
            >
              {healthState.ok ? (
                <p className="text-emerald-300 font-mono">
                  API: {healthState.data.status} · DB: {healthState.data.database} · Redis:{' '}
                  {healthState.data.redis}
                </p>
              ) : (
                <p className="text-amber-300">{healthState.message}</p>
              )}
            </div>
          )}

          <div className="mt-12 max-w-md space-y-4">
            <p className="text-xs font-semibold text-sky-400">
              Make every digital experience accessible.
            </p>
            <h1 className="text-3xl font-semibold tracking-tight text-white leading-tight [text-wrap:balance]">
              Authorized accessibility audits with evidence-backed remediation.
            </h1>
            <p className="text-sm text-slate-300 leading-relaxed">
              Manage organizations, enforce SSRF-validated crawl policies, confirm target ownership,
              and triage normalized WCAG 2.2 AA findings.
            </p>
          </div>

          <ul className="mt-10 grid gap-5 max-w-md border-t border-slate-800 pt-8 text-sm">
            <li className="flex items-start gap-3">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-sky-400" aria-hidden="true" />
              <div>
                <p className="font-medium text-white">Explicit target authorization</p>
                <p className="mt-0.5 text-xs text-slate-400">
                  Every website requires confirmed authorization and bounded crawl limits before
                  audits can start.
                </p>
              </div>
            </li>
            <li className="flex items-start gap-3">
              <Lock className="mt-0.5 h-4 w-4 shrink-0 text-sky-400" aria-hidden="true" />
              <div>
                <p className="font-medium text-white">Multi-tenant organization scoping</p>
                <p className="mt-0.5 text-xs text-slate-400">
                  Role-based permissions and rotating refresh tokens protect workspace data and
                  audit evidence.
                </p>
              </div>
            </li>
          </ul>
        </div>

        <p className="mt-12 text-xs text-slate-400 max-w-md leading-relaxed">
          Automated scans identify common WCAG 2.2 Level A and AA rule failures, but do not prove
          full accessibility or legal compliance without manual expert review.
        </p>
      </aside>

      <main className="flex-1 flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-8">
          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 mb-6">
            <Link
              to="/login"
              aria-current={location.pathname === '/login' ? 'page' : undefined}
              className={`flex-1 text-center rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                location.pathname === '/login'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-700 hover:text-slate-900'
              }`}
            >
              Sign in
            </Link>
            <Link
              to="/register"
              aria-current={location.pathname === '/register' ? 'page' : undefined}
              className={`flex-1 text-center rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                location.pathname === '/register'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-700 hover:text-slate-900'
              }`}
            >
              Create account
            </Link>
          </div>

          <h2 className="text-xl font-semibold text-slate-900">{title}</h2>
          <p className="mt-1 text-sm text-slate-600">{subtitle}</p>

          <div className="mt-6">{children}</div>

          {footerLinks && (
            <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4 text-xs text-slate-600">
              {footerLinks}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fieldError, setFieldError] = useState(null);
  const [passwordError, setPasswordError] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    if (busy) return;
    const emailErr = validateEmail(email);
    if (emailErr) {
      setFieldError(emailErr);
      return;
    }
    setFieldError(null);
    if (!password) {
      setPasswordError('Password is required.');
      return;
    }
    setPasswordError(null);
    setError(null);
    setBusy(true);
    try {
      await login({ email: email.trim(), password });
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout
      title="Sign in to AccessPilot"
      subtitle="Authenticate with your workspace email and password."
      footerLinks={
        <>
          <Link to="/forgot-password" className="hover:text-slate-900 underline underline-offset-4">
            Forgot password?
          </Link>
          <Link to="/verify-email" className="hover:text-slate-900 underline underline-offset-4">
            Verify email token
          </Link>
          <Link to="/" className="hover:text-slate-900 underline underline-offset-4">
            Back to home
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <ErrorBanner error={error} onDismiss={() => setError(null)} />
        <div>
          <label htmlFor="login-email" className="block text-sm font-medium text-slate-700">
            Email address
          </label>
          <input
            id="login-email"
            type="email"
            required
            autoComplete="email"
            placeholder="name@company.com"
            aria-invalid={Boolean(fieldError)}
            aria-describedby={fieldError ? 'login-email-error' : undefined}
            value={email}
            onChange={(event) => {
              setEmail(event.target.value);
              if (fieldError) setFieldError(null);
            }}
            className={`mt-1.5 w-full rounded-lg border px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none ${inputBorderClass(
              fieldError ? 'invalid' : 'neutral'
            )}`}
          />
          {fieldError && (
            <p id="login-email-error" className="mt-1 text-xs text-red-700">
              {fieldError}
            </p>
          )}
        </div>

        <div>
          <label htmlFor="login-password" className="block text-sm font-medium text-slate-700">
            Password
          </label>
          <PasswordInput
            id="login-password"
            value={password}
            onChange={(event) => {
              setPassword(event.target.value);
              if (passwordError) setPasswordError(null);
            }}
            placeholder="Enter your password"
            autoComplete="current-password"
            ariaInvalid={Boolean(passwordError)}
            ariaDescribedBy={passwordError ? 'login-password-error' : undefined}
            tone={passwordError ? 'invalid' : 'neutral'}
          />
          {passwordError && (
            <p id="login-password-error" className="mt-1 text-xs text-red-700">
              {passwordError}
            </p>
          )}
        </div>

        <button
          type="submit"
          disabled={busy}
          className="w-full rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50 transition-colors"
        >
          {busy ? 'Signing in...' : 'Sign in'}
        </button>
      </form>
    </AuthLayout>
  );
}

export function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [attemptedSubmit, setAttemptedSubmit] = useState(false);
  const [validationError, setValidationError] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  const passwordRules = useMemo(
    () => getPasswordRuleChecks(password, { email, fullName }),
    [password, email, fullName]
  );
  const passwordValid = passwordRules.every((rule) => rule.passed);
  const passwordTone =
    password.length === 0 && !attemptedSubmit ? 'neutral' : passwordValid ? 'valid' : 'invalid';

  async function handleSubmit(event) {
    event.preventDefault();
    if (busy) return;
    setAttemptedSubmit(true);

    if (!fullName.trim()) {
      setValidationError('Full name is required.');
      return;
    }
    const emailErr = validateEmail(email);
    if (emailErr) {
      setValidationError(emailErr);
      return;
    }
    const pwErr = validatePasswordStrength(password, { email, fullName });
    if (pwErr) {
      setValidationError(pwErr);
      return;
    }

    setValidationError(null);
    setError(null);
    setBusy(true);
    try {
      await register({
        full_name: fullName.trim(),
        email: email.trim(),
        password,
      });
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout
      title="Create your account"
      subtitle="Use at least 12 characters with letters, numbers, and no common words."
      footerLinks={
        <>
          <Link to="/login" className="hover:text-slate-900 underline underline-offset-4">
            Already have an account?
          </Link>
          <Link to="/" className="hover:text-slate-900 underline underline-offset-4">
            Back to home
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <ErrorBanner
          error={error || validationError}
          onDismiss={() => {
            setError(null);
            setValidationError(null);
          }}
        />

        <div>
          <label htmlFor="register-name" className="block text-sm font-medium text-slate-700">
            Full name
          </label>
          <input
            id="register-name"
            type="text"
            required
            autoComplete="name"
            placeholder="Ada Lovelace"
            value={fullName}
            onChange={(event) => setFullName(event.target.value)}
            className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-600 focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="register-email" className="block text-sm font-medium text-slate-700">
            Email address
          </label>
          <input
            id="register-email"
            type="email"
            required
            autoComplete="email"
            placeholder="name@company.com"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-600 focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="register-password" className="block text-sm font-medium text-slate-700">
            Password
          </label>
          <PasswordInput
            id="register-password"
            value={password}
            onChange={(event) => {
              setPassword(event.target.value);
              if (validationError) setValidationError(null);
            }}
            placeholder="Create a 12+ character passphrase"
            autoComplete="new-password"
            ariaInvalid={passwordTone === 'invalid'}
            ariaDescribedBy="register-password-rules"
            tone={passwordTone}
          />
          <PasswordRequirements
            id="register-password-rules"
            rules={passwordRules}
            hasInput={password.length > 0}
            showErrors={attemptedSubmit}
          />
        </div>

        <button
          type="submit"
          disabled={busy}
          className="w-full rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50 transition-colors"
        >
          {busy ? 'Creating account...' : 'Create account'}
        </button>
      </form>
    </AuthLayout>
  );
}

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);

  async function handleSubmit(event) {
    event.preventDefault();
    if (busy) return;
    const emailErr = validateEmail(email);
    if (emailErr) {
      setError(emailErr);
      return;
    }
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      const res = await authApi.requestPasswordReset(email.trim());
      setNotice(res.message);
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout
      title="Reset your password"
      subtitle="Request single-use recovery instructions for your account."
      footerLinks={
        <>
          <Link to="/reset-password" className="hover:text-slate-900 underline underline-offset-4">
            Have a reset token?
          </Link>
          <Link to="/login" className="hover:text-slate-900 underline underline-offset-4">
            Back to sign in
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <ErrorBanner error={error} onDismiss={() => setError(null)} />
        {notice && (
          <div
            role="status"
            className="flex items-start gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
            <span>{notice}</span>
          </div>
        )}
        <div>
          <label htmlFor="forgot-email" className="block text-sm font-medium text-slate-700">
            Email address
          </label>
          <input
            id="forgot-email"
            type="email"
            required
            autoComplete="email"
            placeholder="name@company.com"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-600 focus:outline-none"
          />
        </div>
        <button
          type="submit"
          disabled={busy}
          className="w-full rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
        >
          {busy ? 'Sending...' : 'Send recovery instructions'}
        </button>
      </form>
    </AuthLayout>
  );
}

export function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const [token, setToken] = useState(() => searchParams.get('token') || '');
  const [newPassword, setNewPassword] = useState('');
  const [attemptedSubmit, setAttemptedSubmit] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);

  const passwordRules = useMemo(() => getPasswordRuleChecks(newPassword), [newPassword]);
  const passwordValid = passwordRules.every((rule) => rule.passed);
  const passwordTone =
    newPassword.length === 0 && !attemptedSubmit ? 'neutral' : passwordValid ? 'valid' : 'invalid';

  async function handleSubmit(event) {
    event.preventDefault();
    if (busy) return;
    setAttemptedSubmit(true);
    if (token.trim().length < 16) {
      setError('Enter the full recovery token.');
      return;
    }
    const pwErr = validatePasswordStrength(newPassword);
    if (pwErr) {
      setError(pwErr);
      return;
    }
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      const res = await authApi.confirmPasswordReset({
        token: token.trim(),
        new_password: newPassword,
      });
      setNotice(res.message);
      setToken('');
      setNewPassword('');
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout
      title="Confirm password reset"
      subtitle="Provide your recovery token and choose a new password."
      footerLinks={
        <>
          <Link to="/login" className="hover:text-slate-900 underline underline-offset-4">
            Sign in
          </Link>
          <Link to="/forgot-password" className="hover:text-slate-900 underline underline-offset-4">
            Request new token
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <ErrorBanner error={error} onDismiss={() => setError(null)} />
        {notice && (
          <div
            role="status"
            className="flex items-start gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
            <span>{notice}</span>
          </div>
        )}
        <div>
          <label htmlFor="reset-token" className="block text-sm font-medium text-slate-700">
            Recovery token
          </label>
          <input
            id="reset-token"
            type="text"
            required
            placeholder="Paste your single-use recovery token"
            value={token}
            onChange={(event) => setToken(event.target.value)}
            className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:border-sky-600 focus:outline-none"
          />
        </div>
        <div>
          <label htmlFor="reset-password" className="block text-sm font-medium text-slate-700">
            New password
          </label>
          <PasswordInput
            id="reset-password"
            value={newPassword}
            onChange={(event) => setNewPassword(event.target.value)}
            placeholder="Create a 12+ character passphrase"
            autoComplete="new-password"
            ariaInvalid={passwordTone === 'invalid'}
            ariaDescribedBy="reset-password-rules"
            tone={passwordTone}
          />
          <PasswordRequirements
            id="reset-password-rules"
            rules={passwordRules}
            hasInput={newPassword.length > 0}
            showErrors={attemptedSubmit}
          />
        </div>
        <button
          type="submit"
          disabled={busy}
          className="w-full rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
        >
          {busy ? 'Updating...' : 'Update password'}
        </button>
      </form>
    </AuthLayout>
  );
}

export function VerifyEmailPage() {
  const [searchParams] = useSearchParams();
  const [token, setToken] = useState(() => searchParams.get('token') || '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);

  async function handleSubmit(event) {
    event.preventDefault();
    if (busy) return;
    if (token.trim().length < 16) {
      setError('Enter the full verification token.');
      return;
    }
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      const res = await authApi.verifyEmail(token.trim());
      setNotice(res.message);
      setToken('');
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout
      title="Verify email address"
      subtitle="Submit the single-use verification token issued on registration."
      footerLinks={
        <>
          <Link to="/login" className="hover:text-slate-900 underline underline-offset-4">
            Sign in
          </Link>
          <Link to="/" className="hover:text-slate-900 underline underline-offset-4">
            Back to home
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <ErrorBanner error={error} onDismiss={() => setError(null)} />
        {notice && (
          <div
            role="status"
            className="flex items-start gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
            <span>{notice}</span>
          </div>
        )}
        <div>
          <label htmlFor="verify-token" className="block text-sm font-medium text-slate-700">
            Verification token
          </label>
          <input
            id="verify-token"
            type="text"
            required
            placeholder="Paste your email verification token"
            value={token}
            onChange={(event) => setToken(event.target.value)}
            className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:border-sky-600 focus:outline-none"
          />
        </div>
        <button
          type="submit"
          disabled={busy}
          className="w-full rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
        >
          {busy ? 'Verifying...' : 'Verify email'}
        </button>
      </form>
    </AuthLayout>
  );
}
