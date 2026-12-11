import hashlib
import io
from pathlib import Path
from PIL import Image
from sqlalchemy import select

from app.api.v1.evidence import get_storage_service
from app.core.config import get_settings
from app.models.audit import AuditEvent
from app.models.evidence import Evidence


def _make_png_bytes(color: tuple[int, int, int] = (20, 80, 140)) -> bytes:
    buf = io.BytesIO()
    Image.new("RGB", (32, 32), color=color).save(buf, format="PNG")
    return buf.getvalue()


def _make_jpg_bytes(color: tuple[int, int, int] = (140, 60, 20)) -> bytes:
    buf = io.BytesIO()
    Image.new("RGB", (32, 32), color=color).save(buf, format="JPEG")
    return buf.getvalue()


def _setup_user_and_incident(client, fake_email_service, email: str):
    client.post(
        "/api/v1/auth/register",
        json={"name": "User", "email": email, "password": "StrongPassword!123"},
    )
    raw_token = fake_email_service.sent[-1][1]
    client.post("/api/v1/auth/verify-email", json={"token": raw_token})
    client.post(
        "/api/v1/auth/login",
        json={"email": email, "password": "StrongPassword!123"},
    )
    inc = client.post(
        "/api/v1/incidents",
        json={"title": f"Incident for {email}", "platform": "Instagram"},
    ).json()
    return inc["id"]


def test_upload_image_pdf_txt_and_multiple_files(client, test_db, fake_email_service):
    inc_id = _setup_user_and_incident(client, fake_email_service, "ev1@example.com")
    png_bytes = _make_png_bytes()
    jpg_bytes = _make_jpg_bytes()
    pdf_bytes = b"%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF"
    txt_bytes = "2026-12-01 - Harasser: threatening message".encode("utf-8")

    res = client.post(
        f"/api/v1/incidents/{inc_id}/evidence",
        files=[
            ("files", ("shot1.png", png_bytes, "image/png")),
            ("files", ("shot2.jpg", jpg_bytes, "image/jpeg")),
            ("files", ("chat.pdf", pdf_bytes, "application/pdf")),
            ("files", ("export.txt", txt_bytes, "text/plain")),
        ],
        data={"platform": "Instagram"},
    )
    assert res.status_code == 201
    body = res.json()
    assert len(body["uploaded"]) == 4
    assert body["duplicates"] == []

    # Verify SHA-256, UUID physical filename, original filename metadata, and no storage_key leaked
    png_item = next(i for i in body["uploaded"] if i["original_filename"] == "shot1.png")
    assert "storage_key" not in png_item
    assert png_item["sha256_hash"] == hashlib.sha256(png_bytes).hexdigest()
    assert png_item["evidence_type"] == "image"

    db_ev = test_db.scalar(select(Evidence).where(Evidence.id == png_item["id"]))
    assert db_ev is not None
    assert db_ev.storage_key != "shot1.png"
    assert db_ev.storage_key.endswith(".png")

    storage = client.app.dependency_overrides[get_storage_service]()
    stored_path = storage.get_file_path(db_ev.storage_key)
    assert stored_path.read_bytes() != png_bytes
    assert (
        storage.read_decrypted_bytes(
            storage_key=db_ev.storage_key,
            encryption_version=db_ev.encryption_version,
            encryption_nonce=db_ev.encryption_nonce,
        )
        == png_bytes
    )

    # Audit events recorded and chained
    audits = list(
        test_db.scalars(
            select(AuditEvent)
            .where(AuditEvent.incident_id == inc_id)
            .order_by(AuditEvent.created_at.asc())
        ).all()
    )
    assert len(audits) == 5
    assert audits[0].action == "INCIDENT_CREATED"
    assert audits[1].action == "EVIDENCE_UPLOADED"
    assert audits[1].previous_hash == audits[0].event_hash


def test_validation_rejects_unsupported_corrupted_oversized_and_traversal(
    client, fake_email_service, monkeypatch
):
    inc_id = _setup_user_and_incident(client, fake_email_service, "val@example.com")

    # Unsupported extension
    r1 = client.post(
        f"/api/v1/incidents/{inc_id}/evidence",
        files=[("files", ("script.svg", b"<svg></svg>", "image/svg+xml"))],
        data={"platform": "Instagram"},
    )
    assert r1.status_code == 415

    # Invalid/corrupted PNG content
    r2 = client.post(
        f"/api/v1/incidents/{inc_id}/evidence",
        files=[("files", ("fake.png", b"not-a-real-png", "image/png"))],
        data={"platform": "Instagram"},
    )
    assert r2.status_code == 415

    # Path traversal attempt in filename
    r3 = client.post(
        f"/api/v1/incidents/{inc_id}/evidence",
        files=[("files", ("../../evil.txt", b"hello", "text/plain"))],
        data={"platform": "Instagram"},
    )
    assert r3.status_code == 400

    # Oversized file rejected
    storage = client.app.dependency_overrides[get_storage_service]()
    storage.max_bytes = 100
    r4 = client.post(
        f"/api/v1/incidents/{inc_id}/evidence",
        files=[("files", ("big.txt", b"A" * 200, "text/plain"))],
        data={"platform": "Instagram"},
    )
    assert r4.status_code == 413


def test_download_preview_and_cross_user_isolation(client, fake_email_service):
    inc_a = _setup_user_and_incident(client, fake_email_service, "alice@example.com")
    png_bytes = _make_png_bytes()
    txt_bytes = b"hello text"
    up = client.post(
        f"/api/v1/incidents/{inc_a}/evidence",
        files=[
            ("files", ("pic.png", png_bytes, "image/png")),
            ("files", ("note.txt", txt_bytes, "text/plain")),
        ],
        data={"platform": "WhatsApp"},
    ).json()
    pic_id = next(i["id"] for i in up["uploaded"] if i["original_filename"] == "pic.png")
    txt_id = next(i["id"] for i in up["uploaded"] if i["original_filename"] == "note.txt")

    # Owner download & preview
    dl = client.get(f"/api/v1/evidence/{pic_id}/download")
    assert dl.status_code == 200
    assert dl.content == png_bytes
    assert dl.headers["x-content-type-options"] == "nosniff"
    assert "attachment" in dl.headers["content-disposition"]

    prev = client.get(f"/api/v1/evidence/{pic_id}/preview")
    assert prev.status_code == 200
    assert prev.content == png_bytes

    # Non-image preview rejected
    assert client.get(f"/api/v1/evidence/{txt_id}/preview").status_code == 415

    # Cross-user access & duplicate isolation
    client.post("/api/v1/auth/logout")
    inc_b = _setup_user_and_incident(client, fake_email_service, "bob@example.com")
    assert client.get(f"/api/v1/evidence/{pic_id}").status_code == 404
    assert client.get(f"/api/v1/evidence/{pic_id}/download").status_code == 404
    assert client.get(f"/api/v1/evidence/{pic_id}/preview").status_code == 404
    assert client.post(f"/api/v1/evidence/{pic_id}/verify-integrity").status_code == 404
    assert (
        client.post(
            f"/api/v1/incidents/{inc_a}/evidence",
            files=[("files", ("bob.png", png_bytes, "image/png"))],
            data={"platform": "Instagram"},
        ).status_code
        == 404
    )

    # Bob uploading the exact same file does NOT expose Alice's duplicate
    bob_up = client.post(
        f"/api/v1/incidents/{inc_b}/evidence",
        files=[("files", ("bob.png", png_bytes, "image/png"))],
        data={"platform": "Instagram"},
    )
    assert bob_up.status_code == 201
    assert len(bob_up.json()["uploaded"]) == 1
    assert bob_up.json()["duplicates"] == []


def test_duplicate_detection_and_integrity_verification(client, test_db, fake_email_service):
    inc_id = _setup_user_and_incident(client, fake_email_service, "dup@example.com")
    png_bytes = _make_png_bytes((50, 100, 150))

    up = client.post(
        f"/api/v1/incidents/{inc_id}/evidence",
        files=[("files", ("orig.png", png_bytes, "image/png"))],
        data={"platform": "Telegram"},
    )
    ev_id = up.json()["uploaded"][0]["id"]

    # Check duplicate endpoint
    chk = client.post(
        f"/api/v1/incidents/{inc_id}/evidence/check-duplicate",
        files={"file": ("copy.png", png_bytes, "image/png")},
    )
    assert chk.status_code == 200
    assert chk.json()["is_duplicate"] is True
    assert chk.json()["match"]["existing_evidence_id"] == ev_id

    # Re-uploading exact duplicate skips creation
    up2 = client.post(
        f"/api/v1/incidents/{inc_id}/evidence",
        files=[("files", ("copy.png", png_bytes, "image/png"))],
        data={"platform": "Telegram"},
    )
    assert up2.status_code == 201
    assert len(up2.json()["uploaded"]) == 0
    assert len(up2.json()["duplicates"]) == 1

    # Integrity MATCH
    v1 = client.post(f"/api/v1/evidence/{ev_id}/verify-integrity")
    assert v1.status_code == 200
    assert v1.json()["result"] == "MATCH"

    # Tamper file on disk -> MISMATCH (and original sha256_hash preserved!)
    db_ev = test_db.scalar(select(Evidence).where(Evidence.id == ev_id))
    orig_hash = db_ev.sha256_hash
    storage = client.app.dependency_overrides[get_storage_service]()
    stored_path: Path = storage.get_file_path(db_ev.storage_key)
    stored_path.write_bytes(b"tampered-bytes")

    v2 = client.post(f"/api/v1/evidence/{ev_id}/verify-integrity")
    assert v2.status_code == 200
    assert v2.json()["result"] == "MISMATCH"
    assert v2.json()["recorded_sha256"] == orig_hash

    # Missing file on disk -> MISSING
    stored_path.unlink()
    v3 = client.post(f"/api/v1/evidence/{ev_id}/verify-integrity")
    assert v3.status_code == 200
    assert v3.json()["result"] == "MISSING"


def test_cleanup_after_failed_database_commit(client, test_db, fake_email_service, monkeypatch):
    inc_id = _setup_user_and_incident(client, fake_email_service, "rollback@example.com")
    png_bytes = _make_png_bytes((99, 99, 99))
    storage = client.app.dependency_overrides[get_storage_service]()

    def fail_commit():
        raise RuntimeError("Simulated DB commit failure")

    monkeypatch.setattr(test_db, "commit", fail_commit)

    try:
        client.post(
            f"/api/v1/incidents/{inc_id}/evidence",
            files=[("files", ("fail.png", png_bytes, "image/png"))],
            data={"platform": "Email"},
        )
    except RuntimeError:
        pass

    # Ensure no orphaned files remain in storage
    remaining = [p for p in storage.evidence_root.iterdir() if p.is_file()]
    assert remaining == []
