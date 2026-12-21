import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './app/providers/AuthContext';
import { AppShell } from './components/AppShell';
import { LandingPage } from './features/landing/LandingPage';
import {
  ForgotPasswordPage,
  LoginPage,
  RegisterPage,
  ResetPasswordPage,
  VerifyEmailPage,
} from './features/auth/AuthPages';
import { OverviewPage } from './features/dashboard/OverviewPage';
import { ProjectsPage } from './features/projects/ProjectsPage';
import { WebsitesPage } from './features/websites/WebsitesPage';
import { AuditsPage } from './features/audits/AuditsPage';
import { FindingsPage } from './features/findings/FindingsPage';
import { ReportsPage } from './features/reports/ReportsPage';
import { SettingsPage } from './features/settings/SettingsPage';
import { ENV } from './services/env';

function SessionGateFallback() {
  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
      <div className="text-center space-y-2" role="status" aria-live="polite">
        <p className="text-base font-semibold text-slate-900">{ENV.appName}</p>
        <p className="text-sm text-slate-500">Restoring session...</p>
      </div>
    </div>
  );
}

function RequireAuth({ children }) {
  const { isAuthenticated, bootstrapping } = useAuth();
  if (bootstrapping) {
    return <SessionGateFallback />;
  }
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }
  return children;
}

function PublicOnlyAuth({ children }) {
  const { isAuthenticated, bootstrapping } = useAuth();
  if (bootstrapping) {
    return <SessionGateFallback />;
  }
  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }
  return children;
}

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route
        path="/login"
        element={
          <PublicOnlyAuth>
            <LoginPage />
          </PublicOnlyAuth>
        }
      />
      <Route
        path="/register"
        element={
          <PublicOnlyAuth>
            <RegisterPage />
          </PublicOnlyAuth>
        }
      />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />
      <Route path="/verify-email" element={<VerifyEmailPage />} />

      <Route
        element={
          <RequireAuth>
            <AppShell />
          </RequireAuth>
        }
      >
        <Route path="/dashboard" element={<OverviewPage />} />
        <Route path="/projects" element={<ProjectsPage />} />
        <Route path="/websites" element={<WebsitesPage />} />
        <Route path="/audits" element={<AuditsPage />} />
        <Route path="/findings" element={<FindingsPage />} />
        <Route path="/reports" element={<ReportsPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="/settings/api-keys" element={<SettingsPage initialTab="api-keys" />} />
        <Route
          path="/settings/email-templates"
          element={<SettingsPage initialTab="email-templates" />}
        />
        <Route path="/team" element={<Navigate to="/settings" replace />} />
        <Route path="/account" element={<Navigate to="/settings" replace />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </BrowserRouter>
  );
}
