# Frontend Architecture

## Proposed structure
- `app/`: app bootstrap, providers, routing
- `components/`: shared UI components
- `features/`: domain-oriented screens and logic
- `services/`: API client and external integrations
- `hooks/`: shared hooks
- `accessibility/`: accessibility utilities and test helpers

## Standards
- TypeScript strict mode.
- Semantic HTML before custom widgets.
- Centralized API client with typed responses.
- Explicit loading, empty, error, and success states.
- Route protection is a usability feature, not an authorization boundary.
- Avoid storing long-lived secrets in browser storage.
- Keep focus visible and manage focus after navigation/dialog actions.
- Announce asynchronous status updates without flooding screen readers.

## Design system
Use consistent typography, spacing, colors, focus styles, error presentation, and responsive behavior. Color must not be the sole indicator of state.
