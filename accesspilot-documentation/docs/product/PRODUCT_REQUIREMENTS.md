# Product Requirements

## Problem
Teams often lack repeatable visibility into accessibility issues across many pages and releases. Findings may be difficult to prioritize, assign, reproduce, and track over time.

## Solution
AccessPilot provides authorized automated audits, evidence-backed findings, issue workflows, AI-assisted explanations, and scheduled regression monitoring.

## Personas
- Developer: wants actionable findings close to code changes.
- Engineering lead: wants trends, ownership, and release visibility.
- Agency: manages multiple client websites and reports.
- Accessibility specialist: needs evidence, review states, and manual assessment records.
- Organization administrator: manages teams, quotas, and integrations.

## Functional requirements
1. Users can register and manage accounts.
2. Users can create organizations and invite members.
3. Organization members receive role-based permissions.
4. Organizations can create projects and register authorized websites.
5. Users can start bounded audits.
6. The system crawls and analyzes eligible pages in isolated workers.
7. Findings include rule references, impact, page context, and evidence.
8. Users can filter, assign, comment on, and track findings.
9. Users can record human review and remediation status.
10. Users can schedule recurring audits.
11. The system can compare results across runs.
12. AI can explain selected findings and suggest fixes.
13. Users can export reports.
14. Integrations can trigger audits and receive status notifications.
15. Administrators can manage plans, quotas, and platform health.

## Non-functional requirements
- Strong tenant isolation.
- Secure handling of credentials and artifacts.
- Bounded and observable background processing.
- Accessible user interface.
- Clear audit coverage and limitations.
- Reliable backup and recovery.
- Cost controls for browser and AI usage.

## Out of scope for initial MVP
- Automatic production code modification.
- Guaranteed legal compliance or certification.
- Unbounded internet crawling.
- Autonomous browsing of authenticated customer applications without a separately designed authorization flow.
