# AccessPilot Web Frontend

Web application frontend for **AccessPilot**, built with React 19, JavaScript (JSX), Vite, React Router, and Tailwind CSS, integrating with the existing FastAPI backend under `/backend`.

## Development Setup

### Prerequisites

- Node.js 20+ and npm
- Running AccessPilot FastAPI backend (default proxy target: `http://127.0.0.1:8000`)

### Environment Variables

Copy `.env.example` to `.env` inside `web/` before starting:

```bash
cp web/.env.example web/.env
```

All frontend configuration is loaded via Vite `import.meta.env` in `src/services/env.js`:

| Variable                      | Purpose                                          | Default                 |
| ----------------------------- | ------------------------------------------------ | ----------------------- |
| `VITE_APP_NAME`               | Application brand title                          | `AccessPilot`           |
| `VITE_API_BASE_URL`           | API prefix used by `apiClient`                   | `/api/v1`               |
| `VITE_API_PROXY_TARGET`       | Vite dev server proxy target for `/api`          | `http://127.0.0.1:8000` |
| `VITE_REQUEST_TIMEOUT_MS`     | Client `AbortController` request timeout (ms)    | `15000`                 |
| `VITE_AUDIT_POLL_INTERVAL_MS` | Poll interval for queued/running audits (ms)     | `5000`                  |
| `VITE_STORAGE_PREFIX`         | `sessionStorage` key prefix for auth/org context | `accesspilot`           |

Never store secrets or private credentials in `VITE_*` variables—they are exposed to the browser bundle.

### Running Locally (Vite on Port 5173)

```bash
cd web
npm install
npm run dev
```

`vite.config.js` binds strictly to `0.0.0.0:5173` (`strictPort: true`) and proxies `/api/*` requests to `VITE_API_PROXY_TARGET`.

### Running with Docker Compose

From the repository root, the `web` service in `docker-compose.yml` builds `web/Dockerfile`, serves the SPA on port `5173`, and proxies `/api/*` requests to `http://api:8000`:

```bash
docker compose up --build
```

## Scripts

Run from `web/` (or with `npm --prefix web run <script>` from repository root):

- `npm run dev` — Start Vite dev server on port `5173`
- `npm run build` — Create production bundle in `web/dist`
- `npm run lint` — Run ESLint across JS/JSX files
- `npm run format` — Format frontend files with Prettier
- `npm run format:check` — Verify Prettier formatting across frontend files
- `npm test` — Run Vitest + React Testing Library + `axe-core` accessibility tests
- `npm run test:e2e` — Run Playwright Chromium E2E & WCAG 2.2 AA browser tests

## Architecture Overview

- `src/services/` — Environment loader (`env.js`), domain enums/RBAC permission matrix (`constants.js`), and FastAPI fetch client (`apiClient.js`) with correlation IDs (`X-Request-ID`), `X-Organization-Id` tenant headers, `AbortController` timeouts, and single-flight refresh token rotation.
- `src/app/providers/AuthContext.jsx` — Session bootstrap, organization switching, permission checks, and polite `aria-live` announcements.
- `src/features/landing/` — Public landing page (`/`).
- `src/features/auth/` — Dedicated auth pages (`/login`, `/register`, `/forgot-password`, `/reset-password`, `/verify-email`).
- `src/features/dashboard/`, `projects/`, `websites/`, `audits/`, `findings/`, `reports/`, `settings/` — Authenticated multi-tenant workspace views mapped directly to FastAPI `/api/v1/*` routes.
- `src/components/` — Accessible app shell, modals, pagination, status indicators, and structured error banners.

## Accessibility & Testing Scope

- UI components follow WCAG 2.2 AA practices: skip links, semantic landmarks, labeled form controls, `aria-live` status regions, non-hue-only status indicators, `Escape` / focus-managed dialogs, and `prefers-reduced-motion` support.
- Automated `axe-core` checks run in Vitest + jsdom (`src/__tests__`), verifying semantic HTML, ARIA attributes, landmarks, and control labeling. Visual contrast and real browser keyboard/screen-reader behavior require manual verification in desktop and mobile browsers alongside automated checks.
- AccessPilot clearly distinguishes automated accessibility findings from manual review items; downloadable report exports (`/reports`) and billing (`#pricing`) are surfaced transparently as planned capabilities where backend endpoints do not yet exist.
