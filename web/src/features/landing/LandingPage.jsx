import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  FileCode2,
  GlobeLock,
  Layers,
  Menu,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../../app/providers/AuthContext';
import { DEFAULT_COVERAGE_DISCLAIMER } from '../../services/constants';
import { ENV } from '../../services/env';

export function LandingPage() {
  const { isAuthenticated } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <a
        href="#landing-main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-md focus:bg-slate-900 focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-white"
      >
        Skip to main content
      </a>

      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-8 px-6 py-4">
          <Link
            to="/"
            className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            {ENV.appName}
          </Link>

          <nav
            aria-label="Primary"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600"
          >
            <a
              href="#features"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Features
            </a>
            <a
              href="#how-it-works"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              How it works
            </a>
            <a
              href="#accessibility"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Accessibility
            </a>
            <a
              href="#pricing"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Pricing
            </a>
            {!isAuthenticated && (
              <Link
                to="/login"
                className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
              >
                Sign in
              </Link>
            )}
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <Link
              to={isAuthenticated ? '/dashboard' : '/register'}
              className="hidden sm:inline-flex items-center justify-center rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              {isAuthenticated ? 'Open Dashboard' : 'Get started'}
            </Link>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((open) => !open)}
              aria-expanded={mobileMenuOpen}
              aria-controls="landing-mobile-menu"
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              className="rounded-md p-2 text-slate-600 hover:bg-slate-100 hover:text-slate-900 md:hidden"
            >
              {mobileMenuOpen ? (
                <X className="h-5 w-5" aria-hidden="true" />
              ) : (
                <Menu className="h-5 w-5" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <nav
            id="landing-mobile-menu"
            aria-label="Mobile navigation"
            className="border-t border-slate-200 bg-white px-6 py-4 space-y-3 md:hidden"
          >
            <div className="flex flex-col space-y-2.5 text-sm font-medium text-slate-700">
              <a href="#features" onClick={() => setMobileMenuOpen(false)}>
                Features
              </a>
              <a href="#how-it-works" onClick={() => setMobileMenuOpen(false)}>
                How it works
              </a>
              <a href="#accessibility" onClick={() => setMobileMenuOpen(false)}>
                Accessibility
              </a>
              <a href="#pricing" onClick={() => setMobileMenuOpen(false)}>
                Pricing
              </a>
              {!isAuthenticated && (
                <Link to="/login" onClick={() => setMobileMenuOpen(false)}>
                  Sign in
                </Link>
              )}
              <Link
                to={isAuthenticated ? '/dashboard' : '/register'}
                onClick={() => setMobileMenuOpen(false)}
                className="inline-flex items-center justify-center rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white"
              >
                {isAuthenticated ? 'Open Dashboard' : 'Get started'}
              </Link>
            </div>
          </nav>
        )}
      </header>

      <main id="landing-main">
        {/* Hero */}
        <section className="border-b border-slate-200 bg-white">
          <div className="mx-auto max-w-6xl px-6 py-16 lg:py-22 grid lg:grid-cols-12 gap-12 items-center">
            <div className="lg:col-span-6 space-y-6">
              <p className="text-xs font-semibold tracking-wide text-sky-700">
                WCAG 2.2 Level A &amp; AA Engineering Platform
              </p>
              <h1 className="text-[clamp(2.25rem,4vw,3.4rem)] font-bold tracking-tight text-slate-900 leading-[1.1] [text-wrap:balance]">
                Make every digital experience accessible.
              </h1>
              <p className="text-base text-slate-600 leading-relaxed max-w-xl">
                AccessPilot helps product and engineering teams register authorized websites, run
                bounded accessibility audits, and triage normalized WCAG 2.2 findings with sanitized
                DOM evidence.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link
                  to={isAuthenticated ? '/dashboard' : '/register'}
                  className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-medium text-white hover:bg-slate-800 transition-colors whitespace-nowrap"
                >
                  <span>{isAuthenticated ? 'Go to Dashboard' : 'Get started'}</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                {!isAuthenticated && (
                  <Link
                    to="/login"
                    className="inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap"
                  >
                    Sign in
                  </Link>
                )}
              </div>

              <p className="text-xs text-slate-500 leading-relaxed max-w-lg">
                Automated scans detect common rule failures in rendered DOM states, but manual
                keyboard, screen-reader, and expert evaluation remain essential for full
                conformance.
              </p>
            </div>

            {/* Product interface preview */}
            <div className="lg:col-span-6">
              <div
                aria-label="Preview of the AccessPilot audit findings interface"
                className="rounded-xl border border-slate-200 bg-slate-900 p-5 text-slate-100 shadow-sm"
              >
                <div className="flex items-center justify-between border-b border-slate-800 pb-3.5 text-xs">
                  <span className="font-semibold text-white">
                    Interface Preview · Findings Triage
                  </span>
                  <span className="font-mono text-slate-400">WCAG 2.2 AA</span>
                </div>

                <div className="mt-4 grid grid-cols-3 gap-3 text-left">
                  <div className="rounded-lg border border-slate-800 bg-slate-800/60 p-3">
                    <p className="text-xs text-slate-400">Target Authorization</p>
                    <p className="mt-1 text-sm font-semibold text-emerald-300">Confirmed</p>
                  </div>
                  <div className="rounded-lg border border-slate-800 bg-slate-800/60 p-3">
                    <p className="text-xs text-slate-400">Crawl Budget</p>
                    <p className="mt-1 text-sm font-semibold font-mono tabular-nums text-white">
                      25 pages · depth 2
                    </p>
                  </div>
                  <div className="rounded-lg border border-slate-800 bg-slate-800/60 p-3">
                    <p className="text-xs text-slate-400">Evidence Mode</p>
                    <p className="mt-1 text-sm font-semibold text-sky-300">Sanitized DOM</p>
                  </div>
                </div>

                <div className="mt-4 rounded-lg border border-slate-800 bg-slate-950/60 divide-y divide-slate-800 text-xs">
                  <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                    <div className="min-w-0">
                      <p className="font-mono text-white truncate">color-contrast</p>
                      <p className="text-slate-400 truncate">
                        Elements must meet minimum color contrast ratio thresholds
                      </p>
                    </div>
                    <span className="font-medium text-red-300 whitespace-nowrap">
                      Serious · Open
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                    <div className="min-w-0">
                      <p className="font-mono text-white truncate">label</p>
                      <p className="text-slate-400 truncate">
                        Form elements must have an explicit accessible name
                      </p>
                    </div>
                    <span className="font-medium text-amber-300 whitespace-nowrap">
                      Critical · Triaged
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                    <div className="min-w-0">
                      <p className="font-mono text-white truncate">heading-order</p>
                      <p className="text-slate-400 truncate">
                        Heading levels should increase sequentially
                      </p>
                    </div>
                    <span className="font-medium text-emerald-300 whitespace-nowrap">
                      Moderate · Verified
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Accessibility challenges */}
        <section className="mx-auto max-w-6xl px-6 py-16 border-b border-slate-200">
          <div className="max-w-2xl">
            <h2 className="text-2xl font-semibold text-slate-900">
              Why accessibility work stalls across engineering teams
            </h2>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              Ad-hoc browser extensions and scattered spreadsheets break down as products scale
              across multiple websites and teams.
            </p>
          </div>

          <div className="mt-8 grid md:grid-cols-3 gap-6">
            <div className="rounded-lg border border-slate-200 bg-white p-6">
              <h3 className="text-base font-semibold text-slate-900">Unrepeatable scan context</h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                Teams struggle to reproduce issues when rule versions, viewport dimensions, and
                crawl path scopes are not recorded alongside findings.
              </p>
            </div>
            <div className="rounded-lg border border-slate-200 bg-white p-6">
              <h3 className="text-base font-semibold text-slate-900">
                Missing remediation ownership
              </h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                Raw violation exports lack review states separating automated violations from items
                requiring human verification, assignment, or false-positive triage.
              </p>
            </div>
            <div className="rounded-lg border border-slate-200 bg-white p-6">
              <h3 className="text-base font-semibold text-slate-900">
                Unsafe crawler configurations
              </h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                Auditing web properties without explicit target authorization, SSRF DNS checks, and
                bounded crawl budgets introduces operational and security risk.
              </p>
            </div>
          </div>
        </section>

        {/* How it works */}
        <section
          id="how-it-works"
          className="mx-auto max-w-6xl px-6 py-16 border-b border-slate-200"
        >
          <div className="max-w-2xl">
            <h2 className="text-2xl font-semibold text-slate-900">How AccessPilot works</h2>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              Every audit follows a verified multi-tenant workflow from target registration to human
              triage.
            </p>
          </div>

          <ol className="mt-8 grid md:grid-cols-3 gap-6">
            <li className="rounded-lg border border-slate-200 bg-white p-6">
              <p className="text-xs font-semibold text-sky-700">01. Authorize &amp; Scope</p>
              <h3 className="mt-2 text-base font-semibold text-slate-900">
                Register websites under projects
              </h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                Validate public hostnames against SSRF rules, configure max pages, depth, and path
                prefixes, and record explicit authorization confirmation.
              </p>
            </li>
            <li className="rounded-lg border border-slate-200 bg-white p-6">
              <p className="text-xs font-semibold text-sky-700">02. Bounded Audit Execution</p>
              <h3 className="mt-2 text-base font-semibold text-slate-900">
                Inspect pages in isolated workers
              </h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                Queue bounded crawl jobs with recorded WCAG reference targets and viewport settings
                while tracking per-page execution status.
              </p>
            </li>
            <li className="rounded-lg border border-slate-200 bg-white p-6">
              <p className="text-xs font-semibold text-sky-700">03. Evidence &amp; Triage</p>
              <h3 className="mt-2 text-base font-semibold text-slate-900">
                Prioritize and assign findings
              </h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                Filter normalized findings by severity, rule ID, or review state, review sanitized
                HTML snippets, and assign remediation to organization members.
              </p>
            </li>
          </ol>
        </section>

        {/* Capabilities */}
        <section id="features" className="mx-auto max-w-6xl px-6 py-16 border-b border-slate-200">
          <div className="max-w-2xl">
            <h2 className="text-2xl font-semibold text-slate-900">
              Built for developers, agencies, and accessibility leads
            </h2>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              Every capability in the web workspace connects directly to the FastAPI platform
              controls.
            </p>
          </div>

          <div className="mt-8 grid md:grid-cols-12 gap-6">
            <div className="md:col-span-7 rounded-lg border border-slate-200 bg-white p-6 space-y-2.5">
              <div className="flex items-center gap-2.5 text-slate-900">
                <GlobeLock className="h-5 w-5 text-sky-700 shrink-0" aria-hidden="true" />
                <h3 className="text-base font-semibold">SSRF-Hardened Target Validation</h3>
              </div>
              <p className="text-sm text-slate-600 leading-relaxed">
                Submitted URLs and candidate crawl targets are validated against scheme, port,
                private/loopback IP ranges, and website path scope before crawling.
              </p>
            </div>

            <div className="md:col-span-5 rounded-lg border border-slate-200 bg-white p-6 space-y-2.5">
              <div className="flex items-center gap-2.5 text-slate-900">
                <Users className="h-5 w-5 text-sky-700 shrink-0" aria-hidden="true" />
                <h3 className="text-base font-semibold">Multi-Tenant RBAC Workspaces</h3>
              </div>
              <p className="text-sm text-slate-600 leading-relaxed">
                Organize teams with Owner, Admin, Member, and Viewer roles, member invitations, and
                server-side tenant isolation.
              </p>
            </div>

            <div className="md:col-span-5 rounded-lg border border-slate-200 bg-white p-6 space-y-2.5">
              <div className="flex items-center gap-2.5 text-slate-900">
                <FileCode2 className="h-5 w-5 text-sky-700 shrink-0" aria-hidden="true" />
                <h3 className="text-base font-semibold">Minimized DOM Evidence</h3>
              </div>
              <p className="text-sm text-slate-600 leading-relaxed">
                Each finding preserves deterministic fingerprints, target selectors, failure
                summaries, and sanitized HTML snippets with retention bounds.
              </p>
            </div>

            <div className="md:col-span-7 rounded-lg border border-slate-200 bg-white p-6 space-y-2.5">
              <div className="flex items-center gap-2.5 text-slate-900">
                <Layers className="h-5 w-5 text-sky-700 shrink-0" aria-hidden="true" />
                <h3 className="text-base font-semibold">Human-Owned Remediation States</h3>
              </div>
              <p className="text-sm text-slate-600 leading-relaxed">
                Track issues across Open, Triaged, In Progress, Resolved, Won&apos;t Fix, False
                Positive, and Verified states—separating automated checks from human verification.
              </p>
            </div>
          </div>
        </section>

        {/* Accessibility & Disclaimer */}
        <section
          id="accessibility"
          className="mx-auto max-w-6xl px-6 py-16 border-b border-slate-200"
        >
          <div className="rounded-xl border border-slate-200 bg-white p-8 grid lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-7 space-y-3">
              <div className="flex items-center gap-2 text-sky-700">
                <ShieldCheck className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span className="text-xs font-semibold">
                  WCAG 2.2 Policy &amp; Scope Transparency
                </span>
              </div>
              <h2 className="text-2xl font-semibold text-slate-900">
                Honest boundaries between automated checks and conformance
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                {DEFAULT_COVERAGE_DISCLAIMER}
              </p>
            </div>
            <ul className="lg:col-span-5 space-y-3 text-sm text-slate-700">
              <li className="flex items-start gap-2.5">
                <CheckCircle2
                  className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700"
                  aria-hidden="true"
                />
                <span>
                  Automated violations and items needing manual review are clearly separated.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2
                  className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700"
                  aria-hidden="true"
                />
                <span>
                  Every audit snapshot records rule version, browser metadata, and viewport.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2
                  className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700"
                  aria-hidden="true"
                />
                <span>
                  AccessPilot itself is built for keyboard navigation, screen readers, and zoom
                  reflow.
                </span>
              </li>
            </ul>
          </div>
        </section>

        {/* Pricing Placeholder */}
        <section id="pricing" className="mx-auto max-w-6xl px-6 py-16">
          <div className="rounded-xl border border-slate-200 bg-white p-8 flex flex-col md:flex-row md:items-center md:justify-between gap-6">
            <div className="max-w-xl space-y-2">
              <p className="text-xs font-semibold text-slate-500">Pricing Placeholder</p>
              <h2 className="text-xl font-semibold text-slate-900">
                Subscription plans and usage quotas are planned for an upcoming phase
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                Billing and subscription management are not yet enabled in this release. Create an
                account to evaluate organizations, websites, bounded audits, and findings triage.
              </p>
            </div>
            <Link
              to={isAuthenticated ? '/dashboard' : '/register'}
              className="inline-flex items-center justify-center rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-medium text-white hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              {isAuthenticated ? 'Open Dashboard' : 'Create Free Account'}
            </Link>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto max-w-6xl px-6 py-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6 text-xs text-slate-500">
          <div className="space-y-1">
            <p className="text-sm font-semibold text-slate-900">{ENV.appName}</p>
            <p>Make every digital experience accessible.</p>
          </div>
          <div className="flex flex-wrap items-center gap-5">
            <a href="#features" className="hover:text-slate-900">
              Features
            </a>
            <a href="#accessibility" className="hover:text-slate-900">
              WCAG Policy
            </a>
            <Link to="/login" className="hover:text-slate-900">
              Sign in
            </Link>
            <span>Privacy (Placeholder)</span>
            <span>Terms (Placeholder)</span>
            <span>Abuse Reporting (Placeholder)</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
