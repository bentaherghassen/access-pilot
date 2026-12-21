# Testing Instructions for Agents

1. Inspect project manifests to identify the actual test commands; do not invent commands.
2. Run the smallest relevant test suite first.
3. Run broader tests when practical.
4. Include negative tests for permission failures and cross-tenant access.
5. Mock external AI, email, billing, and GitHub services in normal CI.
6. Keep browser tests isolated and deterministic.
7. Do not use real customer websites or credentials in tests.
8. Record command, result, and any skipped tests in the final summary.
9. A skipped or unrun test is not a passing test.
10. For crawler tests, include prohibited destinations, redirects, DNS resolution changes, timeouts, and resource-limit cases using controlled fixtures.
