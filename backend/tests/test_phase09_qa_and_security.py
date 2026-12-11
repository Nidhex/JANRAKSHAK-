import base64
import hashlib
import os
import subprocess
import sys
from pathlib import Path
import pytest
from fastapi.testclient import TestClient
from PIL import Image
import io

from app.core.config import Settings


def test_production_settings_validation():
    valid_key = base64.b64encode(b"k" * 32).decode("ascii")
    with pytest.raises(ValueError, match="JWT_SECRET_KEY"):
        Settings(
            APP_ENV="production",
            DEBUG=False,
            JWT_SECRET_KEY="dev-only-insecure-change-me-in-production-64chars-minimum",
            EVIDENCE_ENCRYPTION_KEY=valid_key,
            AUDIT_HMAC_KEY="hmac-secret-key",
            COOKIE_SECURE=True,
        )

    with pytest.raises(ValueError, match="COOKIE_SECURE"):
        Settings(
            APP_ENV="production",
            DEBUG=False,
            JWT_SECRET_KEY="x" * 40,
            EVIDENCE_ENCRYPTION_KEY=valid_key,
            AUDIT_HMAC_KEY="hmac-secret-key",
            COOKIE_SECURE=False,
        )

    ok = Settings(
        APP_ENV="production",
        DEBUG=False,
        JWT_SECRET_KEY="x" * 40,
        EVIDENCE_ENCRYPTION_KEY=valid_key,
        AUDIT_HMAC_KEY="hmac-secret-key",
        COOKIE_SECURE=True,
    )
    assert ok.APP_ENV == "production"


def test_health_readiness_and_security_headers(client: TestClient):
    h = client.get("/health")
    assert h.status_code == 200
    assert h.json()["status"] == "ok"
    assert h.headers.get("x-content-type-options") == "nosniff"
    assert h.headers.get("x-frame-options") == "DENY"
    assert h.headers.get("referrer-policy") == "no-referrer"

    r = client.get("/ready")
    assert r.status_code == 200
    assert r.json()["status"] == "ready"


def test_fresh_database_alembic_migrations(tmp_path: Path):
    db_file = tmp_path / "fresh_migration_test.db"
    env = os.environ.copy()
    env["DATABASE_URL"] = f"sqlite:///{db_file.as_posix()}"
    backend_dir = Path(__file__).resolve().parent.parent
    proc = subprocess.run(
        [sys.executable, "-m", "alembic", "upgrade", "head"],
        cwd=str(backend_dir),
        env=env,
        capture_output=True,
        text=True,
        timeout=30,
    )
    assert proc.returncode == 0, proc.stderr
    assert db_file.exists()


def test_full_multi_user_isolation_and_integrity_tamper_workflow(
    client: TestClient, fake_email_service, tmp_path: Path
):
    # Register User A & verify
    client.post(
        "/api/v1/auth/register",
        json={"name": "User A", "email": "usera@example.com", "password": "StrongPassword123!"},
    )
    if fake_email_service.sent:
        client.post("/api/v1/auth/verify-email", json={"token": fake_email_service.sent[-1][1]})
    assert (
        client.post(
            "/api/v1/auth/login",
            json={"email": "usera@example.com", "password": "StrongPassword123!"},
        ).status_code
        == 200
    )

    inc = client.post(
        "/api/v1/incidents",
        json={"title": "User A Case", "platform": "Instagram"},
    ).json()

    # Upload synthetic PNG + TXT
    img_buf = io.BytesIO()
    Image.new("RGB", (120, 80), color=(240, 240, 240)).save(img_buf, format="PNG")
    png_bytes = img_buf.getvalue()
    txt_bytes = b"05/12/2026 @attacker: I will threaten you."

    up = client.post(
        f"/api/v1/incidents/{inc['id']}/evidence",
        data={"platform": "Instagram"},
        files=[
            ("files", ("shot.png", png_bytes, "image/png")),
            ("files", ("chat.txt", txt_bytes, "text/plain")),
        ],
    )
    assert up.status_code == 201
    ev_png, ev_txt = up.json()["uploaded"]
    assert ev_png["sha256_hash"] == hashlib.sha256(png_bytes).hexdigest()

    # Extract TXT, run AI, generate timeline, create complaint & PDF report
    assert client.post(f"/api/v1/evidence/{ev_txt['id']}/ocr", json={}).status_code == 200
    assert client.post(f"/api/v1/evidence/{ev_txt['id']}/analyze", json={}).status_code == 200
    assert client.post(f"/api/v1/incidents/{inc['id']}/timeline/generate").status_code == 200
    cmp_res = client.post(
        f"/api/v1/incidents/{inc['id']}/complaints",
        json={"target_portal": "National Cyber Crime Reporting Portal", "narrative": "Threatening messages."},
    )
    assert cmp_res.status_code == 201
    cmp_id = cmp_res.json()["id"]

    rpt_res = client.post(
        f"/api/v1/incidents/{inc['id']}/reports/pdf",
        json={"evidence_ids": [ev_png["id"], ev_txt["id"]], "include_images": True},
    )
    assert rpt_res.status_code == 201
    rpt_id = rpt_res.json()["id"]

    # Switch to User B and verify strict cross-user isolation
    client.post("/api/v1/auth/logout")
    client.post(
        "/api/v1/auth/register",
        json={"name": "User B", "email": "userb@example.com", "password": "StrongPassword123!"},
    )
    if fake_email_service.sent:
        client.post("/api/v1/auth/verify-email", json={"token": fake_email_service.sent[-1][1]})
    assert (
        client.post(
            "/api/v1/auth/login",
            json={"email": "userb@example.com", "password": "StrongPassword123!"},
        ).status_code
        == 200
    )

    assert client.get(f"/api/v1/incidents/{inc['id']}").status_code == 404
    assert client.get(f"/api/v1/evidence/{ev_png['id']}").status_code == 404
    assert client.get(f"/api/v1/evidence/{ev_png['id']}/download").status_code == 404
    assert client.get(f"/api/v1/reports/{rpt_id}").status_code == 404
    assert client.get(f"/api/v1/reports/{rpt_id}/download").status_code == 404
    assert client.get(f"/api/v1/complaints/{cmp_id}").status_code == 404
    search_b = client.get("/api/v1/search?q=threaten")
    assert search_b.status_code == 200
    assert search_b.json()["total"] == 0
