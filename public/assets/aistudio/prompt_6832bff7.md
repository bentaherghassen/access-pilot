\# AccessPilot Web Frontend - Implementation Master Prompt



\## Role



Act as a senior frontend architect, React developer, UI/UX designer, and accessibility engineer.



Your task is to design and implement the AccessPilot web frontend using the existing repository as the source of truth.



You must inspect the repository and its documentation before writing code. The frontend must integrate with the existing FastAPI backend rather than inventing a separate backend or fake API.



Your work should produce a professional, production-minded SaaS application with a polished visual identity, maintainable architecture, and accessibility built into every component.



\---



\# 1. Mandatory Technology Requirements



These requirements are strict.



\- React.

\- JavaScript only.

\- Vite as the development server and build tool.

\- JSX for React components.

\- CSS or a compatible styling solution.

\- React Router for navigation.

\- Material UI if it fits the existing project conventions and design.

\- Use npm for package management unless the repository already specifies another package manager.



\*\*DO NOT USE:\*\*

\- TypeScript.

\- `.ts` or `.tsx` files.

\- Next.js.

\- Create React App.

\- Angular.

\- Vue.

\- Port 3000.



\### Development server



The frontend MUST run at:



`http://localhost:5173`



Configure Vite explicitly:



\- Host: `0.0.0.0`

\- Port: `5173`

\- `strictPort: true`



The development command must use port 5173 and must fail rather than silently switching to another port.



Example:



`npm run dev -- --host 0.0.0.0 --port 5173`



Configure the Vite server so the port remains 5173 even when the default port is occupied.



The production build must use Vite.



\---



\# 2. Repository Inspection Before Implementation



Before creating files:



1\. Inspect the repository root.

2\. Read `README.md`.

3\. Read `accesspilot-documentation/AGENTS.md`.

4\. Read `accesspilot-documentation/PROMPT.md`.

5\. Read `accesspilot-documentation/docs/product/PRODUCT\_REQUIREMENTS.md`.

6\. Read `accesspilot-documentation/docs/product/MODULES.md`.

7\. Read `accesspilot-documentation/docs/architecture/FRONTEND\_ARCHITECTURE.md`.

8\. Read `accesspilot-documentation/docs/architecture/API\_DESIGN.md`.

9\. Read `accesspilot-documentation/docs/architecture/SYSTEM\_ARCHITECTURE.md`.

10\. Read the relevant accessibility and security documentation.

11\. Inspect the actual FastAPI backend routes, schemas, authentication logic, and API responses.



Do not assume that every feature described in the planning documentation is already implemented.



The existing `web/` directory is the frontend workspace. Build the frontend inside it.



Do not modify the backend unless a genuine API integration problem makes a backend change necessary. Explain such a problem before proposing a backend modification.



\---



\# 3. Product Identity



\*\*Product:\*\* AccessPilot



\*\*Tagline:\*\* Make every digital experience accessible.



AccessPilot is a multi-tenant SaaS platform that helps organizations discover, understand, prioritize, and monitor website accessibility issues.



It provides:



\- Website accessibility audits.

\- Project and website management.

\- Accessibility findings with evidence.

\- WCAG references.

\- Finding prioritization and remediation tracking.

\- Historical audit information.

\- Reports and monitoring capabilities as they become available.

\- AI-assisted explanations and suggested fixes in future phases.



The application must communicate that automated accessibility testing is useful but does not prove complete accessibility or legal compliance.



Do not advertise automated scans as accessibility certification.



\---



\# 4. Visual Design Direction



Design quality is a major requirement.



Create a polished, modern, premium SaaS interface that looks like a serious accessibility engineering platform.



The interface should feel:



\- Professional.

\- Clean.

\- Trustworthy.

\- Modern.

\- Technical without being visually complicated.

\- Comfortable for long working sessions.

\- Consistent across all pages.



Use a coherent design system.



\### Design system requirements



Define reusable design tokens for:



\- Primary and secondary colors.

\- Background and surface colors.

\- Text hierarchy.

\- Borders and dividers.

\- Focus indicators.

\- Success, warning, error, and informational states.

\- Typography.

\- Spacing.

\- Border radii.

\- Elevation and shadows.

\- Responsive breakpoints.



Choose a distinctive but professional color palette. Ensure every text and interactive element meets appropriate contrast requirements.



Do not communicate severity, status, or priority using color alone.



\### Application layout



Create a consistent dashboard shell.



\*\*Desktop:\*\*

\- Persistent left sidebar.

\- Main content area.

\- Top navigation/header.

\- Page title and contextual actions.

\- Responsive content grids.

\- Consistent spacing and card layouts.



\*\*Sidebar:\*\*

\- AccessPilot logo and brand identity.

\- Dashboard.

\- Organizations or workspace switcher.

\- Projects.

\- Websites.

\- Audits.

\- Findings.

\- Reports.

\- Settings.

\- User profile and account actions.



Only show navigation items that correspond to implemented or intentionally planned frontend routes. Mark future functionality clearly rather than pretending it is operational.



\*\*Header:\*\*

\- Current page title or breadcrumb.

\- Workspace context.

\- Notifications entry point if supported.

\- User account menu.

\- Accessible mobile navigation control.



\### Dashboard visual components



Use high-quality visual components such as:



\- Summary metric cards.

\- Audit activity panels.

\- Recent projects.

\- Recent audit runs.

\- Findings overview.

\- Severity distribution.

\- Recent activity.

\- Empty-state illustrations or icons.

\- Clear status indicators.



Do not invent real statistics. Use genuine backend data or clearly identified demo data.



Avoid excessive gradients, unnecessary animations, decorative clutter, and oversized empty cards.



The application should look complete even when a new user has no projects or audits.



\---



\# 5. Frontend Architecture



Use a modular, feature-oriented React architecture.



Suggested structure:



web/

&#x20; public/

&#x20; src/

&#x20;   app/

&#x20;     App.jsx

&#x20;     router.jsx

&#x20;     providers/

&#x20;   assets/

&#x20;   components/

&#x20;     common/

&#x20;     layout/

&#x20;     navigation/

&#x20;     feedback/

&#x20;     forms/

&#x20;     data-display/

&#x20;   features/

&#x20;     auth/

&#x20;     dashboard/

&#x20;     organizations/

&#x20;     projects/

&#x20;     websites/

&#x20;     audits/

&#x20;     findings/

&#x20;     reports/

&#x20;     settings/

&#x20;   services/

&#x20;     api/

&#x20;     auth/

&#x20;   hooks/

&#x20;   accessibility/

&#x20;   theme/

&#x20;   utils/

&#x20;   styles/

&#x20;   main.jsx

&#x20; index.html

&#x20; package.json

&#x20; vite.config.js



You may adjust the structure when repository inspection identifies a better approach, but maintain clear boundaries.



Requirements:



\- JavaScript and JSX only.

\- Reusable components.

\- Small and focused components.

\- Avoid giant page components.

\- Separate UI from business logic.

\- Centralize API communication.

\- Centralize authentication state.

\- Use reusable form validation.

\- Use reusable loading, empty, error, and success states.

\- Avoid unnecessary dependencies.

\- Avoid duplicated components and duplicated API logic.



Use React Context or another lightweight state solution where appropriate. Do not introduce a complex global state library without a real requirement.



\---



\# 6. Backend Integration



The existing backend is FastAPI.



The API prefix is:



`/api/v1`



Inspect the actual backend before implementing API calls.



Create a centralized API client.



Requirements:



\- Configure the API base URL through environment variables.

\- Create a `.env.example`.

\- Use a configurable development API URL.

\- Handle JSON requests and responses.

\- Handle authentication.

\- Handle request timeouts and network failures.

\- Handle API error envelopes consistently.

\- Preserve and use request correlation IDs where available.

\- Avoid exposing sensitive information in logs.

\- Prevent duplicate submissions.

\- Handle expired sessions appropriately.



Example frontend environment variable:



`VITE\_API\_BASE\_URL=http://localhost:8000/api/v1`



Do not hardcode API URLs throughout components.



\### API compatibility



Inspect the real endpoints and their request/response schemas.



The frontend should initially integrate with the backend capabilities that actually exist, particularly:



\- Authentication and account management.

\- Organizations and memberships.

\- Projects.

\- Websites.

\- Website authorization.

\- Crawl jobs.

\- Audits.

\- Findings.



Do not assume that billing, AI assistance, GitHub integrations, scheduled monitoring, or every reporting feature is implemented.



For unavailable functionality:



\- Build a clear planned-feature state only if appropriate.

\- Do not make fake API requests.

\- Do not show false success messages.

\- Do not pretend a feature is working.



\### Error handling



The backend uses a consistent error envelope with a stable error code, safe message, optional field errors, and request correlation identifier.



Build reusable error presentation components.



Support:



\- Field-level validation errors.

\- Authentication errors.

\- Permission errors.

\- Not-found errors.

\- Conflict errors.

\- Rate-limit responses.

\- Server errors.

\- Network failures.



Never display backend stack traces or sensitive internal details.



\---



\# 7. Pages and User Flows



Build the frontend around the real product requirements and existing backend capabilities.



\## Public pages



\### Landing page



Create a polished SaaS landing page containing:



\- Brand logo.

\- Navigation.

\- Home.

\- Features.

\- How it works.

\- Accessibility.

\- Pricing placeholder.

\- Sign in.

\- Get started.



Hero section:



\- Strong headline explaining AccessPilot.

\- Clear supporting description.

\- Primary call to action.

\- Secondary call to action.

\- A visually attractive product dashboard preview.



Include sections for:



\- Accessibility challenges.

\- How AccessPilot works.

\- Main product capabilities.

\- Benefits for developers and teams.

\- Evidence-based accessibility findings.

\- A clear disclaimer about automated testing.

\- Footer with navigation and legal placeholders.



Do not invent customer testimonials, company logos, certifications, or statistics.



\### Authentication



Implement pages based on actual backend authentication endpoints:



\- Sign in.

\- Create account.

\- Email verification.

\- Forgot password.

\- Reset password.

\- Session or account management if supported.



Use proper form validation, accessible labels, and clear feedback.



Do not invent authentication behavior that is unsupported by the backend.



\## Authenticated application



\### Dashboard



Show an overview of the active organization:



\- Total projects.

\- Registered websites.

\- Audit activity.

\- Findings summary.

\- Recent activity.

\- Recent projects.

\- Recent audits.



Use backend data where available.



Provide meaningful loading, empty, and error states.



\### Organizations



Implement organization selection and management according to actual backend capabilities.



Support:



\- Organization list.

\- Active organization.

\- Organization details.

\- Membership information.

\- Invitations and roles if implemented.



\### Projects



Implement:



\- Project list.

\- Project details.

\- Project creation.

\- Project editing.

\- Project deletion if supported.

\- Associated websites.



\### Websites



Implement:



\- Website list.

\- Website registration.

\- Website details.

\- Website configuration.

\- Authorization confirmation.

\- Authorization status.

\- Crawl policy information.



Make it clear that users must own or have permission to audit submitted websites.



\### Audits



Implement:



\- Audit list.

\- Audit details.

\- Audit status.

\- Crawl progress.

\- Audit history.

\- Audit results.



Long-running operations must have clear status indicators and should use the actual backend job/status mechanism.



\### Findings



Implement:



\- Findings list.

\- Search and filtering.

\- Severity and impact indicators.

\- WCAG references.

\- Affected page information.

\- Evidence presentation.

\- Finding details.

\- Assignment and remediation status if supported.



Use accessible tables or lists. Ensure all filtering and actions work with a keyboard.



\### Reports



Build only the report functionality supported by the backend.



If report generation is not implemented yet, provide a clear planned state rather than a fake download action.



\### Settings



Provide the appropriate account and organization settings based on implemented backend functionality.



\---



\# 8. Accessibility Requirements



Accessibility is a core feature of AccessPilot itself.



Target WCAG 2.2 Level AA as the primary design and implementation reference.



Every page and component must consider:



\- Semantic HTML.

\- Correct heading hierarchy.

\- Accessible names.

\- Proper form labels.

\- Keyboard navigation.

\- Visible focus indicators.

\- Logical focus order.

\- Focus management after navigation and dialogs.

\- Screen-reader announcements.

\- Sufficient color contrast.

\- Zoom and reflow.

\- Accessible tables.

\- Accessible dialogs and menus.

\- Accessible validation messages.

\- Reduced-motion preferences.



\### Screen-reader requirements



Support NVDA, JAWS, VoiceOver, and TalkBack as far as applicable to the platform.



Use:



\- Meaningful button names.

\- Correct landmarks.

\- Accessible navigation.

\- Appropriate ARIA attributes.

\- `aria-live` or status regions for important asynchronous updates.

\- Descriptive error messages.

\- Clear link text.



Do not add unnecessary ARIA where native HTML semantics already provide the required behavior.



Do not use clickable `div` elements when buttons or links are appropriate.



Do not hide important information from screen readers.



Accessibility must be tested as part of implementation, not added at the end.



\---



\# 9. Responsive Design



The application must work across:



\- Large desktop screens.

\- Standard laptop screens.

\- Tablets.

\- Mobile phones.



Requirements:



\- Responsive sidebar.

\- Accessible mobile navigation.

\- Responsive tables or alternative mobile layouts.

\- Flexible dashboard grids.

\- No horizontal overflow.

\- Readable typography.

\- Touch-friendly controls.

\- Proper spacing on small screens.



Do not simply shrink the desktop interface. Design appropriate mobile layouts.



\---



\# 10. Authentication and Security



Follow the backend security architecture.



Important rules:



\- Never trust organization IDs or roles received from the browser.

\- The backend is responsible for authentication and authorization.

\- Frontend route guards are for user experience, not security.

\- Do not store long-lived secrets in localStorage.

\- Follow the actual backend token/session strategy.

\- Do not expose credentials or API keys.

\- Avoid leaking sensitive information in browser logs.

\- Handle logout and expired sessions correctly.

\- Do not display protected organization data when the user has no valid authorization.



\---



\# 11. User Experience Requirements



Every important interaction must have a complete state.



For all pages and data-driven components, implement:



1\. Loading state.

2\. Success state.

3\. Empty state.

4\. Error state.

5\. Validation state where applicable.



Examples:



\- A new user with no projects should see a useful onboarding state.

\- A website with no audits should have a clear next action.

\- An audit in progress should communicate its current status.

\- An empty findings list should explain what it means.

\- A failed API request should offer a sensible recovery action.



Avoid dead buttons, placeholder navigation, and decorative controls that do nothing.



\---



\# 12. Testing and Quality



Set up appropriate frontend quality checks.



At minimum:



\- ESLint.

\- React testing with Vitest.

\- React Testing Library.

\- Accessibility testing with axe where appropriate.



Test:



\- Routing.

\- Authentication states.

\- Forms.

\- API error handling.

\- Loading and empty states.

\- Important user workflows.

\- Keyboard accessibility.

\- Responsive behavior.



Do not claim tests pass unless they have actually been executed.



\---



\# 13. Implementation Workflow



Work in clear phases.



\### Phase 1 - Inspection and foundation



\- Inspect repository and backend.

\- Confirm actual API endpoints and response schemas.

\- Inspect current frontend directory.

\- Initialize the React + Vite JavaScript application.

\- Configure port 5173.

\- Establish the design system.

\- Create the application shell and routing.

\- Set up the API client.



\### Phase 2 - Public experience



\- Landing page.

\- Authentication pages.

\- Public navigation.

\- Responsive design.



\### Phase 3 - Authenticated application



\- Dashboard.

\- Organization management.

\- Projects.

\- Websites.

\- Audits.

\- Findings.



\### Phase 4 - Polish



\- Reports and settings where supported.

\- Loading and error states.

\- Responsive refinements.

\- Accessibility review.

\- Tests and documentation.



Do not skip repository inspection or build the entire application as one giant component.



\---



\# 14. Final Acceptance Criteria



The implementation is acceptable only when:



\- The frontend uses React with JavaScript and JSX.

\- There are no TypeScript or TSX files.

\- Vite runs on `http://localhost:5173`.

\- Port 3000 is not used.

\- The application is located in `web/`.

\- The design is consistent, polished, and responsive.

\- The frontend architecture is modular.

\- The API client integrates with the real FastAPI backend.

\- Implemented backend capabilities are represented accurately.

\- No fake backend functionality is presented as real.

\- Accessibility is considered throughout the application.

\- Loading, empty, error, and success states are handled.

\- Relevant tests and quality checks are configured.

\- Documentation is updated.



\## Final instruction



Start by inspecting the repository and backend.



Then give a short summary of your findings and implementation plan.



After that, begin implementation.



\*\*The most important non-negotiable requirements are React + JavaScript, Vite on port 5173, a high-quality SaaS design, strict adherence to the existing backend API, and accessibility-first implementation.\*\*

