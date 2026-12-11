from unittest.mock import MagicMock
import pytest
from sqlalchemy import select

from app.core.config import get_settings
from app.models.user import User
from app.services.email_service import EmailDeliveryError, SMTPEmailService


def test_smtp_email_delivery_succeeds_with_mocked_smtp(monkeypatch):
    monkeypatch.setenv("SMTP_HOST", "smtp.example.com")
    monkeypatch.setenv("SMTP_PORT", "587")
    monkeypatch.setenv("SMTP_FROM_EMAIL", "no-reply@janrakshak.example.org")
    monkeypatch.setenv("SMTP_USERNAME", "mailer")
    monkeypatch.setenv("SMTP_PASSWORD", "secret")
    monkeypatch.setenv("SMTP_USE_TLS", "true")
    monkeypatch.setenv("SMTP_USE_SSL", "false")
    get_settings.cache_clear()

    mock_server = MagicMock()
    mock_smtp_cls = MagicMock()
    mock_smtp_cls.return_value.__enter__.return_value = mock_server
    monkeypatch.setattr("app.services.email_service.smtplib.SMTP", mock_smtp_cls)

    try:
        service = SMTPEmailService()
        service.send_verification_email("asha@example.com", "raw-token-abc")

        mock_smtp_cls.assert_called_once_with("smtp.example.com", 587, timeout=10)
        mock_server.starttls.assert_called_once()
        mock_server.login.assert_called_once_with("mailer", "secret")
        mock_server.send_message.assert_called_once()
        sent_msg = mock_server.send_message.call_args[0][0]
        assert sent_msg["To"] == "asha@example.com"
        assert "JANRAKSHAK" in sent_msg["Subject"]
        assert "/verify-email?token=raw-token-abc" in sent_msg.get_body(preferencelist=("plain",)).get_content()
    finally:
        get_settings.cache_clear()


def test_smtp_missing_config_raises_clear_error(monkeypatch):
    monkeypatch.setenv("SMTP_HOST", "")
    monkeypatch.setenv("SMTP_FROM_EMAIL", "")
    get_settings.cache_clear()

    try:
        service = SMTPEmailService()
        with pytest.raises(EmailDeliveryError) as exc_info:
            service.send_verification_email("asha@example.com", "raw-token-abc")
        assert exc_info.value.status_code == 503
        assert "SMTP_HOST" in exc_info.value.detail
        assert "SMTP_FROM_EMAIL" in exc_info.value.detail
    finally:
        get_settings.cache_clear()


def test_registration_does_not_commit_user_when_smtp_fails(client, test_db, monkeypatch):
    monkeypatch.setenv("SMTP_HOST", "smtp.example.com")
    monkeypatch.setenv("SMTP_FROM_EMAIL", "no-reply@janrakshak.example.org")
    monkeypatch.setenv("SMTP_USE_TLS", "false")
    monkeypatch.setenv("SMTP_USE_SSL", "false")
    get_settings.cache_clear()

    def failing_smtp(*args, **kwargs):
        raise OSError("Connection refused")

    monkeypatch.setattr("app.services.email_service.smtplib.SMTP", failing_smtp)
    monkeypatch.setattr("app.api.v1.auth.get_email_service", lambda: SMTPEmailService())

    try:
        res = client.post(
            "/api/v1/auth/register",
            json={
                "name": "Asha",
                "email": "failmail@example.com",
                "password": "StrongPassword!123",
            },
        )
        assert res.status_code == 503
        user = test_db.scalar(select(User).where(User.email == "failmail@example.com"))
        assert user is None
    finally:
        get_settings.cache_clear()
