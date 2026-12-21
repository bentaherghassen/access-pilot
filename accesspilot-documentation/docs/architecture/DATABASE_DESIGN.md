# Database Design

## Proposed core entities
- User
- Organization
- Membership
- Invitation
- Project
- Website
- CrawlJob
- Audit
- AuditPage
- Finding
- Evidence
- Remediation
- CustomRule
- Schedule
- Integration
- Notification
- Subscription
- UsageRecord
- AuditLog

## Relationship outline
An organization has memberships and projects. A project contains websites. A website has crawl jobs and audits. An audit has pages; pages have findings. Findings may have evidence and remediation records.

## Data rules
- Use stable primary keys.
- Store timestamps in UTC.
- Add foreign keys and uniqueness constraints for invariants.
- Add `organization_id` to tenant-owned entities where appropriate.
- Enforce tenant scoping in query/service layers; consider PostgreSQL row-level security only as an additional defense after careful design and testing.
- Use soft deletion only where product/legal requirements justify it.
- Define retention and deletion behavior for page content, screenshots, and reports.
- Avoid storing full page HTML unless necessary; minimize sensitive content.

## Indexing
Start with foreign keys, tenant filters, status fields, and time-ordered query patterns. Confirm indexes against actual query plans and workloads.
