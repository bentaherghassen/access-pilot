import { Building2, KeyRound, Mail, UserCheck } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../app/providers/AuthContext';
import { TeamPage } from '../organizations/TeamPage';
import { AccountPage } from '../users/AccountPage';
import { ApiKeysPage } from './ApiKeysPage';
import { EmailTemplatesPage } from './EmailTemplatesPage';

export function SettingsPage({ initialTab }) {
  const { activeOrganization } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const routeTab =
    location.pathname === '/settings/api-keys'
      ? 'api-keys'
      : location.pathname === '/settings/email-templates'
        ? 'email-templates'
        : initialTab || (activeOrganization ? 'organization' : 'account');

  const resolvedTab =
    !activeOrganization &&
    (routeTab === 'organization' || routeTab === 'api-keys' || routeTab === 'email-templates')
      ? 'account'
      : routeTab;

  function selectTab(nextTab) {
    if (nextTab === 'api-keys') {
      navigate('/settings/api-keys');
      return;
    }
    if (nextTab === 'email-templates') {
      navigate('/settings/email-templates');
      return;
    }
    navigate('/settings', { state: { tab: nextTab } });
  }

  const stateTab = location.state?.tab;
  const activeTab =
    location.pathname === '/settings/api-keys' || location.pathname === '/settings/email-templates'
      ? resolvedTab
      : !activeOrganization && stateTab === 'organization'
        ? 'account'
        : stateTab || resolvedTab;

  return (
    <div className="space-y-6">
      <div className="border-b border-slate-200 pb-4">
        <h2 className="text-xl font-semibold text-slate-900">Workspace &amp; Account Settings</h2>
        <p className="mt-1 text-sm text-slate-600">
          Manage organization access, external API keys, transactional email templates, profile
          verification, and active sessions.
        </p>

        <div
          role="tablist"
          aria-label="Settings sections"
          className="mt-4 inline-flex flex-wrap gap-2 rounded-lg border border-slate-200 bg-white p-1"
        >
          {activeOrganization && (
            <button
              type="button"
              role="tab"
              id="tab-organization"
              aria-selected={activeTab === 'organization'}
              aria-controls="panel-organization"
              onClick={() => selectTab('organization')}
              className={`inline-flex items-center gap-2 rounded-md px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                activeTab === 'organization'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Organization &amp; Team</span>
            </button>
          )}
          {activeOrganization && (
            <button
              type="button"
              role="tab"
              id="tab-api-keys"
              aria-selected={activeTab === 'api-keys'}
              aria-controls="panel-api-keys"
              onClick={() => selectTab('api-keys')}
              className={`inline-flex items-center gap-2 rounded-md px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                activeTab === 'api-keys'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
              <span>API Keys</span>
            </button>
          )}
          {activeOrganization && (
            <button
              type="button"
              role="tab"
              id="tab-email-templates"
              aria-selected={activeTab === 'email-templates'}
              aria-controls="panel-email-templates"
              onClick={() => selectTab('email-templates')}
              className={`inline-flex items-center gap-2 rounded-md px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                activeTab === 'email-templates'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <Mail className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Email Templates</span>
            </button>
          )}
          <button
            type="button"
            role="tab"
            id="tab-account"
            aria-selected={activeTab === 'account'}
            aria-controls="panel-account"
            onClick={() => selectTab('account')}
            className={`inline-flex items-center gap-2 rounded-md px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
              activeTab === 'account'
                ? 'bg-slate-900 text-white'
                : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Account &amp; Sessions</span>
          </button>
        </div>
      </div>

      {activeTab === 'organization' && activeOrganization ? (
        <div role="tabpanel" id="panel-organization" aria-labelledby="tab-organization">
          <TeamPage />
        </div>
      ) : activeTab === 'api-keys' && activeOrganization ? (
        <div role="tabpanel" id="panel-api-keys" aria-labelledby="tab-api-keys">
          <ApiKeysPage />
        </div>
      ) : activeTab === 'email-templates' && activeOrganization ? (
        <div role="tabpanel" id="panel-email-templates" aria-labelledby="tab-email-templates">
          <EmailTemplatesPage />
        </div>
      ) : (
        <div role="tabpanel" id="panel-account" aria-labelledby="tab-account">
          <AccountPage />
        </div>
      )}
    </div>
  );
}
