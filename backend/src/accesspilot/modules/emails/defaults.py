"""Built-in accessible HTML and plain-text email template defaults."""

from dataclasses import dataclass

from accesspilot.modules.emails.models import EmailTemplateType


@dataclass(frozen=True, slots=True)
class EmailTemplateDefault:
    """Default metadata and body content for a transactional email template."""

    template_key: EmailTemplateType
    name: str
    description: str
    subject: str
    html_body: str
    text_body: str
    variables: tuple[str, ...]
    sample_context: dict[str, str]


def _wrap_html(title: str, content_html: str) -> str:
    return f"""<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>{title}</title>
</head>
<body style="margin:0;padding:24px;background-color:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#0f172a;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;margin:0 auto;background-color:#ffffff;border:1px solid #e2e8f0;border-radius:12px;">
    <tr>
      <td style="padding:24px 28px;border-bottom:1px solid #e2e8f0;background-color:#0f172a;color:#ffffff;border-radius:12px 12px 0 0;">
        <strong style="font-size:16px;letter-spacing:-0.01em;">{{{{app_name}}}}</strong>
      </td>
    </tr>
    <tr>
      <td style="padding:28px;font-size:14px;line-height:1.6;color:#334155;">
        {content_html}
      </td>
    </tr>
    <tr>
      <td style="padding:18px 28px;border-top:1px solid #e2e8f0;font-size:12px;color:#64748b;background-color:#f8fafc;border-radius:0 0 12px 12px;">
        Automated security and workspace notification from {{{{app_name}}}}.
      </td>
    </tr>
  </table>
</body>
</html>"""


DEFAULT_EMAIL_TEMPLATES: dict[EmailTemplateType, EmailTemplateDefault] = {
    EmailTemplateType.LOGIN_ALERT: EmailTemplateDefault(
        template_key=EmailTemplateType.LOGIN_ALERT,
        name="Login Security Alert",
        description="Sent automatically when a user signs in to notify them of session metadata.",
        subject="New sign-in to your {{app_name}} account",
        html_body=_wrap_html(
            "New sign-in alert",
            """<h1 style="margin:0 0 12px;font-size:20px;color:#0f172a;">New sign-in detected</h1>
<p style="margin:0 0 16px;">Hello {{full_name}},</p>
<p style="margin:0 0 16px;">Your {{app_name}} account (<strong>{{email}}</strong>) was just signed in to.</p>
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:0 0 20px;background-color:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;">
  <tr><td style="padding:12px 16px;font-size:13px;"><strong>Time (UTC):</strong> {{login_time}}</td></tr>
  <tr><td style="padding:12px 16px;border-top:1px solid #e2e8f0;font-size:13px;"><strong>IP address:</strong> {{ip_address}}</td></tr>
  <tr><td style="padding:12px 16px;border-top:1px solid #e2e8f0;font-size:13px;"><strong>Client / Device:</strong> {{user_agent}}</td></tr>
</table>
<p style="margin:0 0 20px;">If this was you, no action is needed. If you do not recognize this sign-in, review your active sessions and reset your password immediately.</p>
<p style="margin:0;">
  <a href="{{sessions_url}}" style="display:inline-block;padding:10px 18px;background-color:#0f172a;color:#ffffff;text-decoration:none;border-radius:8px;font-weight:600;font-size:13px;">Review Active Sessions</a>
</p>""",
        ),
        text_body=(
            "Hello {{full_name}},\n\n"
            "Your {{app_name}} account ({{email}}) was just signed in to.\n\n"
            "Time (UTC): {{login_time}}\n"
            "IP address: {{ip_address}}\n"
            "Client / Device: {{user_agent}}\n\n"
            "If this was you, no action is required. Otherwise review your active sessions: {{sessions_url}}\n"
        ),
        variables=(
            "app_name",
            "full_name",
            "email",
            "login_time",
            "ip_address",
            "user_agent",
            "sessions_url",
        ),
        sample_context={
            "app_name": "AccessPilot",
            "full_name": "Ada Lovelace",
            "email": "ada@example.com",
            "login_time": "2026-12-16 22:30:00 UTC",
            "ip_address": "198.51.100.42",
            "user_agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X) Chrome/131.0",
            "sessions_url": "http://localhost:5173/settings",
        },
    ),
    EmailTemplateType.EMAIL_VERIFICATION: EmailTemplateDefault(
        template_key=EmailTemplateType.EMAIL_VERIFICATION,
        name="Email Verification",
        description="Sent upon registration or when verification is resent to confirm ownership of the email address.",
        subject="Verify your {{app_name}} email address",
        html_body=_wrap_html(
            "Verify your email",
            """<h1 style="margin:0 0 12px;font-size:20px;color:#0f172a;">Confirm your email address</h1>
<p style="margin:0 0 16px;">Hello {{full_name}},</p>
<p style="margin:0 0 16px;">Thank you for registering with {{app_name}}. Verify <strong>{{email}}</strong> using the button below or paste the single-use verification token.</p>
<p style="margin:0 0 20px;">
  <a href="{{action_url}}" style="display:inline-block;padding:10px 18px;background-color:#0f172a;color:#ffffff;text-decoration:none;border-radius:8px;font-weight:600;font-size:13px;">Verify Email Address</a>
</p>
<p style="margin:0 0 8px;font-size:12px;color:#475569;">Single-use verification token (expires in {{expires_hours}} hours):</p>
<p style="margin:0 0 16px;padding:10px 12px;background-color:#f8fafc;border:1px solid #e2e8f0;border-radius:6px;font-family:monospace;font-size:12px;word-break:break-all;">{{token}}</p>""",
        ),
        text_body=(
            "Hello {{full_name}},\n\n"
            "Verify your email address ({{email}}) for {{app_name}} by opening:\n"
            "{{action_url}}\n\n"
            "Or enter this single-use token (expires in {{expires_hours}} hours):\n"
            "{{token}}\n"
        ),
        variables=(
            "app_name",
            "full_name",
            "email",
            "action_url",
            "token",
            "expires_hours",
        ),
        sample_context={
            "app_name": "AccessPilot",
            "full_name": "Ada Lovelace",
            "email": "ada@example.com",
            "action_url": "http://localhost:5173/verify-email?token=sample-verify-token",
            "token": "sample-verify-token-preview",
            "expires_hours": "24",
        },
    ),
    EmailTemplateType.PASSWORD_RESET: EmailTemplateDefault(
        template_key=EmailTemplateType.PASSWORD_RESET,
        name="Password Recovery",
        description="Sent when a user requests password recovery with a single-use reset link and token.",
        subject="Reset your {{app_name}} password",
        html_body=_wrap_html(
            "Reset your password",
            """<h1 style="margin:0 0 12px;font-size:20px;color:#0f172a;">Password recovery request</h1>
<p style="margin:0 0 16px;">Hello {{full_name}},</p>
<p style="margin:0 0 16px;">We received a request to reset the password for your {{app_name}} account (<strong>{{email}}</strong>).</p>
<p style="margin:0 0 20px;">
  <a href="{{action_url}}" style="display:inline-block;padding:10px 18px;background-color:#0f172a;color:#ffffff;text-decoration:none;border-radius:8px;font-weight:600;font-size:13px;">Reset Password</a>
</p>
<p style="margin:0 0 8px;font-size:12px;color:#475569;">Single-use recovery token (expires in {{expires_minutes}} minutes):</p>
<p style="margin:0 0 16px;padding:10px 12px;background-color:#f8fafc;border:1px solid #e2e8f0;border-radius:6px;font-family:monospace;font-size:12px;word-break:break-all;">{{token}}</p>
<p style="margin:0;font-size:12px;color:#64748b;">If you did not request a password reset, you can safely ignore this email.</p>""",
        ),
        text_body=(
            "Hello {{full_name}},\n\n"
            "Reset the password for your {{app_name}} account ({{email}}) using this link:\n"
            "{{action_url}}\n\n"
            "Single-use recovery token (expires in {{expires_minutes}} minutes):\n"
            "{{token}}\n\n"
            "If you did not request this, you can safely ignore this message.\n"
        ),
        variables=(
            "app_name",
            "full_name",
            "email",
            "action_url",
            "token",
            "expires_minutes",
        ),
        sample_context={
            "app_name": "AccessPilot",
            "full_name": "Ada Lovelace",
            "email": "ada@example.com",
            "action_url": "http://localhost:5173/reset-password?token=sample-reset-token",
            "token": "sample-reset-token-preview",
            "expires_minutes": "30",
        },
    ),
    EmailTemplateType.PASSWORD_CHANGED: EmailTemplateDefault(
        template_key=EmailTemplateType.PASSWORD_CHANGED,
        name="Password Changed Confirmation",
        description="Sent after a password reset completes and active sessions are revoked.",
        subject="Your {{app_name}} password was updated",
        html_body=_wrap_html(
            "Password updated",
            """<h1 style="margin:0 0 12px;font-size:20px;color:#0f172a;">Your password was changed</h1>
<p style="margin:0 0 16px;">Hello {{full_name}},</p>
<p style="margin:0 0 16px;">The password for your {{app_name}} account (<strong>{{email}}</strong>) was updated at <strong>{{changed_time}}</strong> from IP <strong>{{ip_address}}</strong>.</p>
<p style="margin:0 0 20px;">All previous sessions have been revoked for your protection. Sign in with your new password to continue.</p>
<p style="margin:0;">
  <a href="{{login_url}}" style="display:inline-block;padding:10px 18px;background-color:#0f172a;color:#ffffff;text-decoration:none;border-radius:8px;font-weight:600;font-size:13px;">Sign In to {{app_name}}</a>
</p>""",
        ),
        text_body=(
            "Hello {{full_name}},\n\n"
            "The password for your {{app_name}} account ({{email}}) was changed at {{changed_time}} (IP: {{ip_address}}).\n"
            "All prior sessions have been signed out. Sign in again at: {{login_url}}\n"
        ),
        variables=(
            "app_name",
            "full_name",
            "email",
            "changed_time",
            "ip_address",
            "login_url",
        ),
        sample_context={
            "app_name": "AccessPilot",
            "full_name": "Ada Lovelace",
            "email": "ada@example.com",
            "changed_time": "2026-12-16 22:35:00 UTC",
            "ip_address": "198.51.100.42",
            "login_url": "http://localhost:5173/login",
        },
    ),
    EmailTemplateType.ORGANIZATION_INVITATION: EmailTemplateDefault(
        template_key=EmailTemplateType.ORGANIZATION_INVITATION,
        name="Organization Invitation",
        description="Sent when an owner or admin invites a teammate to join an organization.",
        subject="You're invited to join {{organization_name}} on {{app_name}}",
        html_body=_wrap_html(
            "Organization invitation",
            """<h1 style="margin:0 0 12px;font-size:20px;color:#0f172a;">Workspace invitation</h1>
<p style="margin:0 0 16px;">Hello,</p>
<p style="margin:0 0 16px;">You have been invited to join <strong>{{organization_name}}</strong> on {{app_name}} with the role <strong>{{role}}</strong>.</p>
<p style="margin:0 0 20px;">
  <a href="{{action_url}}" style="display:inline-block;padding:10px 18px;background-color:#0f172a;color:#ffffff;text-decoration:none;border-radius:8px;font-weight:600;font-size:13px;">Accept Invitation</a>
</p>
<p style="margin:0 0 8px;font-size:12px;color:#475569;">Invitation token (expires in {{expires_days}} days):</p>
<p style="margin:0;padding:10px 12px;background-color:#f8fafc;border:1px solid #e2e8f0;border-radius:6px;font-family:monospace;font-size:12px;word-break:break-all;">{{token}}</p>""",
        ),
        text_body=(
            "You have been invited to join {{organization_name}} on {{app_name}} as {{role}}.\n\n"
            "Open {{action_url}} or paste the invitation token in AccessPilot (expires in {{expires_days}} days):\n"
            "{{token}}\n"
        ),
        variables=(
            "app_name",
            "organization_name",
            "role",
            "action_url",
            "token",
            "expires_days",
        ),
        sample_context={
            "app_name": "AccessPilot",
            "organization_name": "Acme Accessibility Team",
            "role": "member",
            "action_url": "http://localhost:5173/dashboard?invite_token=sample-invite-token",
            "token": "sample-invite-token-preview",
            "expires_days": "7",
        },
    ),
}
