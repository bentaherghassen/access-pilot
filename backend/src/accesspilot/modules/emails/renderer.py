"""Safe HTML sanitization, placeholder rendering, and log redaction for email templates."""

from dataclasses import dataclass
import html
import re
from urllib.parse import urlparse

_PLACEHOLDER_RE = re.compile(r"\{\{\s*([a-zA-Z0-9_]+)\s*\}\}")
_DANGEROUS_BLOCK_RE = re.compile(
    r"<\s*(script|iframe|object|embed|applet|form|style)\b[^>]*>.*?<\s*/\s*\1\s*>",
    flags=re.IGNORECASE | re.DOTALL,
)
_DANGEROUS_VOID_RE = re.compile(
    r"<\s*(?:script|iframe|object|embed|applet|meta|base|link)\b[^>]*?/?>",
    flags=re.IGNORECASE,
)
_EVENT_ATTR_RE = re.compile(
    r"""\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)""",
    flags=re.IGNORECASE,
)
_UNSAFE_URI_ATTR_RE = re.compile(
    r"""(\b(?:href|src|action|xlink:href)\s*=\s*)(["'])\s*(?:javascript:|vbscript:|data:text/html)[^"']*\2""",
    flags=re.IGNORECASE,
)
_UNSAFE_URI_UNQUOTED_RE = re.compile(
    r"""(\b(?:href|src|action|xlink:href)\s*=\s*)(?:javascript:|vbscript:|data:text/html)[^\s>]+""",
    flags=re.IGNORECASE,
)
_HEADER_BREAKS_RE = re.compile(r"[\r\n]+")

_URL_KEYS = frozenset({"action_url", "sessions_url", "login_url"})


@dataclass(frozen=True, slots=True)
class RenderedEmail:
    """Rendered subject, HTML body, plain-text body, and token-redacted preview."""

    subject: str
    html_body: str
    text_body: str
    redacted_preview_text: str


def safe_email_url(value: str) -> str:
    """Allow only http/https URLs for links embedded inside emails."""
    candidate = value.strip()
    parsed = urlparse(candidate)
    if parsed.scheme.lower() in {"http", "https"} and parsed.netloc:
        return candidate
    return "#"


def sanitize_email_html(raw_html: str) -> str:
    """Remove executable tags, event handlers, and unsafe URI schemes from email HTML."""
    cleaned = _DANGEROUS_BLOCK_RE.sub("", raw_html)
    cleaned = _DANGEROUS_VOID_RE.sub("", cleaned)
    cleaned = _EVENT_ATTR_RE.sub("", cleaned)
    cleaned = _UNSAFE_URI_ATTR_RE.sub(r'\1"#"', cleaned)
    cleaned = _UNSAFE_URI_UNQUOTED_RE.sub(r'\1"#"', cleaned)
    return cleaned.strip()


def sanitize_subject(raw_subject: str) -> str:
    """Strip CR/LF line breaks to prevent SMTP header injection."""
    return _HEADER_BREAKS_RE.sub(" ", raw_subject).strip()[:250]


def _substitute(template: str, values: dict[str, str]) -> str:
    def _replace(match: re.Match[str]) -> str:
        key = match.group(1)
        if key in values:
            return values[key]
        return match.group(0)

    return _PLACEHOLDER_RE.sub(_replace, template)


def redact_email_preview(rendered_text: str, raw_token: str | None = None) -> str:
    """Redact opaque tokens and token query parameters before persisting delivery previews."""
    redacted = rendered_text
    if raw_token:
        redacted = redacted.replace(raw_token, "[TOKEN_REDACTED]")
    redacted = re.sub(r"([?&](?:token|invite_token)=)[^&\s]+", r"\1[TOKEN_REDACTED]", redacted)
    return redacted[:2000]


def render_template_bundle(
    *,
    subject: str,
    html_body: str,
    text_body: str,
    context: dict[str, str],
    raw_token: str | None = None,
) -> RenderedEmail:
    """Render subject, sanitized HTML, plain text, and token-redacted preview safely."""
    normalized_context: dict[str, str] = {}
    escaped_html_context: dict[str, str] = {}

    for key, raw_val in context.items():
        val = str(raw_val)
        if key in _URL_KEYS:
            val = safe_email_url(val)
        normalized_context[key] = val
        escaped_html_context[key] = html.escape(val, quote=True)

    rendered_subject = sanitize_subject(_substitute(subject, normalized_context))
    sanitized_html = sanitize_email_html(html_body)
    rendered_html = sanitize_email_html(_substitute(sanitized_html, escaped_html_context))
    rendered_text = _substitute(text_body, normalized_context)
    preview_text = redact_email_preview(rendered_text, raw_token=raw_token)

    return RenderedEmail(
        subject=rendered_subject,
        html_body=rendered_html,
        text_body=rendered_text,
        redacted_preview_text=preview_text,
    )
