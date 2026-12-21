# Architecture Decision Records

Record significant decisions here. Prefer one dated section per decision.

## ADR-001: Start with a modular monolith
- Status: Proposed
- Context: Early product scope spans several related domains. Immediate microservices would add deployment and consistency costs.
- Decision: Keep the core API as a modular monolith and scale background/browser workers independently.
- Consequences: Simpler development and transactions; modules need disciplined boundaries to avoid a monolith becoming tangled.

## ADR-002: Isolate browser execution
- Status: Proposed
- Context: Customer-controlled URLs and page content are untrusted and can target internal infrastructure.
- Decision: Run browser automation in isolated workers with strict egress controls and bounded resources.
- Consequences: More infrastructure work, but materially reduced risk to API and data systems.

## ADR-003: Automated results are not compliance certification
- Status: Proposed
- Context: Automated accessibility tools cannot evaluate every criterion or user experience.
- Decision: Product language distinguishes automated findings from human-reviewed assessments.
- Consequences: Scores and reports must communicate scope and limitations clearly.
