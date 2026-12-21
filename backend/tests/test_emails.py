"""Tests for editable email templates, safe rendering, SMTP config, and delivery logs."""

from types import SimpleNamespace
from unittest.mock import patch

from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from accesspilot.core.config import Settings
from accesspilot.modules.auth.email import ConfiguredEmailDispatcher
from accesspilot.modules.emails.renderer import (
    render_template_bundle,
    sanitize_email_html,
)
from tests.conftest import auth_headers, register_user


async def _create_org(client: AsyncClient, access_token: str, name: str = "Mail Org") -> dict:
    resp = await client.post(
        "/api/v1/organizations",
        headers=auth_headers(access_token),
        json={"name": name},
    )
    assert resp.status_code == 201, resp.text
    return resp.json()


def test_renderer_escapes_html_strips_scripts_and_prevents_header_injection() -> None:
    rendered = render_template_bundle(
        subject="Alert for {{full_name}}\r\nBcc: evil@example.com",
        html_body=(
            '<p onclick="alert(1)">Hello {{full_name}}</p>'
            '<script>alert("xss")</script>'
            '<a href="javascript:alert(1)">bad</a>'
            '<a href="{{action_url}}">Verify</a>'
        ),
        text_body="Hello {{full_name}}, token={{token}} link={{action_url}}",
        context={
            "full_name": "<img src=x onerror=alert(1)>",
            "token": "secret-raw-token-123",
            "action_url": "https://app.example.com/verify-email?token=secret-raw-token-123",
        },
        raw_token="secret-raw-token-123",
    )

    assert "\r" not in rendered.subject
    assert "\n" not in rendered.subject
    assert "<script" not in rendered.html_body.lower()
    assert "onclick=" not in rendered.html_body.lower()
    assert "javascript:" not in rendered.html_body.lower()
    assert "&lt;img src=x onerror=alert(1)&gt;" in rendered.html_body
    assert "secret-raw-token-123" not in rendered.redacted_preview_text
    assert "[TOKEN_REDACTED]" in rendered.redacted_preview_text


def test_sanitize_email_html_removes_dangerous_elements() -> None:
    cleaned = sanitize_email_html(
        '<div>Hi</div><iframe src="https://evil.test"></iframe><form><input></form>'
    )
    assert cleaned == "<div>Hi</div>"


async def test_email_templates_crud_preview_test_and_rbac(
    client: AsyncClient,
    test_settings: Settings,
    db_session_factory: async_sessionmaker[AsyncSession],
    email_dispatcher,
) -> None:
    owner = await register_user(client, email="owner-mail@example.com", full_name="Owner User")
    owner_token = owner["tokens"]["access_token"]
    org = await _create_org(client, owner_token)
    org_id = org["id"]

    # Configure real template-aware dispatcher on app for this test
    client._transport.app.state.email_dispatcher = ConfiguredEmailDispatcher(  # type: ignore[attr-defined]
        settings=test_settings,
        session_factory=db_session_factory,
    )

    # List defaults
    list_resp = await client.get(
        "/api/v1/email-templates",
        headers=auth_headers(owner_token, organization_id=org_id),
    )
    assert list_resp.status_code == 200
    keys = {item["template_key"] for item in list_resp.json()}
    assert keys == {
        "login_alert",
        "email_verification",
        "password_reset",
        "password_changed",
        "organization_invitation",
    }
    assert all(item["is_customized"] is False for item in list_resp.json())

    # Edit login_alert template
    update_resp = await client.put(
        "/api/v1/email-templates/login_alert",
        headers=auth_headers(owner_token, organization_id=org_id),
        json={
            "subject": "Custom Login Alert for {{full_name}}",
            "html_body": "<p>Custom alert: {{email}} signed in from {{ip_address}}</p>",
            "text_body": "Custom alert: {{email}} signed in from {{ip_address}}",
            "is_active": True,
        },
    )
    assert update_resp.status_code == 200
    assert update_resp.json()["is_customized"] is True
    assert update_resp.json()["subject"] == "Custom Login Alert for {{full_name}}"

    # Preview edited draft
    preview_resp = await client.post(
        "/api/v1/email-templates/login_alert/preview",
        headers=auth_headers(owner_token, organization_id=org_id),
        json={
            "subject": "Preview {{full_name}}",
            "html_body": "<p>{{email}}</p><script>bad()</script>",
            "text_body": "Preview {{email}}",
        },
    )
    assert preview_resp.status_code == 200
    assert preview_resp.json()["subject"] == "Preview Ada Lovelace"
    assert "<script" not in preview_resp.json()["html_body"].lower()

    # Send test email & verify delivery log records it
    test_resp = await client.post(
        "/api/v1/email-templates/login_alert/test",
        headers=auth_headers(owner_token, organization_id=org_id),
        json={"recipient_email": "qa-team@example.com"},
    )
    assert test_resp.status_code == 200
    assert test_resp.json()["status"] == "queued_local"

    # Real login uses the edited org template and logs delivery
    login_resp = await client.post(
        "/api/v1/auth/login",
        json={"email": "owner-mail@example.com", "password": "StrongPass123!"},
    )
    assert login_resp.status_code == 200

    logs_resp = await client.get(
        "/api/v1/email-templates/logs",
        headers=auth_headers(owner_token, organization_id=org_id),
    )
    assert logs_resp.status_code == 200
    subjects = [entry["subject"] for entry in logs_resp.json()["items"]]
    assert "Custom Login Alert for Owner User" in subjects
    assert "[Test] Custom Login Alert for Ada Lovelace" in subjects

    # Reset customized template back to default
    reset_resp = await client.delete(
        "/api/v1/email-templates/login_alert",
        headers=auth_headers(owner_token, organization_id=org_id),
    )
    assert reset_resp.status_code == 200
    assert reset_resp.json()["is_customized"] is False

    # Non-admin active member cannot read/edit templates
    _ = email_dispatcher
    member = await register_user(client, email="member-mail@example.com")
    member_token = member["tokens"]["access_token"]
    invite = await client.post(
        f"/api/v1/organizations/{org_id}/invitations",
        headers=auth_headers(owner_token),
        json={"email": "member-mail@example.com", "role": "member"},
    )
    assert invite.status_code == 201
    forbidden = await client.get(
        "/api/v1/email-templates",
        headers=auth_headers(member_token, organization_id=org_id),
    )
    assert forbidden.status_code == 403


async def test_configured_dispatcher_uses_smtp_when_configured(
    test_settings: Settings,
    db_session_factory: async_sessionmaker[AsyncSession],
) -> None:
    smtp_settings = test_settings.model_copy(
        update={
            "email_provider": "smtp",
            "smtp_host": "smtp.example.com",
            "smtp_port": 587,
            "smtp_username": "apikey",
            "smtp_password": "smtp-secret-value",
            "smtp_use_tls": True,
        }
    )
    dispatcher = ConfiguredEmailDispatcher(
        settings=smtp_settings,
        session_factory=db_session_factory,
    )
    fake_smtp = SimpleNamespace(
        starttls=lambda: None,
        login=lambda _u, _p: None,
        send_message=lambda msg: sent_messages.append(msg),
    )
    sent_messages: list[object] = []

    class _FakeSmtpCtx:
        def __init__(self, *_args: object, **_kwargs: object) -> None:
            pass

        def __enter__(self) -> SimpleNamespace:
            return fake_smtp

        def __exit__(self, *_args: object) -> None:
            return None

    with patch("accesspilot.modules.auth.email.smtplib.SMTP", _FakeSmtpCtx):
        await dispatcher.send_password_reset_email(
            recipient_email="user@example.com",
            raw_token="reset-token-abc",
            full_name="Grace Hopper",
        )

    assert len(sent_messages) == 1
