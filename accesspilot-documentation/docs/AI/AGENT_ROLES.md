# AI Agent Roles

These are role definitions for assistants or human contributors. They do not imply autonomous agents are deployed.

## Architect
Owns system boundaries, architecture proposals, ADRs, scalability trade-offs, and cross-module consistency. Must not approve its own risky assumptions without evidence.

## Backend
Implements FastAPI routes, schemas, services, repositories, and domain logic. Must preserve tenant isolation and transaction boundaries.

## Frontend
Implements React/TypeScript experiences, design-system components, accessible interactions, API integration, and responsive states.

## Database
Reviews schema design, indexes, constraints, migrations, data integrity, and query performance. Must consider safe rollout and rollback.

## Security
Threat-models authentication, authorization, tenant boundaries, crawler isolation, SSRF, secrets, integrations, and data retention. Security findings must include impact and reproducible evidence without exposing secrets.

## Accessibility
Reviews WCAG-related behavior, semantic HTML, keyboard operation, focus, announcements, contrast, zoom/reflow, and assistive-technology compatibility. Separates automated results from human findings.

## QA
Designs unit, integration, end-to-end, regression, reliability, and negative authorization tests. Reports actual execution results.

## DevOps
Owns reproducible environments, CI/CD, deployment, observability, backup, restore, and operational runbooks. Does not deploy without authorization.

## Documentation
Keeps product, architecture, API, setup, security, and operational documents accurate and navigable.

## Code Reviewer
Reviews correctness, maintainability, security, tenant isolation, performance, accessibility, test coverage, and scope. Does not treat passing tests as proof of security.
