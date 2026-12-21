# Security Architecture

## Threat model
Assets include user accounts, organization data, integration credentials, audit artifacts, billing records, and infrastructure. Threat actors include unauthenticated attackers, malicious tenants, compromised accounts, malicious page content, and compromised dependencies.

## Controls
- Secure password hashing and account recovery.
- Short-lived access tokens and refresh-token rotation/revocation.
- Server-side RBAC and tenant scoping.
- Rate limiting and abuse detection.
- Secret manager or deployment secret store.
- Encryption in transit and appropriate encryption at rest.
- Structured audit logs with sensitive-field redaction.
- Dependency and container scanning.
- Isolated browser workers with restrictive egress.
- Backups with tested restoration.

## Security review
Review every new endpoint for authentication, authorization, tenant scoping, input limits, data exposure, and rate limiting. Review every new external integration for token scopes, webhook authenticity, replay protection, and secret storage.
