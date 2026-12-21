# AccessPilot Technical and Security Audit

**Repository:** `bentaherghassen/accesspilot`  
**Branch reviewed:** `main`  
**Review date:** 2026-12-17  
**Document status:** Code-review findings and recommended roadmap  
**Scope:** Selected backend, crawler, audit-engine, frontend, configuration, and product-roadmap files. This is a static review of the files listed below, not a penetration test or a full repository certification.

---

## 1. Executive Summary

AccessPilot has a meaningful foundation for a multi-tenant accessibility-auditing SaaS: a modular FastAPI backend, PostgreSQL/SQLAlchemy/Alembic, Redis/Celery components, a React/Vite frontend, organization-scoped audit processing, and a URL policy validator with several SSRF protections.

The most important issue found in the reviewed code is that the browser runner does not currently execute axe-core. The runner launches Playwright, loads a page, and collects its title and links, but returns an empty axe payload. As a result, the current implementation should not be represented as performing real automated accessibility-rule analysis until axe-core injection and execution are implemented and tested.

The worker image also does not install Playwright or Chromium: the relevant installation command in `Dockerfile.worker` is commented out, and Playwright is not listed in the backend project's declared dependencies. In addition, the audit dependency resolver defaults to the local async dispatcher unless an application-state dispatcher has been supplied; the reviewed function does not itself select the Celery dispatcher from `audit_dispatcher_mode`.

Other important areas need validation before production use: network-level crawler isolation, token storage and XSS mitigations, development-server host restrictions, operational verification of Celery, and end-to-end tests against real worker infrastructure.

### Highest-priority findings

| Priority | Finding | Why it matters |
|---|---|---|
| Critical | axe-core is not actually injected or executed by the reviewed Playwright runner | Audits can complete without producing accessibility-rule results |
| High | Worker image does not install Playwright/Chromium | Browser jobs may fail at runtime with a missing browser dependency |
| High | Celery dispatch selection is not visible in the reviewed dependency resolver | Configuring Celery mode may not route jobs to the Celery worker unless app state is wired elsewhere |
| High | Crawler network isolation needs infrastructure-level verification | Application URL validation alone is not a complete SSRF boundary |
| High | Browser tokens are stored in sessionStorage | JavaScript executing in the origin can potentially read those tokens |
| Medium | Vite development server uses `allowedHosts: true` | Host validation is disabled for the development server |
| Medium | Automated results need explicit coverage and limitation communication | Automated checks do not establish full WCAG conformance |

---

## 2. Review Scope and Method

The review inspected selected files on `main`, including:

- `accesspilot-documentation/AGENTS.md`
- `accesspilot-documentation/docs/product/ROADMAP.md`
- `backend/src/accesspilot/modules/audits/engine.py`
- `backend/src/accesspilot/modules/audits/worker.py`
- `backend/src/accesspilot/modules/audits/dependencies.py`
- `backend/src/accesspilot/modules/audits/celery_app.py`
- `backend/src/accesspilot/modules/websites/url_validator.py`
- `backend/src/accesspilot/core/config/base.py`
- `backend/pyproject.toml`
- `Dockerfile.worker`
- `web/src/services/apiClient.js`
- `web/vite.config.js`

The review used source inspection. No application was started, no penetration test was performed, and no test suite or production deployment was executed as part of this review. Findings are limited to the inspected code and should be rechecked against the full current repository before implementation decisions.

---

## 3. Architecture and Product Progress

The documented product roadmap separates the work into foundation, identity and tenancy, website/crawl management, audit engine, dashboard workflows, AI assistance, monitoring/integrations, and commercial readiness.

Based on the inspected files, the project has substantial foundations for the API, configuration, crawler policy, audit persistence/normalization, and frontend. However, the core audit-engine integration remains incomplete.

| Product area | Review assessment |
|---|---|
| Foundation and backend structure | Foundation is present in the inspected project configuration and modules |
| Identity and tenancy | Organization-scoped processing is visible in the reviewed worker; full authorization coverage requires broader testing |
| Website and crawl management | URL validation and bounded crawl coordination are present |
| Audit engine | Partial; axe-core execution and browser-worker packaging are blockers |
| Dashboard and workflows | React application exists; report export and workflow completeness need separate endpoint/UI verification |
| AI remediation | Roadmap item; do not represent as complete without implemented, tested functionality |
| Monitoring and integrations | Roadmap item; schedules, regression monitoring, webhooks, and integrations require implementation/verification |
| Commercial readiness | Billing, quotas, operational readiness, and incident procedures require further work |

This is a qualitative assessment, not a measured completion percentage.

---

## 4. Backend and Audit Engine

### 4.1 Playwright runner does not execute axe-core

**Priority: Critical**

In `backend/src/accesspilot/modules/audits/engine.py`, `PlaywrightAxeRunner.scan_page()`:

1. Imports and launches Playwright Chromium.
2. Creates a browser context and page.
3. Navigates to the target.
4. Reads the page title and links.
5. Returns an `AxeScanPayload` with an engine label and browser version.

The code contains a comment saying axe-core is expected to be bundled in the worker image, but the reviewed implementation does not inject an axe-core script, call `axe.run()`, or map the resulting violations, incomplete checks, and passes into the payload. The returned payload therefore uses empty/default result collections and a zero pass count.

**Impact:** The crawl may visit pages without actually performing the accessibility checks users expect. An audit status of completed must not be interpreted as proof that accessibility rules were evaluated.

**Recommended remediation:**

- Bundle and pin a reviewed axe-core release in the worker image.
- Inject the script into each page in a controlled way.
- Execute axe-core and collect violations, incomplete checks, and pass counts.
- Normalize rule IDs, impact, help text, WCAG tags, affected nodes, and evidence.
- Apply strict size limits and sanitization to captured HTML and failure summaries.
- Distinguish scan execution failure from a successful scan with zero violations.
- Record the axe-core version separately from the application/runner version.
- Add tests using deterministic pages with known violations, passes, and incomplete checks.
- Add a regression test proving that a page with a known violation produces a persisted Finding.

### 4.2 Browser runtime is not installed by the worker image

**Priority: High**

In `Dockerfile.worker`, the Playwright and Chromium installation command is commented out. The backend's `pyproject.toml` also does not declare Playwright in the reviewed runtime dependencies.

The runner handles a missing Playwright import by raising `BrowserWorkerUnavailableError`, but that is a graceful error path, not a working browser-worker installation.

**Recommended remediation:**

- Define an explicit, reproducible browser-worker dependency set.
- Install the pinned Playwright package and its matching Chromium browser in the worker image.
- Install required operating-system libraries during image build.
- Pin versions and rebuild the image in CI.
- Add a container smoke test that launches Chromium and loads a controlled test page.
- Keep browser execution out of the API container.

### 4.3 Celery dispatch configuration requires verification

**Priority: High**

The base settings define `audit_dispatcher_mode` with `async` and `celery` values. The Celery application configures a `browser_audits` queue and task routing. However, the reviewed `get_audit_dispatcher()` function returns an app-state dispatcher when present and otherwise constructs `LocalAsyncAuditDispatcher`. It does not directly inspect `audit_dispatcher_mode` or instantiate a Celery dispatcher.

There may be application startup wiring elsewhere; this review did not establish whether that wiring is present and correct.

**Recommended remediation:**

- Trace application startup and dependency wiring for both dispatcher modes.
- Ensure the selected mode is explicit and validated at startup.
- Fail clearly when Celery mode is requested but the Celery dispatcher is unavailable.
- Add integration tests proving that async mode uses the local dispatcher and Celery mode enqueues the expected task on `browser_audits`.
- Verify task retry, acknowledgement, timeout, cancellation, and worker-loss behavior.

### 4.4 Crawl coordination and tenant scope

The reviewed worker scopes the audit, crawl job, and website queries by organization ID. It checks that website authorization is confirmed before starting the crawl, applies page and duration budgets, validates crawl targets, and normalizes returned findings.

These are useful safeguards. They do not replace a complete authorization review of every API endpoint, export, download, background task, and integration callback.

**Recommended remediation:**

- Maintain negative tenant-isolation tests for every organization-owned resource.
- Verify ownership again at task execution time, not only when a task is enqueued.
- Test cancellation and deletion races.
- Ensure failure messages and logs do not expose secrets or sensitive page content.
- Verify that partial and failed audits are represented accurately in API responses and reports.

---

## 5. Crawler Security and SSRF

### 5.1 Existing application-level protections

The reviewed `url_validator.py` includes protections such as:

- Only HTTP and HTTPS schemes.
- Rejection of embedded URL credentials.
- Validation of hostnames and permitted ports.
- Rejection of local and prohibited hostname suffixes.
- Rejection of raw IP literals and numeric alternate host encodings.
- DNS resolution and rejection of non-global, private, loopback, link-local, multicast, reserved, and other prohibited addresses.
- Host and path-scope checks for crawl targets.
- Redirect-target validation support.

The Playwright runner also registers a route handler that attempts to validate request URLs before continuing requests.

These protections are valuable, but they do not alone prove that the crawler is isolated from internal networks.

### 5.2 Network-layer isolation remains essential

**Priority: High**

A crawler processes URLs and page content supplied by users or remote websites. Application-level checks should be backed by network controls that prevent browser workers from reaching internal services and metadata endpoints, even if an application validation path is bypassed or a DNS/network edge case occurs.

**Recommended remediation:**

- Run browser workers in isolated containers or equivalent sandboxed infrastructure.
- Apply outbound firewall or network-policy rules denying private, loopback, link-local, metadata, and internal service ranges.
- Allow only the network access required for public website scanning.
- Revalidate every redirect and every resource request.
- Review DNS resolution and connection behavior for rebinding and time-of-check/time-of-use gaps.
- Test IPv4, IPv6, redirects, unusual host encodings, DNS changes, and mixed public/private DNS answers.
- Apply CPU, memory, process, file, page-count, request-count, and wall-clock limits.
- Do not mount Docker sockets, host credentials, or application secrets into browser workers.
- Keep worker credentials and database permissions as limited as possible.

### 5.3 Authorization to scan

The worker checks for confirmed website authorization before executing an audit. Preserve this check and ensure that the confirmation process is meaningful, auditable, and associated with the correct organization and website.

Do not add features that allow scanning arbitrary third-party targets without appropriate authorization and safeguards.

---

## 6. Frontend Security

### 6.1 Authentication tokens in sessionStorage

**Priority: High**

The reviewed `web/src/services/apiClient.js` reads and writes access and refresh tokens in browser `sessionStorage`, while also keeping an in-memory copy.

Session storage is scoped to the browser tab/session, but it is accessible to JavaScript running on the same origin. A successful cross-site scripting (XSS) attack could therefore expose stored tokens.

**Recommended remediation:**

- Evaluate a backend-for-frontend (BFF) or server-managed session using `HttpOnly`, `Secure`, and appropriate `SameSite` cookies.
- If cookie authentication is adopted, design and test CSRF protections and origin checks.
- If browser-readable tokens are retained, document the risk and strengthen XSS defenses.
- Apply a restrictive Content Security Policy compatible with the application.
- Avoid unsafe HTML insertion and validate/encode untrusted content.
- Keep access-token lifetimes short and refresh-token rotation/revocation enforced server-side.
- Never log tokens or authorization headers.
- Add tests for refresh rotation, logout revocation, expired sessions, and concurrent refresh requests.

This is a security design recommendation, not a claim that the current token implementation is already exploitable.

### 6.2 Development server host configuration

**Priority: Medium**

The reviewed `web/vite.config.js` sets `server.allowedHosts: true`. This disables Vite's host allowlist protection.

**Recommended remediation:**

- Replace the unrestricted setting with an explicit list of required development hostnames.
- Keep local development and preview exposure intentional.
- Do not expose the development server to untrusted networks.
- Confirm production deployment serves built assets through the intended production web server, not the Vite development server.

---

## 7. Accessibility Product Quality

AccessPilot's own interface should follow the same accessibility principles it evaluates in customer websites.

The repository instructions correctly call for keyboard operation, visible focus, semantic structure, labels, meaningful accessible names, status announcements, zoom/reflow, and manual assistive-technology review.

Important quality controls:

- Test all critical workflows using keyboard only.
- Test with screen readers on supported platforms.
- Verify focus management in dialogs and after navigation.
- Ensure asynchronous audit progress is announced without excessive repetition.
- Do not rely on color alone to communicate severity or status.
- Test zoom and responsive reflow.
- Include automated accessibility tests, but do not treat them as a substitute for manual review.

Automated axe-core results must be described as automated findings, not as proof of complete WCAG conformance or legal compliance.

---

## 8. Testing and CI/CD

The reviewed source inspection did not include execution of tests or a complete CI configuration review. Therefore, no claim is made that the current test suite passes or that CI is complete.

Recommended test layers:

1. **Unit tests:** URL policy, finding normalization, fingerprints, crawl budgets, and state transitions.
2. **API integration tests:** authentication, authorization, organization scoping, audit creation, cancellation, and error responses.
3. **Tenant-isolation tests:** cross-organization access denied for reads, writes, exports, and background jobs.
4. **Browser-worker tests:** Chromium startup, axe-core injection, real scan output, and browser failure handling.
5. **Security tests:** SSRF cases, redirect handling, DNS edge cases, rate limits, token rotation, and secret/log redaction.
6. **Frontend tests:** loading, empty, error, and success states; keyboard behavior; accessible names and announcements.
7. **End-to-end tests:** real API and worker integration in a controlled test environment, in addition to mocked UI tests.

CI should run formatting, linting, static checks, unit tests, integration tests, dependency/security scanning, and container build/smoke tests. Report test results exactly; never label unexecuted checks as passing.

---

## 9. Reporting, Evidence, and Data Protection

Before offering reports to customers, verify:

- Every finding belongs to the correct organization, audit, website, and page.
- Evidence is minimized, sanitized, size-limited, and retained only as long as necessary.
- Sensitive page content, cookies, authorization headers, and secrets are not stored unnecessarily.
- Evidence access is authorized server-side on every request.
- Export endpoints enforce the same tenant checks as normal API endpoints.
- Reports distinguish violations, incomplete/manual-review items, passes, skipped checks, and scan errors.
- A successful crawl with no violations is not confused with a scan that never ran axe-core.

The normalization code includes an evidence-retention expiry value. Confirm that a scheduled cleanup process actually enforces retention; setting an expiry timestamp alone does not delete stored evidence.

---

## 10. Operational Readiness

The reviewed operational documentation describes production deployment and operational procedures, but documentation alone does not prove those procedures have been tested.

Before production launch, verify:

- Browser workers run separately from the API.
- Worker queues, retries, timeouts, and concurrency are configured deliberately.
- Worker containers have network isolation and resource limits.
- Health checks cover API, database, Redis, and worker readiness.
- Secrets are managed outside source control and rotated safely.
- Logs include correlation identifiers but exclude credentials and sensitive content.
- Metrics cover queue depth, job duration, failures, browser crashes, and crawl limits.
- PostgreSQL backups are automated and restore-tested.
- Incident response and recovery procedures are documented and exercised.
- Dependency and container images are pinned, scanned, and updated through a controlled process.

---

## 11. Prioritized Development Roadmap

### P0 — Make the audit engine truthful and functional

- Implement actual axe-core injection and execution.
- Add deterministic tests proving violations and incomplete checks are returned and persisted.
- Install pinned Playwright and Chromium dependencies in the worker image.
- Add a browser-worker container smoke test.
- Ensure scan failures cannot be reported as successful zero-finding scans.

### P1 — Make background execution reliable

- Trace and correct dispatcher selection for async and Celery modes.
- Test queue routing and task lifecycle behavior.
- Verify worker isolation, outbound network policy, and resource limits.
- Add tenant-isolation tests for background jobs and all audit-related access paths.

### P1 — Strengthen authentication and browser security

- Decide on the token/session architecture and document the threat model.
- Evaluate HttpOnly cookie/BFF sessions and CSRF protections.
- Strengthen CSP and XSS defenses.
- Restrict Vite development hosts.
- Verify logout revocation, refresh rotation, and token handling.

### P2 — Improve audit coverage and customer reporting

- Add clear coverage and limitation reporting.
- Separate automated violations from incomplete/manual-review checks.
- Verify evidence retention and cleanup.
- Complete report exports and ensure exports are tenant-scoped.
- Add regression comparison only after audit results are trustworthy.

### P2 — Production operations

- Add or verify CI quality and security gates.
- Test backups and restoration.
- Add monitoring and alerting for workers and queues.
- Document incident response and operational ownership.

### P3 — Expand product capabilities

- AI explanations and remediation suggestions with structured, validated outputs and human approval.
- Scheduled audits and regression monitoring.
- Webhooks and notifications.
- GitHub integration.
- Plans, quotas, billing, and administration.

---

## 12. Acceptance Criteria

The audit engine should not be considered production-ready until all of the following are demonstrated:

- A controlled page with known accessibility defects produces the expected axe-core violations.
- A clean controlled page produces a real scan result with a nonzero or accurately reported pass count where applicable.
- Incomplete checks are preserved and clearly identified for review.
- The worker image can launch the pinned browser in CI and in the target runtime.
- Browser jobs execute through the intended dispatcher and queue.
- SSRF and network-isolation tests demonstrate that prohibited destinations cannot be reached.
- Cross-tenant access tests pass for audit data and evidence.
- Token lifecycle and logout behavior are tested.
- Reports accurately disclose scan coverage and limitations.
- Operational backup/restore and worker recovery procedures are tested.

---

## 13. Conclusion

AccessPilot has a promising architectural foundation, and the inspected code already contains useful controls for organization-scoped audit processing and URL validation. The main blocker is the gap between the intended accessibility audit engine and the current Playwright implementation: axe-core is not yet executed, and the worker image does not install the browser runtime.

Prioritize making the audit results real and testable before expanding AI remediation, integrations, or commercial features. In parallel, verify network isolation, dispatcher wiring, tenant authorization, and browser-session security. These steps will make the product's core promise more reliable and safer for customers.

**Review limitation:** This document reflects selected source files inspected on 2026-12-17. It is not a penetration-test report, a complete code audit, a compliance certification, or evidence that tests or production controls have passed.
