# System Architecture

## Status
Proposed baseline. Update this document as implementation decisions are made.

## Architectural style
Modular monolith for the core application, with separately scalable background workers and isolated browser execution. Extract services only when operational evidence justifies the added complexity.

## Logical components
- Web client: React and TypeScript.
- API: FastAPI application.
- Domain modules: identity, organizations, projects, websites, crawling, audits, findings, remediation, monitoring, integrations, notifications, reporting, billing, administration.
- Persistence: PostgreSQL.
- Queue/cache: Redis.
- Background execution: Celery workers.
- Browser environment: isolated Playwright workers running axe-core.
- Artifact storage: S3-compatible object storage when needed.
- Observability: structured logs, metrics, traces.

## Request flow
1. Client authenticates with the API.
2. API derives user and organization context from verified credentials and membership.
3. API authorizes the requested operation.
4. API writes domain state and enqueues long-running work.
5. Worker claims a job and validates its scope and target policy.
6. Isolated browser worker performs bounded analysis.
7. Results are normalized and persisted.
8. Client receives status and can retrieve findings.

## Reliability
- Jobs must be idempotent or protected against duplicate execution.
- Use bounded retries with backoff.
- Use dead-letter or failed-job inspection procedures.
- Define job timeouts and resource budgets.
- Persist audit state transitions.
- Make partial completion visible.

## Scalability
Scale API, general workers, and browser workers independently. Browser concurrency must be bounded by customer plan and global capacity. Measure before introducing microservices.

## Trust boundaries
Customer browser content, submitted URLs, uploaded artifacts, AI model responses, and external integration payloads are untrusted. Browser workers have no ambient access to internal systems or secrets.
