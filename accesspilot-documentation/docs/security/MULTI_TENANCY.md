# Multi-Tenancy

## Isolation model
Organization is the primary customer boundary. Every tenant-owned object must have a clear owning organization, directly or through a verified parent relationship.

## Enforcement
- Derive organization context from authenticated membership.
- Never accept client-provided organization IDs as proof of access.
- Centralize authorization and scoped query patterns.
- Check ownership again in background jobs.
- Scope cache keys, object-storage paths, exports, and search indexes by tenant.
- Avoid global lookups by object ID without tenant context.

## Verification
Create automated tests that attempt to read, update, delete, export, and attach integrations across two organizations. All cross-tenant attempts must be denied without leaking whether the foreign resource exists.
