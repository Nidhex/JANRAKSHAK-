import hashlib
import io
from PIL import Image
from sqlalchemy import select

from app.api.v1.evidence import get_storage_service
from app.api.v1.reporting import get_report_storage_service
from app.models.evidence import Evidence
from app.models.reporting import ComplaintRecord, GeneratedReport


def _make_png() -> bytes:
    buf = io.BytesIO()
    Image.new("RGB", (40, 40), color=(37, 59, 80)).save(buf, format="PNG")
    return buf.getvalue()


def _setup_incident_with_evidence(client, fake_email_service, email: str):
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
        json={
            "title": "Harassment Case",
            "description": "Repeated threats",
            "platform": "Instagram",
        },
    ).json()
    up = client.post(
        f"/api/v1/incidents/{inc['id']}/evidence",
        files=[
            ("files", ("shot.png", _make_png(), "image/png")),
            ("files", ("doc.pdf", b"%PDF-1.4\n%%EOF", "application/pdf")),
            ("files", ("chat.txt", b"Message on 5 December 2026: I will hurt you", "text/plain")),
        ],
        data={"platform": "Instagram"},
    ).json()["uploaded"]
    txt_ev = next(e for e in up if e["original_filename"] == "chat.txt")
    client.post(f"/api/v1/evidence/{txt_ev['id']}/ocr", json={"language": "eng"})
    client.post(f"/api/v1/incidents/{inc['id']}/timeline/generate")
    return inc["id"], up


def test_pdf_report_generation_encryption_download_and_verification(
    client, test_db, fake_email_service
):
    inc_id, ev_list = _setup_incident_with_evidence(
        client, fake_email_service, "rpt@example.com"
    )

    # Generate unapproved draft summary (must NOT be included until approved)
    client.post(f"/api/v1/incidents/{inc_id}/summary/generate", json={})

    r1 = client.post(
        f"/api/v1/incidents/{inc_id}/reports/pdf",
        json={"include_approved_summary": True, "include_images": True},
    )
    assert r1.status_code == 201
    rep = r1.json()
    assert rep["report_reference"].startswith("RPT-")
    assert rep["report_manifest"]["included_approved_summary"] is False
    assert rep["report_manifest"]["evidence_count"] == 3
    assert "storage_key" not in rep

    # Verify PDF is encrypted at rest on disk
    db_rep = test_db.scalar(
        select(GeneratedReport).where(GeneratedReport.id == rep["id"])
    )
    rep_storage = client.app.dependency_overrides[get_report_storage_service]()
    raw_disk = rep_storage.get_file_path(db_rep.storage_key).read_bytes()
    assert not raw_disk.startswith(b"%PDF-")

    # Download decrypted PDF and verify SHA-256 matches report_sha256
    dl = client.get(f"/api/v1/reports/{rep['id']}/download")
    assert dl.status_code == 200
    assert dl.headers["content-type"] == "application/pdf"
    assert dl.content.startswith(b"%PDF-")
    assert hashlib.sha256(dl.content).hexdigest() == rep["report_sha256"]

    # Verify report integrity -> MATCH
    vr = client.post(f"/api/v1/reports/{rep['id']}/verify-integrity")
    assert vr.status_code == 200
    assert vr.json()["result"] == "MATCH"

    # Approve summary and generate second report -> approved summary included
    client.post(f"/api/v1/incidents/{inc_id}/summary/approve")
    r2 = client.post(f"/api/v1/incidents/{inc_id}/reports/pdf", json={})
    assert r2.status_code == 201
    assert r2.json()["report_manifest"]["included_approved_summary"] is True

    # Cross-user access prevented
    client.post("/api/v1/auth/logout")
    _setup_incident_with_evidence(client, fake_email_service, "rpt2@example.com")
    assert client.get(f"/api/v1/reports/{rep['id']}").status_code == 404
    assert client.get(f"/api/v1/reports/{rep['id']}/download").status_code == 404
    assert client.post(f"/api/v1/reports/{rep['id']}/verify-integrity").status_code == 404


def test_pdf_report_integrity_exception_requires_acknowledgment(
    client, test_db, fake_email_service
):
    inc_id, ev_list = _setup_incident_with_evidence(
        client, fake_email_service, "exc@example.com"
    )
    txt_ev = next(e for e in ev_list if e["original_filename"] == "chat.txt")
    db_ev = test_db.scalar(select(Evidence).where(Evidence.id == txt_ev["id"]))
    ev_storage = client.app.dependency_overrides[get_storage_service]()
    ev_storage.get_file_path(db_ev.storage_key).write_bytes(b"corrupted-ciphertext")

    # Without acknowledgment -> 409 Conflict
    blocked = client.post(f"/api/v1/incidents/{inc_id}/reports/pdf", json={})
    assert blocked.status_code == 409

    # With explicit acknowledgment -> 201 Created
    ok = client.post(
        f"/api/v1/incidents/{inc_id}/reports/pdf",
        json={"acknowledge_integrity_exceptions": True},
    )
    assert ok.status_code == 201
    assert len(ok.json()["report_manifest"]["integrity_exceptions"]) == 1


def test_complaint_preparation_encryption_tracking_and_isolation(
    client, test_db, fake_email_service
):
    inc_id, _ = _setup_incident_with_evidence(
        client, fake_email_service, "cmp@example.com"
    )

    c1 = client.post(
        f"/api/v1/incidents/{inc_id}/complaints",
        json={
            "target_portal": "National Cyber Crime Reporting Portal",
            "narrative": "Detailed user-prepared narrative of harassment.",
            "contact_info": "user@example.com / +91 9876543210",
            "status": "prepared",
        },
    )
    assert c1.status_code == 201
    cmp_id = c1.json()["id"]
    assert c1.json()["complaint_reference"].startswith("CMP-")
    assert c1.json()["status"] == "prepared"

    # Narrative & contact info encrypted at rest in DB
    db_cmp = test_db.scalar(
        select(ComplaintRecord).where(ComplaintRecord.id == cmp_id)
    )
    assert "Detailed user-prepared" not in db_cmp.narrative_encrypted
    assert "9876543210" not in (db_cmp.contact_info_encrypted or "")

    # Update tracking status & preserve status history
    u1 = client.patch(
        f"/api/v1/complaints/{cmp_id}",
        json={
            "status": "submitted",
            "external_reference_number": "CYB-2026-9991",
            "submission_date": "2026-12-11",
            "status_notes": "Submitted online by user.",
        },
    )
    assert u1.status_code == 200
    assert u1.json()["status"] == "submitted"
    assert u1.json()["external_reference_number"] == "CYB-2026-9991"
    assert len(u1.json()["status_history"]) == 2

    # Cross-user access prevented
    client.post("/api/v1/auth/logout")
    _setup_incident_with_evidence(client, fake_email_service, "cmp2@example.com")
    assert client.get(f"/api/v1/complaints/{cmp_id}").status_code == 404
    assert client.patch(f"/api/v1/complaints/{cmp_id}", json={"status": "closed"}).status_code == 404


def test_search_truncation_indicator(client, fake_email_service, monkeypatch):
    inc_id, _ = _setup_incident_with_evidence(
        client, fake_email_service, "trunc@example.com"
    )
    monkeypatch.setattr("app.services.search_service.MAX_SEARCH_CANDIDATES", 2)
    res = client.get("/api/v1/search")
    assert res.status_code == 200
    assert res.json()["is_truncated"] is True
    assert res.json()["scanned_limit"] == 2
