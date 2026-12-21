# Security Policy

## Reporting
Until a private security reporting channel is configured, do not publish sensitive vulnerability details in public issues. Contact the maintainers through a verified private channel.

## Security scope
Security review must cover authentication, authorization, tenant isolation, secrets, data handling, browser-worker isolation, SSRF, webhook validation, dependency risk, and operational access.

## Supported versions
No production release has been declared yet. Supported-version policy will be added when releases begin.

## Sensitive data
Never commit credentials, tokens, private keys, customer documents, production database dumps, or personal data. Revoke exposed credentials immediately and investigate potential access.

## Website crawling
Only crawl targets for which the customer has authorization. Apply URL validation, redirect revalidation, DNS/IP checks, network egress restrictions, concurrency limits, timeouts, and resource budgets. Do not access private or metadata networks.

## Vulnerability handling
Acknowledge reports, assess severity and exposure, develop a fix, test the fix, and coordinate disclosure. Avoid publishing exploit details before affected users can update.
