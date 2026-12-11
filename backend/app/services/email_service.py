import logging
import smtplib
import ssl
from abc import ABC, abstractmethod
from email.message import EmailMessage
from fastapi import HTTPException, status

from ..core.config import get_settings

logger = logging.getLogger("janrakshak.email")


class EmailDeliveryError(HTTPException):
    def __init__(self, detail: str) -> None:
        super().__init__(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=detail,
        )


class EmailService(ABC):
    @abstractmethod
    def send_verification_email(self, recipient_email: str, raw_token: str) -> None:
        """Send an email verification link to the user."""


def build_verification_email_content(
    *, recipient_email: str, verify_url: str, expire_hours: int, from_header: str
) -> EmailMessage:
    msg = EmailMessage()
    msg["Subject"] = "Verify your JANRAKSHAK account email"
    msg["From"] = from_header
    msg["To"] = recipient_email

    text_body = (
        "JANRAKSHAK — Cyberbullying Evidence Management & Victim Support Platform\n\n"
        "Please verify your email address to activate your account.\n\n"
        f"Verify Email: {verify_url}\n\n"
        f"This verification link will expire in {expire_hours} hours and can only be used once.\n"
        "If you did not create a JANRAKSHAK account, you can safely ignore this email.\n"
    )

    html_body = f"""\
<!doctype html>
<html lang="en">
  <body style="margin:0;padding:24px;background-color:#F7F6F1;font-family:Arial,sans-serif;color:#253B50;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;margin:0 auto;background:#FFFFFF;border:1px solid #E7E5DE;border-radius:8px;padding:32px;">
      <tr>
        <td>
          <p style="margin:0 0 8px;font-size:12px;font-weight:bold;letter-spacing:0.06em;color:#547FA5;">JANRAKSHAK</p>
          <h1 style="margin:0 0 16px;font-size:22px;line-height:1.3;color:#253B50;">Verify your email address</h1>
          <p style="margin:0 0 16px;font-size:15px;line-height:1.6;color:#60748A;">
            Thank you for creating a JANRAKSHAK account. Please confirm your email address so you can sign in and organize your records privately.
          </p>
          <p style="margin:24px 0;">
            <a href="{verify_url}" style="display:inline-block;background-color:#253B50;color:#FFFFFF;text-decoration:none;font-size:15px;font-weight:bold;padding:12px 24px;border-radius:6px;">
              Verify Email
            </a>
          </p>
          <p style="margin:0 0 12px;font-size:13px;line-height:1.5;color:#60748A;">
            If the button above does not work, copy and open this link in your browser:<br />
            <a href="{verify_url}" style="color:#547FA5;word-break:break-all;">{verify_url}</a>
          </p>
          <p style="margin:16px 0 0;font-size:12px;line-height:1.5;color:#60748A;border-top:1px solid #E7E5DE;padding-top:16px;">
            This link expires in <strong>{expire_hours} hours</strong> and can only be used once. If you did not create this account, you can ignore this message.
          </p>
        </td>
      </tr>
    </table>
  </body>
</html>
"""
    msg.set_content(text_body)
    msg.add_alternative(html_body, subtype="html")
    return msg


class SMTPEmailService(EmailService):
    """Configurable SMTP email delivery adapter."""

    def send_verification_email(self, recipient_email: str, raw_token: str) -> None:
        settings = get_settings()
        missing = []
        if not settings.SMTP_HOST.strip():
            missing.append("SMTP_HOST")
        if not settings.SMTP_FROM_EMAIL.strip():
            missing.append("SMTP_FROM_EMAIL")
        if missing:
            raise EmailDeliveryError(
                "Email delivery is not configured. Missing SMTP settings: "
                + ", ".join(missing)
                + ". Configure SMTP in .env or enable DEV_EMAIL_PRINT_LINKS=true in local development."
            )

        verify_url = f"{settings.FRONTEND_URL.rstrip('/')}/verify-email?token={raw_token}"
        from_header = (
            f"{settings.SMTP_FROM_NAME} <{settings.SMTP_FROM_EMAIL}>"
            if settings.SMTP_FROM_NAME.strip()
            else settings.SMTP_FROM_EMAIL
        )
        msg = build_verification_email_content(
            recipient_email=recipient_email,
            verify_url=verify_url,
            expire_hours=settings.EMAIL_VERIFICATION_EXPIRE_HOURS,
            from_header=from_header,
        )

        try:
            if settings.SMTP_USE_SSL:
                context = ssl.create_default_context()
                with smtplib.SMTP_SSL(
                    settings.SMTP_HOST,
                    settings.SMTP_PORT,
                    timeout=settings.SMTP_TIMEOUT_SECONDS,
                    context=context,
                ) as server:
                    if settings.SMTP_USERNAME:
                        server.login(settings.SMTP_USERNAME, settings.SMTP_PASSWORD)
                    server.send_message(msg)
            else:
                with smtplib.SMTP(
                    settings.SMTP_HOST,
                    settings.SMTP_PORT,
                    timeout=settings.SMTP_TIMEOUT_SECONDS,
                ) as server:
                    if settings.SMTP_USE_TLS:
                        server.starttls(context=ssl.create_default_context())
                    if settings.SMTP_USERNAME:
                        server.login(settings.SMTP_USERNAME, settings.SMTP_PASSWORD)
                    server.send_message(msg)
        except Exception as exc:
            logger.error("SMTP verification email delivery failed: %s", type(exc).__name__)
            raise EmailDeliveryError(
                "Unable to send verification email through the configured SMTP server. Please check SMTP settings and try again."
            ) from exc


class DevConsoleEmailService(EmailService):
    """Explicit local development adapter (prints verification link to server console)."""

    def send_verification_email(self, recipient_email: str, raw_token: str) -> None:
        settings = get_settings()
        verify_url = f"{settings.FRONTEND_URL.rstrip('/')}/verify-email?token={raw_token}"
        print(f"[JANRAKSHAK DEV EMAIL] To: {recipient_email} | Verify URL: {verify_url}")


def get_email_service() -> EmailService:
    settings = get_settings()
    if (
        settings.APP_ENV == "development"
        and settings.DEV_EMAIL_PRINT_LINKS
        and not settings.SMTP_HOST.strip()
    ):
        return DevConsoleEmailService()
    return SMTPEmailService()
