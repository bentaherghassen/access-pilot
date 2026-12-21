"""Accessibility audit runner abstraction and deterministic finding normalization."""

import asyncio
import hashlib
import re
import uuid
from dataclasses import dataclass, field
from datetime import datetime, timedelta
from pathlib import Path
from typing import Any, Protocol

from accesspilot.core.errors import AppError
from accesspilot.modules.audits.models import (
    Evidence,
    Finding,
    FindingCategory,
    FindingImpact,
    FindingReviewStatus,
)
from accesspilot.modules.websites.url_validator import (
    UrlPolicyValidator,
    ValidatedTarget,
)

_CONTROL_CHARS_RE = re.compile(r"[\x00-\x1f\x7f]+")
_WHITESPACE_RE = re.compile(r"\s+")
_MAX_AXE_RULES = 500
_MAX_AXE_NODES_PER_RULE = 100
_MAX_AXE_SELECTORS_PER_NODE = 20

_IMPACT_MAP: dict[str | None, FindingImpact] = {
    "critical": FindingImpact.CRITICAL,
    "serious": FindingImpact.SERIOUS,
    "moderate": FindingImpact.MODERATE,
    "minor": FindingImpact.MINOR,
}


class BrowserWorkerUnavailableError(AppError):
    """Raised when Playwright browser execution is requested without an installed runtime."""

    def __init__(self) -> None:
        super().__init__(
            code="BROWSER_WORKER_UNAVAILABLE",
            message="Isolated browser worker runtime is not installed in this environment.",
            status_code=503,
        )


class AxeCoreUnavailableError(AppError):
    """Raised when the pinned, locally bundled axe-core asset is unavailable."""

    def __init__(self) -> None:
        super().__init__(
            code="AXE_CORE_UNAVAILABLE",
            message="The bundled axe-core runtime is unavailable in this browser worker.",
            status_code=503,
        )


class AxeCoreExecutionError(AppError):
    """Raised when axe-core cannot complete or returns an invalid result."""

    def __init__(self) -> None:
        super().__init__(
            code="AXE_CORE_EXECUTION_FAILED",
            message="The accessibility rules could not be executed for this page.",
            status_code=502,
        )


@dataclass(frozen=True, slots=True)
class AxeNodeInput:
    """Single DOM node failure reported by axe-core."""

    target_selectors: tuple[str, ...] = ()
    html: str | None = None
    failure_summary: str | None = None


@dataclass(frozen=True, slots=True)
class AxeRuleInput:
    """Normalized representation of one axe-core rule entry (violation or incomplete)."""

    rule_id: str
    impact: str | None
    description: str
    help_text: str
    help_url: str | None = None
    tags: tuple[str, ...] = ()
    nodes: tuple[AxeNodeInput, ...] = ()
    nodes_count: int | None = None


@dataclass(frozen=True, slots=True)
class AxeScanPayload:
    """Raw axe-core scan output for a single page."""

    engine_version: str = "axe-core-4.14.1"
    browser_version: str | None = None
    violations: tuple[AxeRuleInput, ...] = ()
    incomplete: tuple[AxeRuleInput, ...] = ()
    passes_count: int = 0


@dataclass(frozen=True, slots=True)
class PageScanOutput:
    """Output produced by an isolated browser runner for one page."""

    http_status: int
    page_title: str | None = None
    discovered_links: tuple[str, ...] = ()
    redirect_chain: tuple[str, ...] = ()
    axe_payload: AxeScanPayload = field(default_factory=AxeScanPayload)


class AuditRunner(Protocol):
    """Port for isolated browser-based page accessibility scanning."""

    async def scan_page(
        self,
        target: ValidatedTarget,
        *,
        timeout_seconds: int,
        viewport: tuple[int, int],
    ) -> PageScanOutput:
        """Load a validated target in an isolated browser context and run axe-core."""


def _bounded_text(value: Any, *, limit: int) -> str | None:
    if not isinstance(value, str):
        return None
    cleaned = _WHITESPACE_RE.sub(" ", _CONTROL_CHARS_RE.sub(" ", value)).strip()
    return cleaned[:limit] or None


def _parse_axe_rule(raw_rule: Any) -> AxeRuleInput:
    if not isinstance(raw_rule, dict) or not isinstance(raw_rule.get("id"), str):
        raise AxeCoreExecutionError()

    raw_nodes = raw_rule.get("nodes", [])
    if not isinstance(raw_nodes, list):
        raise AxeCoreExecutionError()

    nodes: list[AxeNodeInput] = []
    for raw_node in raw_nodes[:_MAX_AXE_NODES_PER_RULE]:
        if not isinstance(raw_node, dict):
            continue
        raw_target = raw_node.get("target", [])
        selectors = (
            tuple(
                selector[:1024]
                for selector in raw_target[:_MAX_AXE_SELECTORS_PER_NODE]
                if isinstance(selector, str)
            )
            if isinstance(raw_target, list)
            else ()
        )
        nodes.append(
            AxeNodeInput(
                target_selectors=selectors,
                html=_bounded_text(raw_node.get("html"), limit=500),
                failure_summary=_bounded_text(
                    raw_node.get("failureSummary"), limit=1000
                ),
            )
        )

    raw_tags = raw_rule.get("tags", [])
    tags = (
        tuple(tag[:128] for tag in raw_tags[:100] if isinstance(tag, str))
        if isinstance(raw_tags, list)
        else ()
    )
    impact = raw_rule.get("impact")
    return AxeRuleInput(
        rule_id=raw_rule["id"][:128],
        impact=impact[:32] if isinstance(impact, str) else None,
        description=_bounded_text(raw_rule.get("description"), limit=1000) or "",
        help_text=_bounded_text(raw_rule.get("help"), limit=500) or "",
        help_url=_bounded_text(raw_rule.get("helpUrl"), limit=1024),
        tags=tags,
        nodes=tuple(nodes),
        nodes_count=len(raw_nodes),
    )


def parse_axe_results(
    raw_results: Any, *, browser_version: str | None
) -> AxeScanPayload:
    """Convert axe.run() output into bounded, typed AccessPilot scan data."""
    if not isinstance(raw_results, dict):
        raise AxeCoreExecutionError()

    raw_version = raw_results.get("axeVersion")
    if not isinstance(raw_version, str) or not raw_version:
        raise AxeCoreExecutionError()

    violations = raw_results.get("violations")
    incomplete = raw_results.get("incomplete")
    passes_count = raw_results.get("passesCount")
    if (
        not isinstance(violations, list)
        or not isinstance(incomplete, list)
        or not isinstance(passes_count, int)
        or isinstance(passes_count, bool)
        or passes_count < 0
    ):
        raise AxeCoreExecutionError()

    return AxeScanPayload(
        engine_version=raw_version[:64],
        browser_version=browser_version[:64] if browser_version else None,
        violations=tuple(_parse_axe_rule(rule) for rule in violations[:_MAX_AXE_RULES]),
        incomplete=tuple(_parse_axe_rule(rule) for rule in incomplete[:_MAX_AXE_RULES]),
        passes_count=passes_count,
    )


class PlaywrightAxeRunner:
    """Playwright runner using a locally bundled, pinned axe-core script."""

    def __init__(
        self,
        url_validator: UrlPolicyValidator,
        *,
        axe_script_path: Path | None = None,
    ) -> None:
        self._url_validator = url_validator
        package_asset = Path(__file__).parent / "assets" / "axe.min.js"
        repository_asset = (
            Path(__file__).resolve().parents[5]
            / "web"
            / "node_modules"
            / "axe-core"
            / "axe.min.js"
        )
        self._axe_script_path = axe_script_path or (
            package_asset if package_asset.is_file() else repository_asset
        )

    async def scan_page(
        self,
        target: ValidatedTarget,
        *,
        timeout_seconds: int,
        viewport: tuple[int, int],
    ) -> PageScanOutput:
        try:
            from playwright.async_api import async_playwright
        except ImportError as exc:
            raise BrowserWorkerUnavailableError() from exc

        if not self._axe_script_path.is_file():
            raise AxeCoreUnavailableError()

        timeout_ms = timeout_seconds * 1000
        async with async_playwright() as pw:
            browser = await pw.chromium.launch(
                headless=True,
                args=["--no-sandbox", "--disable-dev-shm-usage"],
            )
            try:
                context = await browser.new_context(
                    viewport={"width": viewport[0], "height": viewport[1]},
                    accept_downloads=False,
                    ignore_https_errors=False,
                )
                page = await context.new_page()
                page.set_default_timeout(timeout_ms)

                redirect_chain: list[str] = []

                async def _route_handler(route: Any) -> None:
                    req_url = str(route.request.url)
                    try:
                        await self._url_validator.validate_url(req_url)
                    except Exception:
                        await route.abort()
                        return
                    if route.request.is_navigation_request():
                        redirect_chain.append(req_url)
                    await route.continue_()

                await page.route("**/*", _route_handler)
                response = await page.goto(
                    target.normalized_url,
                    wait_until="networkidle",
                    timeout=timeout_ms,
                )
                http_status = int(response.status) if response is not None else 200
                title = await page.title()

                raw_links = await page.eval_on_selector_all(
                    "a[href]",
                    "els => els.map(e => e.getAttribute('href')).filter(Boolean)",
                )
                links = tuple(str(link) for link in raw_links[:200])

                try:
                    await page.add_script_tag(path=str(self._axe_script_path))
                    raw_axe_results = await asyncio.wait_for(
                        page.evaluate(
                            """async () => {
                                if (!window.axe || typeof window.axe.run !== "function") {
                                    throw new Error("axe-core did not initialize");
                                }
                                const results = await window.axe.run(document);
                                return {
                                    axeVersion: window.axe.version,
                                    violations: results.violations,
                                    incomplete: results.incomplete,
                                    passesCount: results.passes.length
                                };
                            }"""
                        ),
                        timeout=timeout_seconds,
                    )
                    axe_payload = parse_axe_results(
                        raw_axe_results,
                        browser_version=browser.version,
                    )
                except Exception as exc:
                    raise AxeCoreExecutionError() from exc

                return PageScanOutput(
                    http_status=http_status,
                    page_title=title[:512] if title else None,
                    discovered_links=links,
                    redirect_chain=tuple(redirect_chain),
                    axe_payload=axe_payload,
                )
            finally:
                await browser.close()


def sanitize_html_snippet(raw_html: str | None, *, max_length: int = 500) -> str | None:
    """Strip control characters, collapse whitespace, and truncate captured HTML snippets."""
    if not raw_html:
        return None
    cleaned = _CONTROL_CHARS_RE.sub(" ", raw_html)
    cleaned = _WHITESPACE_RE.sub(" ", cleaned).strip()
    if not cleaned:
        return None
    if len(cleaned) > max_length:
        return cleaned[: max_length - 3] + "..."
    return cleaned


def compute_finding_fingerprint(
    *,
    rule_id: str,
    page_url: str,
    target_selector: str | None,
) -> str:
    """Build a deterministic SHA-256 fingerprint for cross-audit issue tracking."""
    raw = f"{rule_id}|{page_url}|{target_selector or ''}"
    return hashlib.sha256(raw.encode("utf-8")).hexdigest()


@dataclass(slots=True)
class NormalizedPageFindings:
    """Normalized Finding + Evidence records and summary counts for one page."""

    findings: list[tuple[Finding, Evidence | None]]
    critical_count: int = 0
    serious_count: int = 0
    moderate_count: int = 0
    minor_count: int = 0
    passes_count: int = 0
    incomplete_count: int = 0


def normalize_axe_results(
    *,
    organization_id: uuid.UUID,
    audit_id: uuid.UUID,
    audit_page_id: uuid.UUID,
    website_id: uuid.UUID,
    page_url: str,
    payload: AxeScanPayload,
    now: datetime,
    evidence_retention_days: int = 90,
) -> NormalizedPageFindings:
    """Normalize axe-core violations and incomplete checks into versioned Finding + Evidence."""
    result = NormalizedPageFindings(
        findings=[],
        passes_count=max(0, payload.passes_count),
        incomplete_count=len(payload.incomplete),
    )
    retention_until = now + timedelta(days=evidence_retention_days)

    def _ingest_rule(rule: AxeRuleInput, category: FindingCategory) -> None:
        impact_enum = _IMPACT_MAP.get(
            rule.impact.lower() if rule.impact else None,
            FindingImpact.UNKNOWN,
        )
        if category == FindingCategory.AUTOMATED_VIOLATION:
            if impact_enum == FindingImpact.CRITICAL:
                result.critical_count += 1
            elif impact_enum == FindingImpact.SERIOUS:
                result.serious_count += 1
            elif impact_enum == FindingImpact.MODERATE:
                result.moderate_count += 1
            elif impact_enum == FindingImpact.MINOR:
                result.minor_count += 1

        nodes = rule.nodes or (AxeNodeInput(),)
        first_node = nodes[0]
        selector = (
            " > ".join(first_node.target_selectors)[:1024]
            if first_node.target_selectors
            else None
        )
        finding = Finding(
            organization_id=organization_id,
            audit_id=audit_id,
            audit_page_id=audit_page_id,
            website_id=website_id,
            fingerprint=compute_finding_fingerprint(
                rule_id=rule.rule_id,
                page_url=page_url,
                target_selector=selector,
            ),
            rule_id=rule.rule_id[:128],
            rule_version=payload.engine_version[:64],
            result_category=category.value,
            impact=impact_enum.value,
            description=rule.description,
            help_text=rule.help_text[:500],
            help_url=rule.help_url[:1024] if rule.help_url else None,
            wcag_tags=list(rule.tags),
            page_url=page_url[:2048],
            target_selector=selector,
            affected_nodes_count=rule.nodes_count if rule.nodes_count is not None else len(nodes),
            review_status=FindingReviewStatus.OPEN.value,
            first_seen_at=now,
            last_seen_at=now,
        )
        snippet = sanitize_html_snippet(first_node.html)
        failure_summary = sanitize_html_snippet(
            first_node.failure_summary, max_length=1000
        )
        evidence: Evidence | None = None
        if snippet is not None or failure_summary is not None:
            evidence = Evidence(
                organization_id=organization_id,
                finding_id=uuid.uuid4(),  # Linked after finding flush
                html_snippet=snippet,
                failure_summary=failure_summary,
                retention_expires_at=retention_until,
            )
        result.findings.append((finding, evidence))

    for violation in payload.violations:
        _ingest_rule(violation, FindingCategory.AUTOMATED_VIOLATION)
    for incomplete in payload.incomplete:
        _ingest_rule(incomplete, FindingCategory.NEEDS_REVIEW)

    return result
