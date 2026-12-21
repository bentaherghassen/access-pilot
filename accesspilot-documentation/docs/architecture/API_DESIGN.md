# API Design

## Conventions
- Prefix: `/api/v1`
- JSON request and response bodies.
- Consistent pagination for collections.
- Stable machine-readable error codes.
- UTC timestamps in ISO 8601 format.
- Authentication and authorization enforced server-side.

## Initial resource groups
- `/auth`
- `/users`
- `/organizations`
- `/memberships`
- `/projects`
- `/websites`
- `/crawl-jobs`
- `/audits`
- `/findings`
- `/remediations`
- `/schedules`
- `/integrations`
- `/notifications`
- `/reports`
- `/subscriptions`
- `/admin`

## Long-running operations
Creation endpoints should return a job/resource identifier and a clear status. Clients can poll or subscribe to status updates. Do not keep HTTP requests open for full crawl execution.

## Error handling
Return a consistent envelope with a stable code, safe message, optional field errors, and request correlation identifier. Never return stack traces or secrets.
