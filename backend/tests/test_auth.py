from datetime import datetime, timedelta, timezone
import jwt
from sqlalchemy import select

from app.core.config import get_settings
from app.core.security import hash_token, verify_password
from app.models.auth_records import EmailVerificationToken
from app.models.user import User


def _register_and_verify(client, fake_email_service, email: str, password: str, name: str = "Test User"):
    res = client.post(
        "/api/v1/auth/register",
        json={"name": name, "email": email, "password": password},
    )
    assert res.status_code == 201
    token = fake_email_service.sent[-1][1]
    vres = client.post("/api/v1/auth/verify-email", json={"token": token})
    assert vres.status_code == 200
    return res.json()


def test_registration_hashes_password_and_token(client, test_db, fake_email_service):
    res = client.post(
        "/api/v1/auth/register",
        json={
            "name": "Asha Verma",
            "email": "Asha.Verma@Example.COM",
            "password": "StrongPassword!123",
        },
    )
    assert res.status_code == 201
    data = res.json()
    assert data["email"] == "asha.verma@example.com"
    assert data["email_verified"] is False
    assert "password_hash" not in data
    assert len(fake_email_service.sent) == 1

    raw_token = fake_email_service.sent[0][1]
    user = test_db.scalar(select(User).where(User.email == "asha.verma@example.com"))
    assert user is not None
    assert user.password_hash != "StrongPassword!123"
    assert verify_password("StrongPassword!123", user.password_hash)

    token_row = test_db.scalar(
        select(EmailVerificationToken).where(EmailVerificationToken.user_id == user.id)
    )
    assert token_row is not None
    assert token_row.token_hash == hash_token(raw_token)
    assert token_row.token_hash != raw_token


def test_duplicate_email_rejected(client, fake_email_service):
    client.post(
        "/api/v1/auth/register",
        json={"name": "User One", "email": "dup@example.com", "password": "StrongPassword!123"},
    )
    res = client.post(
        "/api/v1/auth/register",
        json={"name": "User Two", "email": "DUP@example.com", "password": "StrongPassword!123"},
    )
    assert res.status_code == 409


def test_unverified_login_rejected_and_invalid_credentials(client, fake_email_service):
    client.post(
        "/api/v1/auth/register",
        json={"name": "User One", "email": "unverified@example.com", "password": "StrongPassword!123"},
    )
    unverif = client.post(
        "/api/v1/auth/login",
        json={"email": "unverified@example.com", "password": "StrongPassword!123"},
    )
    assert unverif.status_code == 403

    bad_pwd = client.post(
        "/api/v1/auth/login",
        json={"email": "unverified@example.com", "password": "WrongPassword!"},
    )
    assert bad_pwd.status_code == 401


def test_email_verification_and_reuse_rejection(client, fake_email_service):
    client.post(
        "/api/v1/auth/register",
        json={"name": "User One", "email": "verif@example.com", "password": "StrongPassword!123"},
    )
    raw_token = fake_email_service.sent[0][1]

    ok = client.post("/api/v1/auth/verify-email", json={"token": raw_token})
    assert ok.status_code == 200
    assert ok.json()["email_verified"] is True

    reused = client.post("/api/v1/auth/verify-email", json={"token": raw_token})
    assert reused.status_code == 400


def test_expired_verification_token_rejected(client, test_db, fake_email_service):
    client.post(
        "/api/v1/auth/register",
        json={"name": "User Exp", "email": "exp@example.com", "password": "StrongPassword!123"},
    )
    raw_token = fake_email_service.sent[0][1]
    token_row = test_db.scalar(
        select(EmailVerificationToken).where(
            EmailVerificationToken.token_hash == hash_token(raw_token)
        )
    )
    token_row.expires_at = datetime.now(timezone.utc) - timedelta(hours=1)
    test_db.commit()

    res = client.post("/api/v1/auth/verify-email", json={"token": raw_token})
    assert res.status_code == 400


def test_resend_verification_invalidates_old_token_and_non_enumerating(client, fake_email_service):
    client.post(
        "/api/v1/auth/register",
        json={"name": "User Resend", "email": "resend@example.com", "password": "StrongPassword!123"},
    )
    old_token = fake_email_service.sent[0][1]

    res = client.post(
        "/api/v1/auth/resend-verification",
        json={"email": "resend@example.com"},
    )
    assert res.status_code == 202
    new_token = fake_email_service.sent[1][1]
    assert new_token != old_token

    # Old token should now fail
    assert client.post("/api/v1/auth/verify-email", json={"token": old_token}).status_code == 400
    # New token succeeds
    assert client.post("/api/v1/auth/verify-email", json={"token": new_token}).status_code == 200

    # Non-existent email returns same 202 without leaking existence
    unknown = client.post(
        "/api/v1/auth/resend-verification",
        json={"email": "nobody@example.com"},
    )
    assert unknown.status_code == 202


def test_login_logout_revoked_and_expired_jwt(client, fake_email_service):
    user_data = _register_and_verify(client, fake_email_service, "auth@example.com", "StrongPassword!123")

    login_res = client.post(
        "/api/v1/auth/login",
        json={"email": "auth@example.com", "password": "StrongPassword!123"},
    )
    assert login_res.status_code == 200
    cookie_val = client.cookies.get(get_settings().AUTH_COOKIE_NAME)
    assert cookie_val

    me_res = client.get("/api/v1/auth/me")
    assert me_res.status_code == 200
    assert me_res.json()["email"] == "auth@example.com"

    logout_res = client.post("/api/v1/auth/logout")
    assert logout_res.status_code == 200

    # Even if an attacker replays the old cookie value, it is rejected via RevokedToken
    client.cookies.set(get_settings().AUTH_COOKIE_NAME, cookie_val)
    assert client.get("/api/v1/auth/me").status_code == 401

    # Expired JWT is rejected
    settings = get_settings()
    expired_jwt = jwt.encode(
        {
            "sub": user_data["id"],
            "jti": "expired-jti-123",
            "iat": int((datetime.now(timezone.utc) - timedelta(hours=2)).timestamp()),
            "exp": int((datetime.now(timezone.utc) - timedelta(hours=1)).timestamp()),
        },
        settings.JWT_SECRET_KEY,
        algorithm=settings.JWT_ALGORITHM,
    )
    client.cookies.set(settings.AUTH_COOKIE_NAME, expired_jwt)
    assert client.get("/api/v1/auth/me").status_code == 401


def test_ai_consent_grant_withdrawal_and_history_isolation(client, fake_email_service):
    _register_and_verify(client, fake_email_service, "u1@example.com", "StrongPassword!123")
    client.post("/api/v1/auth/login", json={"email": "u1@example.com", "password": "StrongPassword!123"})

    grant = client.patch("/api/v1/auth/me", json={"external_ai_consent": True})
    assert grant.status_code == 200
    assert grant.json()["external_ai_consent"] is True

    withdraw = client.patch("/api/v1/auth/me", json={"external_ai_consent": False})
    assert withdraw.status_code == 200
    assert withdraw.json()["external_ai_consent"] is False

    hist = client.get("/api/v1/auth/me/ai-consent-history").json()["items"]
    assert len(hist) == 2
    actions = {h["action"] for h in hist}
    assert actions == {"granted", "withdrawn"}

    # Second user cannot see first user's consent history
    client.post("/api/v1/auth/logout")
    _register_and_verify(client, fake_email_service, "u2@example.com", "StrongPassword!123")
    client.post("/api/v1/auth/login", json={"email": "u2@example.com", "password": "StrongPassword!123"})
    u2_hist = client.get("/api/v1/auth/me/ai-consent-history").json()["items"]
    assert u2_hist == []


def test_registration_and_login_when_email_verification_disabled(
    client, fake_email_service, monkeypatch
):
    monkeypatch.setenv("EMAIL_VERIFICATION_REQUIRED", "false")
    get_settings.cache_clear()
    try:
        reg = client.post(
            "/api/v1/auth/register",
            json={
                "name": "Hackathon User",
                "email": "noverif@example.com",
                "password": "StrongPassword!123",
            },
        )
        assert reg.status_code == 201
        data = reg.json()
        assert data["email_verified"] is False
        assert data["email_verification_required"] is False
        assert len(fake_email_service.sent) == 0

        # Unverified account can log in when flag is false
        login_res = client.post(
            "/api/v1/auth/login",
            json={"email": "noverif@example.com", "password": "StrongPassword!123"},
        )
        assert login_res.status_code == 200

        # Re-enabling EMAIL_VERIFICATION_REQUIRED restores login check
        monkeypatch.setenv("EMAIL_VERIFICATION_REQUIRED", "true")
        get_settings.cache_clear()
        blocked = client.post(
            "/api/v1/auth/login",
            json={"email": "noverif@example.com", "password": "StrongPassword!123"},
        )
        assert blocked.status_code == 403
    finally:
        get_settings.cache_clear()
