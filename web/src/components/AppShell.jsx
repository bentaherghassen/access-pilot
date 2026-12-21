import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useSearchParams } from 'react-router-dom';
import {
  Activity,
  Building2,
  FileBarChart2,
  FolderKanban,
  Globe,
  LayoutDashboard,
  LogOut,
  Menu,
  Plus,
  Settings,
  ShieldAlert,
  X,
} from 'lucide-react';
import { useAuth } from '../app/providers/AuthContext';
import { ErrorBanner } from './DataStates';
import { Modal } from './Modal';
import { organizationsApi } from '../services/apiClient';
import { ENV } from '../services/env';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/projects', label: 'Projects', icon: FolderKanban },
  { to: '/websites', label: 'Websites', icon: Globe },
  { to: '/audits', label: 'Audits', icon: Activity },
  { to: '/findings', label: 'Findings', icon: ShieldAlert },
  { to: '/reports', label: 'Reports', icon: FileBarChart2 },
  { to: '/settings', label: 'Settings', icon: Settings },
];

const ROUTE_TITLES = {
  '/dashboard': 'Workspace Overview',
  '/projects': 'Projects',
  '/websites': 'Websites & Target Policy',
  '/audits': 'Accessibility Audits & Crawl Jobs',
  '/findings': 'Findings & Triage',
  '/reports': 'Audit Summaries & Reports',
  '/settings': 'Workspace & Account Settings',
  '/settings/api-keys': 'API Keys & External Integrations',
  '/settings/email-templates': 'Email Notifications & Templates',
};

export function AppShell() {
  const {
    user,
    organizations,
    activeOrganization,
    activeOrgId,
    setActiveOrgId,
    createOrganization,
    loadOrganizations,
    logout,
    announcement,
    announce,
  } = useAuth();

  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [createOrgOpen, setCreateOrgOpen] = useState(false);
  const [orgName, setOrgName] = useState('');
  const [orgSlug, setOrgSlug] = useState('');
  const [orgBusy, setOrgBusy] = useState(false);
  const [orgError, setOrgError] = useState(null);

  const [acceptOpen, setAcceptOpen] = useState(false);
  const [inviteToken, setInviteToken] = useState('');
  const [acceptBusy, setAcceptBusy] = useState(false);
  const [acceptError, setAcceptError] = useState(null);

  useEffect(() => {
    const queryInviteToken = searchParams.get('invite_token');
    if (queryInviteToken) {
      setInviteToken(queryInviteToken);
      setAcceptOpen(true);
      const next = new URLSearchParams(searchParams);
      next.delete('invite_token');
      setSearchParams(next, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const pageTitle = ROUTE_TITLES[location.pathname] || 'Workspace';

  async function handleCreateOrg(event) {
    event.preventDefault();
    setOrgError(null);
    setOrgBusy(true);
    try {
      await createOrganization({
        name: orgName.trim(),
        slug: orgSlug.trim() || null,
      });
      setOrgName('');
      setOrgSlug('');
      setCreateOrgOpen(false);
    } catch (err) {
      setOrgError(err);
    } finally {
      setOrgBusy(false);
    }
  }

  async function handleAcceptInvite(event) {
    event.preventDefault();
    setAcceptError(null);
    setAcceptBusy(true);
    try {
      const membership = await organizationsApi.acceptInvitation(inviteToken.trim());
      await loadOrganizations();
      setActiveOrgId(membership.organization_id);
      setInviteToken('');
      setAcceptOpen(false);
      announce('Joined organization via invitation.');
    } catch (err) {
      setAcceptError(err);
    } finally {
      setAcceptBusy(false);
    }
  }

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-slate-900 text-slate-100">
      <div>
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800">
          <Link
            to="/dashboard"
            className="text-lg font-semibold tracking-tight text-white whitespace-nowrap shrink-0"
          >
            {ENV.appName}
          </Link>
          <button
            type="button"
            onClick={() => setMobileNavOpen(false)}
            aria-label="Close navigation menu"
            className="rounded p-1 text-slate-400 hover:text-white lg:hidden"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="px-4 py-4 border-b border-slate-800 space-y-2.5">
          <div className="flex items-center justify-between">
            <label htmlFor="org-switcher" className="text-xs font-medium text-slate-400">
              Organization
            </label>
            <button
              type="button"
              onClick={() => setCreateOrgOpen(true)}
              className="inline-flex items-center gap-1 text-xs font-medium text-sky-400 hover:text-sky-300 whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>New</span>
            </button>
          </div>

          {organizations.length > 0 ? (
            <div className="space-y-1.5">
              <select
                id="org-switcher"
                value={activeOrgId || ''}
                onChange={(event) => setActiveOrgId(event.target.value)}
                className="w-full rounded-md border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white focus:border-sky-500"
              >
                {organizations.map((org) => (
                  <option key={org.id} value={org.id}>
                    {org.name} ({org.role})
                  </option>
                ))}
              </select>
              {activeOrganization && (
                <p className="text-xs text-slate-400 truncate">
                  Slug: <span className="font-mono text-slate-300">{activeOrganization.slug}</span>
                </p>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setCreateOrgOpen(true)}
              className="w-full rounded-md border border-dashed border-slate-700 bg-slate-800/60 px-3 py-2 text-left text-xs text-slate-300 hover:border-sky-500 hover:text-white transition-colors"
            >
              Create your first organization
            </button>
          )}
        </div>

        <nav aria-label="Primary navigation" className="px-3 py-4 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setMobileNavOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
                    isActive
                      ? 'bg-sky-700 text-white'
                      : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>
      </div>

      <div className="border-t border-slate-800 p-4 space-y-3">
        <button
          type="button"
          onClick={() => setAcceptOpen(true)}
          className="flex w-full items-center gap-2 rounded-md border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800 hover:text-white transition-colors whitespace-nowrap"
        >
          <Building2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Accept Invite Token</span>
        </button>

        <div className="flex items-center justify-between gap-2 pt-1">
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-white">{user?.full_name}</p>
            <p className="truncate text-xs text-slate-400">{user?.email}</p>
          </div>
          <button
            type="button"
            onClick={() => logout()}
            aria-label="Sign out"
            title="Sign out"
            className="rounded-md p-2 text-slate-400 hover:bg-slate-800 hover:text-white transition-colors shrink-0"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-md focus:bg-slate-900 focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-white"
      >
        Skip to main content
      </a>

      <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {announcement}
      </div>

      {/* Desktop sidebar */}
      <aside className="hidden lg:block lg:w-64 lg:shrink-0 lg:sticky lg:top-0 lg:h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile navigation drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/50"
            onClick={() => setMobileNavOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-72 max-w-[85vw] h-full">{sidebarContent}</aside>
        </div>
      )}

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-20 flex items-center justify-between gap-6 border-b border-slate-200 bg-white px-6 py-3.5">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation menu"
              className="rounded-md p-1.5 text-slate-600 hover:bg-slate-100 hover:text-slate-900 lg:hidden"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0 truncate">
              <span className="text-slate-500 truncate">
                {activeOrganization ? activeOrganization.name : 'No organization'}
              </span>
              <span className="text-slate-400" aria-hidden="true">
                /
              </span>
              <h1 className="font-semibold text-slate-900 truncate">{pageTitle}</h1>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {activeOrganization && (
              <span className="hidden sm:inline text-xs text-slate-500 whitespace-nowrap">
                Role:{' '}
                <strong className="font-medium text-slate-800">{activeOrganization.role}</strong>
              </span>
            )}
          </div>
        </header>

        <main id="main-content" className="flex-1 px-6 py-7 max-w-[1280px] w-full mx-auto">
          {!activeOrganization && !location.pathname.startsWith('/settings') ? (
            <div className="rounded-xl border border-slate-200 bg-white p-8 max-w-xl mx-auto mt-6">
              <h2 className="text-lg font-semibold text-slate-900">
                Create or join an organization
              </h2>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                AccessPilot isolates projects, websites, audits, and findings per organization.
                Create a workspace to begin or accept an invitation token from your team.
              </p>
              <div className="mt-6 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => setCreateOrgOpen(true)}
                  className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 transition-colors whitespace-nowrap"
                >
                  Create Organization
                </button>
                <button
                  type="button"
                  onClick={() => setAcceptOpen(true)}
                  className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap"
                >
                  Accept Invitation Token
                </button>
              </div>
            </div>
          ) : (
            <Outlet />
          )}
        </main>
      </div>

      <Modal
        open={createOrgOpen}
        onClose={() => {
          setCreateOrgOpen(false);
          setOrgError(null);
        }}
        title="Create organization"
        subtitle="You will be assigned the Owner role for this workspace."
      >
        <form onSubmit={handleCreateOrg} className="space-y-4">
          <ErrorBanner error={orgError} onDismiss={() => setOrgError(null)} />
          <div>
            <label htmlFor="create-org-name" className="block text-sm font-medium text-slate-700">
              Organization name
            </label>
            <input
              id="create-org-name"
              type="text"
              required
              minLength={2}
              maxLength={200}
              value={orgName}
              onChange={(event) => setOrgName(event.target.value)}
              placeholder="Acme Accessibility Team"
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-sky-600"
            />
          </div>
          <div>
            <label htmlFor="create-org-slug" className="block text-sm font-medium text-slate-700">
              Slug <span className="font-normal text-slate-500">(optional)</span>
            </label>
            <input
              id="create-org-slug"
              type="text"
              minLength={2}
              maxLength={100}
              pattern="^[a-z0-9]+(?:-[a-z0-9]+)*$"
              value={orgSlug}
              onChange={(event) => setOrgSlug(event.target.value.toLowerCase())}
              placeholder="acme-a11y"
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono text-slate-900 focus:border-sky-600"
            />
            <p className="mt-1 text-xs text-slate-500">
              Lowercase letters, numbers, and single hyphens only.
            </p>
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setCreateOrgOpen(false)}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={orgBusy}
              className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
            >
              {orgBusy ? 'Creating...' : 'Create Organization'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={acceptOpen}
        onClose={() => {
          setAcceptOpen(false);
          setAcceptError(null);
        }}
        title="Accept organization invitation"
        subtitle="Paste the single-use invitation token addressed to your account email."
      >
        <form onSubmit={handleAcceptInvite} className="space-y-4">
          <ErrorBanner error={acceptError} onDismiss={() => setAcceptError(null)} />
          <div>
            <label
              htmlFor="accept-invite-token"
              className="block text-sm font-medium text-slate-700"
            >
              Invitation token
            </label>
            <input
              id="accept-invite-token"
              type="text"
              required
              minLength={16}
              maxLength={512}
              value={inviteToken}
              onChange={(event) => setInviteToken(event.target.value)}
              placeholder="Paste token from invitation email"
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono text-slate-900 focus:border-sky-600"
            />
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setAcceptOpen(false)}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={acceptBusy}
              className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
            >
              {acceptBusy ? 'Joining...' : 'Accept Invitation'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
