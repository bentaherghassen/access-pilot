# Code Review Checklist

## Correctness
- Does the implementation meet the requirement?
- Are edge cases and failure states handled?
- Are transaction and concurrency behaviors safe?

## Security
- Is authentication required where appropriate?
- Is authorization checked server-side?
- Can one tenant access another tenant's data?
- Are inputs, URLs, files, and webhook payloads treated as untrusted?
- Are secrets and personal data excluded from logs?
- Are rate limits and resource limits appropriate?

## Accessibility
- Is semantic HTML used?
- Can the feature be operated by keyboard?
- Is focus order and focus restoration correct?
- Are names, labels, and error messages meaningful?
- Are asynchronous updates announced appropriately?

## Maintainability
- Are module boundaries respected?
- Is logic duplicated unnecessarily?
- Are names and types clear?
- Is configuration documented?

## Verification
- Are tests meaningful and deterministic?
- Are negative authorization tests included?
- Were relevant checks actually run?
- Are known limitations documented?
