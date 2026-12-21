# Audit Engine

## Pipeline
1. Validate customer authorization and target policy.
2. Create a bounded crawl job.
3. Discover eligible pages within depth/page/time limits.
4. Execute each page in an isolated browser worker.
5. Inject the locally bundled, pinned axe-core JavaScript asset and execute `axe.run(document)`.
6. Normalize violations and incomplete checks into the versioned internal finding schema.
7. Store bounded evidence with privacy and retention controls.
8. Generate summary and detailed report.
9. Publish completion state and notifications.

## Browser runtime
The browser worker installs the Python Playwright package and its matching Chromium runtime. The worker image obtains axe-core 4.14.1 as a pinned npm package during its build and copies `axe.min.js` into the Python package assets directory. The runner never downloads executable scan code from the customer website or from a public CDN at audit time.

Local development can use the same asset at `web/node_modules/axe-core/axe.min.js` after installing the frontend dependencies, or supply an explicit `axe_script_path` when constructing the runner in tests.

## Result handling
The runner records the axe-core version and Chromium version. It maps violations, incomplete checks, affected selectors, bounded HTML snippets, failure summaries, WCAG tags, and the number of passed rules into the internal payload. Node evidence is capped to avoid unbounded result payloads while preserving the total affected-node count.

## Reproducibility
Record engine and rule versions, viewport, browser version, scan configuration, and timestamp. Avoid storing more page content than necessary.

## Limitations
Dynamic content, authentication-gated flows, user-specific experiences, and manual interaction may not be covered by a basic crawl. Incomplete checks require human review. Automated results do not prove full WCAG conformance.
