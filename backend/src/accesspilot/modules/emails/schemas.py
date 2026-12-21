"""Pydantic request and response schemas for email templates and delivery logs."""

from datetime import datetime
import uuid

from pydantic import BaseModel, ConfigDict, EmailStr, Field

from accesspilot.modules.emails.models import EmailTemplateType


class EmailTemplateResponse(BaseModel):
    """Effective email template (organization override or platform default)."""

    template_key: EmailTemplateType
    name: str
    description: str
    subject: str
    html_body: str
    text_body: str
    is_active: bool
    is_customized: bool
    variables: list[str]
    updated_at: datetime | None = None


class EmailTemplateUpdateRequest(BaseModel):
    """Payload to save an edited email template for the active organization."""

    subject: str = Field(min_length=1, max_length=250)
    html_body: str = Field(min_length=1, max_length=65536)
    text_body: str = Field(min_length=1, max_length=32768)
    is_active: bool = True


class EmailTemplatePreviewRequest(BaseModel):
    """Optional unsaved draft fields to render a live sample preview."""

    subject: str = Field(min_length=1, max_length=250)
    html_body: str = Field(min_length=1, max_length=65536)
    text_body: str = Field(min_length=1, max_length=32768)


class EmailTemplatePreviewResponse(BaseModel):
    """Sanitized sample rendering of an email template."""

    template_key: EmailTemplateType
    subject: str
    html_body: str
    text_body: str


class EmailTemplateTestRequest(BaseModel):
    """Recipient address for sending a test email using the effective template."""

    recipient_email: EmailStr


class EmailTemplateTestResponse(BaseModel):
    """Result of dispatching a test email."""

    message: str
    template_key: EmailTemplateType
    recipient_email: EmailStr
    provider: str
    status: str


class EmailDeliveryLogResponse(BaseModel):
    """Recorded email dispatch status and redacted preview."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    organization_id: uuid.UUID | None
    template_key: str
    recipient_email: str
    subject: str
    provider: str
    status: str
    preview_text: str
    error_message: str | None
    created_at: datetime
