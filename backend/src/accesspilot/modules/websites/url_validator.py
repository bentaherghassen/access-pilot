"""SSRF-hardened URL, hostname, port, redirect, and DNS/IP policy validator."""

import asyncio
import ipaddress
import re
import socket
from collections.abc import Iterable
from dataclasses import dataclass
from typing import Protocol
from urllib.parse import urljoin, urlsplit, urlunsplit

from accesspilot.core.errors import ValidationAppError

IPAddress = ipaddress.IPv4Address | ipaddress.IPv6Address

_PROHIBITED_HOST_SUFFIXES = (
    ".localhost",
    ".local",
    ".internal",
    ".arpa",
    ".home.arpa",
)
_PROHIBITED_HOSTNAMES = frozenset(
    {
        "localhost",
        "metadata",
        "metadata.google.internal",
        "instance-data",
    }
)
_PROHIBITED_NETWORKS = (
    ipaddress.ip_network("100.64.0.0/10"),  # CGNAT
    ipaddress.ip_network("192.0.0.0/24"),  # IETF protocol assignments
    ipaddress.ip_network("198.18.0.0/15"),  # Benchmarking
)
_NUMERIC_LABEL_RE = re.compile(r"^(?:\d+|0x[0-9a-f]+)$", re.IGNORECASE)
_VALID_HOST_RE = re.compile(
    r"^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$"
)


class UrlPolicyError(ValidationAppError):
    """Raised when a URL or resolved target violates crawler security policy."""

    def __init__(self, message: str, *, code: str = "UNSAFE_TARGET_URL") -> None:
        super().__init__(
            message=message,
            code=code,
            details=[{"field": "url", "message": message}],
        )


class DnsResolver(Protocol):
    """Port for resolving hostnames to IP addresses."""

    async def resolve(self, host: str, port: int) -> list[IPAddress]:
        """Resolve a hostname and port to a list of IPv4/IPv6 addresses."""


class SystemDnsResolver:
    """Async system DNS resolver using the event loop's non-blocking getaddrinfo."""

    async def resolve(self, host: str, port: int) -> list[IPAddress]:
        loop = asyncio.get_running_loop()
        try:
            infos = await loop.getaddrinfo(
                host,
                port,
                family=socket.AF_UNSPEC,
                type=socket.SOCK_STREAM,
            )
        except socket.gaierror as exc:
            raise UrlPolicyError(
                f"Hostname '{host}' could not be resolved.",
                code="DNS_RESOLUTION_FAILED",
            ) from exc

        addresses: list[IPAddress] = []
        seen: set[str] = set()
        for info in infos:
            sockaddr = info[4]
            if not sockaddr:
                continue
            raw_ip = str(sockaddr[0]).split("%", 1)[0]
            if raw_ip in seen:
                continue
            seen.add(raw_ip)
            addresses.append(ipaddress.ip_address(raw_ip))

        if not addresses:
            raise UrlPolicyError(
                f"Hostname '{host}' did not resolve to any IP addresses.",
                code="DNS_RESOLUTION_FAILED",
            )
        return addresses


def is_prohibited_ip(ip: IPAddress) -> bool:
    """Return True if the IP address falls in any loopback, private, metadata, or reserved range."""
    if isinstance(ip, ipaddress.IPv6Address) and ip.ipv4_mapped is not None:
        ip = ip.ipv4_mapped

    if (
        ip.is_private
        or ip.is_loopback
        or ip.is_link_local
        or ip.is_multicast
        or ip.is_reserved
        or ip.is_unspecified
        or not ip.is_global
    ):
        return True

    return any(ip in network for network in _PROHIBITED_NETWORKS)


@dataclass(frozen=True, slots=True)
class ValidatedTarget:
    """Normalized, DNS-verified target URL safe for bounded crawling."""

    normalized_url: str
    base_url: str
    scheme: str
    host: str
    port: int
    path: str
    resolved_ips: tuple[str, ...]


class UrlPolicyValidator:
    """Validates submitted website and crawl URLs against SSRF and scope policies."""

    def __init__(
        self,
        *,
        dns_resolver: DnsResolver | None = None,
        allowed_ports: Iterable[int] = (80, 443),
    ) -> None:
        self._dns = dns_resolver or SystemDnsResolver()
        self._allowed_ports = frozenset(allowed_ports)

    async def validate_base_url(self, raw_url: str) -> ValidatedTarget:
        """Validate and normalize a website's root base URL."""
        target = await self.validate_url(raw_url)
        normalized_base = urlunsplit(
            (target.scheme, _format_netloc(target), "", "", "")
        )
        return ValidatedTarget(
            normalized_url=normalized_base,
            base_url=normalized_base,
            scheme=target.scheme,
            host=target.host,
            port=target.port,
            path="/",
            resolved_ips=target.resolved_ips,
        )

    async def validate_url(self, raw_url: str) -> ValidatedTarget:
        """Validate scheme, credentials, hostname, port, and resolved DNS IP addresses."""
        candidate = raw_url.strip()
        if not candidate or len(candidate) > 2048:
            raise UrlPolicyError("URL must be between 1 and 2048 characters.")
        if any(ord(ch) < 32 or ch.isspace() for ch in candidate):
            raise UrlPolicyError(
                "URL must not contain whitespace or control characters."
            )

        parsed = urlsplit(candidate)
        scheme = parsed.scheme.lower()
        if scheme not in {"http", "https"}:
            raise UrlPolicyError("Only http and https URLs are allowed.")
        if parsed.username is not None or parsed.password is not None:
            raise UrlPolicyError(
                "URLs containing embedded credentials are not allowed."
            )
        if not parsed.hostname:
            raise UrlPolicyError("URL must include a valid hostname.")

        raw_host = parsed.hostname.rstrip(".").lower()
        try:
            ascii_host = raw_host.encode("idna").decode("ascii").lower()
        except UnicodeError as exc:
            raise UrlPolicyError("URL hostname is not valid IDNA/ASCII.") from exc

        self._validate_hostname(ascii_host)

        try:
            explicit_port = parsed.port
        except ValueError as exc:
            raise UrlPolicyError("URL contains an invalid port.") from exc

        port = (
            explicit_port
            if explicit_port is not None
            else (443 if scheme == "https" else 80)
        )
        if port not in self._allowed_ports:
            raise UrlPolicyError(f"Port {port} is not permitted by crawler policy.")

        resolved = await self._dns.resolve(ascii_host, port)
        for ip in resolved:
            if is_prohibited_ip(ip):
                raise UrlPolicyError(
                    "Target resolves to a prohibited network address.",
                    code="PROHIBITED_NETWORK_DESTINATION",
                )

        path = parsed.path or "/"
        normalized_netloc = (
            f"{ascii_host}:{port}"
            if (scheme == "http" and port != 80) or (scheme == "https" and port != 443)
            else ascii_host
        )
        normalized_url = urlunsplit((scheme, normalized_netloc, path, parsed.query, ""))
        base_url = urlunsplit((scheme, normalized_netloc, "", "", ""))

        return ValidatedTarget(
            normalized_url=normalized_url,
            base_url=base_url,
            scheme=scheme,
            host=ascii_host,
            port=port,
            path=path,
            resolved_ips=tuple(str(ip) for ip in resolved),
        )

    async def validate_crawl_target(
        self,
        raw_url: str,
        *,
        allowed_host: str,
        allowed_path_prefixes: list[str] | None = None,
        excluded_path_prefixes: list[str] | None = None,
    ) -> ValidatedTarget:
        """Validate a crawl target against both SSRF policy and website scope policy."""
        target = await self.validate_url(raw_url)
        if target.host != allowed_host.lower():
            raise UrlPolicyError(
                "Target URL host is outside the registered website host.",
                code="TARGET_OUT_OF_SCOPE",
            )
        if allowed_path_prefixes and not any(
            target.path.startswith(prefix) for prefix in allowed_path_prefixes
        ):
            raise UrlPolicyError(
                "Target URL path is outside allowed path prefixes.",
                code="TARGET_OUT_OF_SCOPE",
            )
        if excluded_path_prefixes and any(
            target.path.startswith(prefix) for prefix in excluded_path_prefixes
        ):
            raise UrlPolicyError(
                "Target URL path matches an excluded path prefix.",
                code="TARGET_OUT_OF_SCOPE",
            )
        return target

    async def validate_redirect_target(
        self,
        *,
        current_url: str,
        location: str,
        allowed_host: str,
        allowed_path_prefixes: list[str] | None = None,
        excluded_path_prefixes: list[str] | None = None,
    ) -> ValidatedTarget:
        """Resolve a redirect Location header safely and revalidate host, scope, and DNS."""
        resolved_location = urljoin(current_url, location.strip())
        return await self.validate_crawl_target(
            resolved_location,
            allowed_host=allowed_host,
            allowed_path_prefixes=allowed_path_prefixes,
            excluded_path_prefixes=excluded_path_prefixes,
        )

    def _validate_hostname(self, host: str) -> None:
        if host in _PROHIBITED_HOSTNAMES or any(
            host.endswith(suffix) for suffix in _PROHIBITED_HOST_SUFFIXES
        ):
            raise UrlPolicyError(
                "Target hostname is prohibited.",
                code="PROHIBITED_NETWORK_DESTINATION",
            )

        # Block raw IP literals (including IPv4, IPv6, and numeric/hex single-label encodings).
        try:
            ipaddress.ip_address(host)
            raise UrlPolicyError(
                "Raw IP addresses are not permitted; provide a public domain name.",
                code="PROHIBITED_NETWORK_DESTINATION",
            )
        except ValueError:
            pass

        labels = host.split(".")
        if any(_NUMERIC_LABEL_RE.match(label) for label in labels) and (
            len(labels) == 1 or all(_NUMERIC_LABEL_RE.match(label) for label in labels)
        ):
            raise UrlPolicyError(
                "Numeric or alternate IP host encodings are not permitted.",
                code="PROHIBITED_NETWORK_DESTINATION",
            )

        if not _VALID_HOST_RE.match(host):
            raise UrlPolicyError("URL hostname must be a valid public domain name.")


def _format_netloc(target: ValidatedTarget) -> str:
    if (target.scheme == "http" and target.port != 80) or (
        target.scheme == "https" and target.port != 443
    ):
        return f"{target.host}:{target.port}"
    return target.host
