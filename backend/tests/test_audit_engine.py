"""Unit tests for the Playwright and axe-core audit runner."""

import sys
from pathlib import Path
from types import ModuleType, SimpleNamespace

import pytest

from accesspilot.modules.audits.engine import (
    AxeCoreExecutionError,
    AxeCoreUnavailableError,
    PlaywrightAxeRunner,
    parse_axe_results,
)
from accesspilot.modules.websites.url_validator import ValidatedTarget


def test_parse_axe_results_maps_violations_incomplete_and_passes() -> None:
    payload = parse_axe_results(
        {
            "axeVersion": "4.14.1",
            "passesCount": 17,
            "violations": [
                {
                    "id": "image-alt",
                    "impact": "critical",
                    "description": "Images must have alternate text.",
                    "help": "Add alternative text to images.",
                    "helpUrl": "https://dequeuniversity.com/rules/axe/4.14/image-alt",
                    "tags": ["wcag2a", "wcag111"],
                    "nodes": [
                        {
                            "target": ["main", "img.hero"],
                            "html": '<img class="hero" src="/hero.png">',
                            "failureSummary": "Element has no alt attribute.",
                        }
                    ],
                }
            ],
            "incomplete": [
                {
                    "id": "color-contrast",
                    "impact": "serious",
                    "description": "Contrast requires review.",
                    "help": "Review text contrast.",
                    "tags": ["wcag2aa"],
                    "nodes": [{"target": ["header", "a.cta"]}],
                }
            ],
        },
        browser_version="Chromium 158.0",
    )

    assert payload.engine_version == "4.14.1"
    assert payload.browser_version == "Chromium 158.0"
    assert payload.passes_count == 17
    assert len(payload.violations) == 1
    assert payload.violations[0].rule_id == "image-alt"
    assert payload.violations[0].impact == "critical"
    assert payload.violations[0].nodes[0].target_selectors == ("main", "img.hero")
    assert payload.violations[0].nodes_count == 1
    assert len(payload.incomplete) == 1
    assert payload.incomplete[0].rule_id == "color-contrast"


def test_parse_axe_results_bounds_node_evidence_but_preserves_total_count() -> None:
    raw_nodes = [{"target": [f"#item-{index}"]} for index in range(150)]
    payload = parse_axe_results(
        {
            "axeVersion": "4.14.1",
            "passesCount": 0,
            "violations": [
                {
                    "id": "image-alt",
                    "impact": "serious",
                    "description": "Description",
                    "help": "Help",
                    "nodes": raw_nodes,
                }
            ],
            "incomplete": [],
        },
        browser_version=None,
    )

    rule = payload.violations[0]
    assert len(rule.nodes) == 100
    assert rule.nodes_count == 150


@pytest.mark.parametrize(
    "raw_results",
    [
        None,
        {},
        {"axeVersion": "4.14.1", "violations": [], "incomplete": [], "passesCount": -1},
        {"axeVersion": "4.14.1", "violations": {}, "incomplete": [], "passesCount": 0},
    ],
)
def test_parse_axe_results_rejects_invalid_payload(raw_results: object) -> None:
    with pytest.raises(AxeCoreExecutionError):
        parse_axe_results(raw_results, browser_version=None)


@pytest.mark.asyncio
async def test_playwright_runner_injects_local_axe_and_executes_rules(
    monkeypatch: pytest.MonkeyPatch, tmp_path: Path
) -> None:
    axe_script = tmp_path / "axe.min.js"
    axe_script.write_text("window.axe = { run: async () => ({}) };", encoding="utf-8")
    axe_output = {
        "axeVersion": "4.14.1",
        "passesCount": 3,
        "violations": [
            {
                "id": "button-name",
                "impact": "serious",
                "description": "Buttons must have discernible text.",
                "help": "Add an accessible name.",
                "tags": ["wcag2a", "wcag412"],
                "nodes": [{"target": ["button.icon-only"], "html": "<button></button>"}],
            }
        ],
        "incomplete": [],
    }

    class FakePage:
        def __init__(self) -> None:
            self.script_path: str | None = None
            self.evaluated = False

        def set_default_timeout(self, timeout: int) -> None:
            self.timeout = timeout

        async def route(self, pattern: str, handler: object) -> None:
            self.route_pattern = pattern
            self.route_handler = handler

        async def goto(self, url: str, **kwargs: object):
            return SimpleNamespace(status=200)

        async def title(self) -> str:
            return "Example"

        async def eval_on_selector_all(self, selector: str, expression: str):
            return ["/about"]

        async def add_script_tag(self, *, path: str) -> None:
            self.script_path = path

        async def evaluate(self, expression: str):
            self.evaluated = True
            return axe_output

    page = FakePage()

    class FakeBrowser:
        version = "Chromium 158.0"

        async def new_context(self, **kwargs):
            return SimpleNamespace(new_page=lambda: fake_async_value(page))

        async def close(self) -> None:
            return None

    class FakeChromium:
        async def launch(self, **kwargs):
            return FakeBrowser()

    class FakePlaywrightManager:
        async def __aenter__(self):
            return SimpleNamespace(chromium=FakeChromium())

        async def __aexit__(self, *args):
            return None

    async def fake_async_value(value):
        return value

    fake_module = ModuleType("playwright.async_api")
    fake_module.async_playwright = lambda: FakePlaywrightManager()
    monkeypatch.setitem(sys.modules, "playwright", ModuleType("playwright"))
    monkeypatch.setitem(sys.modules, "playwright.async_api", fake_module)

    validator = SimpleNamespace(validate_url=None)
    runner = PlaywrightAxeRunner(validator, axe_script_path=axe_script)
    target = ValidatedTarget(
        normalized_url="https://example.com/",
        base_url="https://example.com",
        scheme="https",
        host="example.com",
        port=443,
        path="/",
        resolved_ips=("93.184.216.34",),
    )

    output = await runner.scan_page(
        target,
        timeout_seconds=10,
        viewport=(1280, 800),
    )

    assert page.script_path == str(axe_script)
    assert page.evaluated is True
    assert output.http_status == 200
    assert output.page_title == "Example"
    assert output.discovered_links == ("/about",)
    assert output.axe_payload.engine_version == "4.14.1"
    assert output.axe_payload.passes_count == 3
    assert output.axe_payload.violations[0].rule_id == "button-name"


@pytest.mark.asyncio
async def test_runner_fails_closed_when_axe_asset_is_missing(
    tmp_path: Path,
) -> None:
    runner = PlaywrightAxeRunner(
        SimpleNamespace(validate_url=None),
        axe_script_path=tmp_path / "missing-axe.min.js",
    )
    target = ValidatedTarget(
        normalized_url="https://example.com/",
        base_url="https://example.com",
        scheme="https",
        host="example.com",
        port=443,
        path="/",
        resolved_ips=("93.184.216.34",),
    )

    with pytest.raises(AxeCoreUnavailableError):
        await runner.scan_page(target, timeout_seconds=10, viewport=(1280, 800))
