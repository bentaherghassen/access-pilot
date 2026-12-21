"""Tests for SSRF defenses, DNS rebinding, redirect revalidation, and scope policies."""

import ipaddress

import pytest

from accesspilot.modules.websites.url_validator import (
    IPAddress,
    UrlPolicyError,
    UrlPolicyValidator,
)


class SequenceDnsResolver:
    """Stub DNS resolver returning queued responses to simulate DNS rebinding."""

    def __init__(self, responses: list[list[IPAddress]]) -> None:
        self._responses = list(responses)
        self._calls = 0

    async def resolve(self, host: str, port: int) -> list[IPAddress]:
        _ = (host, port)
        idx = min(self._calls, len(self._responses) - 1)
        self._calls += 1
        return self._responses[idx]


@pytest.mark.parametrize(
    "bad_url",
    [
        "file:///etc/passwd",
        "javascript:alert(1)",
        "ftp://example.com/resource",
        "https://user:secret@example.com/admin",
        "http://localhost/admin",
        "http://sub.localhost/admin",
        "https://service.internal/health",
        "https://printer.local/",
        "http://metadata.google.internal/computeMetadata/v1/",
        "http://127.0.0.1/",
        "http://169.254.169.254/latest/meta-data/",
        "http://[::1]/",
        "http://2130706433/",
        "http://0x7f000001/",
        "https://example.com:8443/",
        "https://example.com:22/",
        "https://example.com/path\nnewline",
    ],
)
async def test_rejects_prohibited_urls_schemes_ports_and_encodings(
    bad_url: str,
) -> None:
    validator = UrlPolicyValidator(
        dns_resolver=SequenceDnsResolver([[ipaddress.ip_address("93.184.216.34")]]),
    )
    with pytest.raises(UrlPolicyError):
        await validator.validate_url(bad_url)


@pytest.mark.parametrize(
    "prohibited_ip",
    [
        "127.0.0.1",
        "10.0.0.1",
        "172.16.5.4",
        "192.168.1.10",
        "169.254.169.254",
        "100.64.0.1",
        "0.0.0.0",  # noqa: S104
        "224.0.0.1",
        "::1",
        "fc00::1",
        "fe80::1",
        "::ffff:169.254.169.254",
    ],
)
async def test_rejects_prohibited_resolved_ip_ranges(prohibited_ip: str) -> None:
    validator = UrlPolicyValidator(
        dns_resolver=SequenceDnsResolver(
            [
                [
                    ipaddress.ip_address("93.184.216.34"),
                    ipaddress.ip_address(prohibited_ip),
                ]
            ]
        ),
    )
    with pytest.raises(UrlPolicyError) as exc_info:
        await validator.validate_url("https://example.com/")
    assert exc_info.value.code == "PROHIBITED_NETWORK_DESTINATION"


async def test_detects_dns_rebinding_across_requests_and_redirects() -> None:
    rebinding_resolver = SequenceDnsResolver(
        [
            [ipaddress.ip_address("93.184.216.34")],  # Initial check: public IP
            [ipaddress.ip_address("127.0.0.1")],  # Redirect / re-check: loopback!
        ]
    )
    validator = UrlPolicyValidator(dns_resolver=rebinding_resolver)

    first = await validator.validate_crawl_target(
        "https://example.com/start",
        allowed_host="example.com",
    )
    assert first.host == "example.com"

    with pytest.raises(UrlPolicyError) as exc_info:
        await validator.validate_redirect_target(
            current_url="https://example.com/start",
            location="/next",
            allowed_host="example.com",
        )
    assert exc_info.value.code == "PROHIBITED_NETWORK_DESTINATION"


async def test_enforces_host_and_path_prefix_scope_and_blocks_foreign_redirects() -> (
    None
):
    validator = UrlPolicyValidator(
        dns_resolver=SequenceDnsResolver([[ipaddress.ip_address("93.184.216.34")]]),
    )

    ok = await validator.validate_crawl_target(
        "https://example.com/docs/accessibility",
        allowed_host="example.com",
        allowed_path_prefixes=["/docs"],
        excluded_path_prefixes=["/docs/private"],
    )
    assert ok.path == "/docs/accessibility"

    # Excluded prefix blocked
    with pytest.raises(UrlPolicyError) as exc_excl:
        await validator.validate_crawl_target(
            "https://example.com/docs/private/secret",
            allowed_host="example.com",
            allowed_path_prefixes=["/docs"],
            excluded_path_prefixes=["/docs/private"],
        )
    assert exc_excl.value.code == "TARGET_OUT_OF_SCOPE"

    # Foreign redirect host blocked
    with pytest.raises(UrlPolicyError) as exc_redir:
        await validator.validate_redirect_target(
            current_url="https://example.com/docs/accessibility",
            location="https://evil.example.org/phish",
            allowed_host="example.com",
        )
    assert exc_redir.value.code == "TARGET_OUT_OF_SCOPE"
