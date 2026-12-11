import io
from PIL import Image, ImageDraw
from sqlalchemy import select

from app.api.v1.evidence import get_storage_service
from app.models.audit import AuditEvent
from app.models.evidence import Evidence
from app.models.processing import ExtractedText
from app.services.encryption_service import EncryptionService


def _make_text_png(text: str = "Threatening message") -> bytes:
    img = Image.new("RGB", (320, 100), color=(255, 255, 255))
    draw = ImageDraw.Draw(img)
    draw.text((10, 40), text, fill=(0, 0, 0))
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()


def _make_exif_jpg_with_gps() -> bytes:
    from fractions import Fraction
    img = Image.new("RGB", (64, 48), color=(10, 20, 30))
    exif = Image.Exif()
    exif[274] = 6  # Orientation
    exif[305] = "TestCameraApp 1.0"  # Software
    exif[36867] = "2026:12:01 14:30:00"  # DateTimeOriginal
    exif[34853] = {1: "N", 2: (Fraction(28, 1), Fraction(36, 1), Fraction(0, 1))}  # GPSInfo (must be excluded!)
    buf = io.BytesIO()
    img.save(buf, format="JPEG", exif=exif)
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
        json={"title": f"Case for {email}", "platform": "Instagram"},
    ).json()
    return inc["id"]


def test_encryption_at_rest_for_files_and_extracted_text(client, test_db, fake_email_service):
    inc_id = _setup_user_and_incident(client, fake_email_service, "enc@example.com")
    txt_bytes = "Secret sensitive chat message".encode("utf-8")

    up = client.post(
        f"/api/v1/incidents/{inc_id}/evidence",
        files=[("files", ("chat.txt", txt_bytes, "text/plain"))],
        data={"platform": "WhatsApp"},
    )
    assert up.status_code == 201
    ev_id = up.json()["uploaded"][0]["id"]

    db_ev = test_db.scalar(select(Evidence).where(Evidence.id == ev_id))
    assert db_ev.encryption_version == "aes-256-gcm-v1"
    assert db_ev.encryption_nonce is not None

    # Physical file on disk is ciphertext, NOT plaintext
    storage = client.app.dependency_overrides[get_storage_service]()
    raw_disk = storage.get_file_path(db_ev.storage_key).read_bytes()
    assert raw_disk != txt_bytes
    assert b"Secret sensitive chat message" not in raw_disk

    # Run TXT extraction -> encrypted in DB, decrypted in API response
    ocr_res = client.post(f"/api/v1/evidence/{ev_id}/ocr", json={"language": "eng"})
    assert ocr_res.status_code == 200
    assert ocr_res.json()["display_text"] == "Secret sensitive chat message"
    assert ocr_res.json()["extraction_status"] == "direct_text"

    db_ext = test_db.scalar(select(ExtractedText).where(ExtractedText.evidence_id == ev_id))
    assert "Secret sensitive chat message" not in db_ext.raw_ocr_text_encrypted

    # EncryptionService round-trip check
    enc = EncryptionService()
    ct, nonce, _ = enc.encrypt_text("roundtrip", associated_data=b"aad")
    assert enc.decrypt_text(ct, nonce_b64=nonce, associated_data=b"aad") == "roundtrip"


def test_missing_tesseract_returns_503_honestly(client, fake_email_service, monkeypatch):
    inc_id = _setup_user_and_incident(client, fake_email_service, "notess@example.com")
    png = _make_text_png()
    ev_id = client.post(
        f"/api/v1/incidents/{inc_id}/evidence",
        files=[("files", ("dm.png", png, "image/png"))],
        data={"platform": "Instagram"},
    ).json()["uploaded"][0]["id"]

    monkeypatch.setattr("app.services.ocr_service.shutil.which", lambda _: None)
    res = client.post(f"/api/v1/evidence/{ev_id}/ocr", json={"language": "eng"})
    assert res.status_code == 503
    assert "tesseract" in res.json()["detail"].lower()


def test_ocr_english_low_confidence_blank_timeout_hindi_and_edit_preservation(
    client, test_db, fake_email_service, monkeypatch
):
    inc_id = _setup_user_and_incident(client, fake_email_service, "ocr@example.com")
    png = _make_text_png()
    ev_id = client.post(
        f"/api/v1/incidents/{inc_id}/evidence",
        files=[("files", ("dm.png", png, "image/png"))],
        data={"platform": "Instagram"},
    ).json()["uploaded"][0]["id"]
    orig_hash = client.get(f"/api/v1/evidence/{ev_id}").json()["sha256_hash"]

    monkeypatch.setattr("app.services.ocr_service.shutil.which", lambda _: "tesseract")
    monkeypatch.setattr(
        "app.services.ocr_service.pytesseract.get_languages", lambda config="": ["eng"]
    )

    # Hindi unavailable when 'hin' is missing
    hi_missing = client.post(f"/api/v1/evidence/{ev_id}/ocr", json={"language": "hin"})
    assert hi_missing.status_code == 422

    # English OCR with low confidence (ignores -1 invalid confidences)
    monkeypatch.setattr(
        "app.services.ocr_service.pytesseract.image_to_data",
        lambda *a, **kw: {
            "text": ["", "Harassing", "message", ""],
            "conf": ["-1", "45", "55", "-1"],
        },
    )
    res = client.post(f"/api/v1/evidence/{ev_id}/ocr", json={"language": "eng"})
    assert res.status_code == 200
    body = res.json()
    assert body["raw_ocr_text"] == "Harassing message"
    assert body["confidence_score"] == 50.0
    assert body["is_low_confidence"] is True
    assert body["word_count"] == 2

    # User edits extracted text
    edited = client.patch(
        f"/api/v1/evidence/{ev_id}/ocr",
        json={"edited_text": "Harassing message (corrected)"},
    )
    assert edited.status_code == 200
    assert edited.json()["is_edited"] is True
    assert edited.json()["display_text"] == "Harassing message (corrected)"
    assert edited.json()["raw_ocr_text"] == "Harassing message"

    # Rerun OCR preserves user edits!
    monkeypatch.setattr(
        "app.services.ocr_service.pytesseract.image_to_data",
        lambda *a, **kw: {
            "text": ["Harassing", "message", "v2"],
            "conf": ["90", "92", "88"],
        },
    )
    rerun = client.post(f"/api/v1/evidence/{ev_id}/ocr", json={"language": "eng"})
    assert rerun.status_code == 200
    assert rerun.json()["raw_ocr_text"] == "Harassing message v2"
    assert rerun.json()["edited_text"] == "Harassing message (corrected)"
    assert rerun.json()["is_edited"] is True

    # Blank image handling
    monkeypatch.setattr(
        "app.services.ocr_service.pytesseract.image_to_data",
        lambda *a, **kw: {"text": ["", "   "], "conf": ["-1", "-1"]},
    )
    blank = client.post(f"/api/v1/evidence/{ev_id}/ocr", json={"language": "eng"})
    assert blank.status_code == 200
    assert blank.json()["extraction_status"] == "blank"

    # Timeout handling -> 504
    def raise_timeout(*a, **kw):
        raise RuntimeError("Tesseract process timeout")

    monkeypatch.setattr(
        "app.services.ocr_service.pytesseract.image_to_data", raise_timeout
    )
    to_res = client.post(f"/api/v1/evidence/{ev_id}/ocr", json={"language": "eng"})
    assert to_res.status_code == 504

    # Hindi works when 'hin' language pack is present
    monkeypatch.setattr(
        "app.services.ocr_service.pytesseract.get_languages",
        lambda config="": ["eng", "hin"],
    )
    monkeypatch.setattr(
        "app.services.ocr_service.pytesseract.image_to_data",
        lambda *a, **kw: {"text": ["नमस्ते"], "conf": ["88"]},
    )
    hi_ok = client.post(f"/api/v1/evidence/{ev_id}/ocr", json={"language": "hin"})
    assert hi_ok.status_code == 200
    assert hi_ok.json()["language"] == "hin"

    # Original evidence SHA-256 unchanged after all OCR operations
    verify = client.post(f"/api/v1/evidence/{ev_id}/verify-integrity")
    assert verify.json()["result"] == "MATCH"
    assert verify.json()["recorded_sha256"] == orig_hash


def test_pdf_ocr_rejected_and_metadata_exif_gps_excluded(
    client, test_db, fake_email_service
):
    inc_id = _setup_user_and_incident(client, fake_email_service, "meta@example.com")
    jpg_exif = _make_exif_jpg_with_gps()
    pdf_bytes = b"%PDF-1.4\n%%EOF"

    up = client.post(
        f"/api/v1/incidents/{inc_id}/evidence",
        files=[
            ("files", ("cam.jpg", jpg_exif, "image/jpeg")),
            ("files", ("doc.pdf", pdf_bytes, "application/pdf")),
        ],
        data={"platform": "WhatsApp"},
    ).json()["uploaded"]
    jpg_id = next(i["id"] for i in up if i["original_filename"] == "cam.jpg")
    pdf_id = next(i["id"] for i in up if i["original_filename"] == "doc.pdf")

    # PDF OCR rejected
    assert client.post(f"/api/v1/evidence/{pdf_id}/ocr", json={"language": "eng"}).status_code == 422

    # Metadata extraction on JPEG with EXIF excludes GPSInfo
    m_res = client.post(f"/api/v1/evidence/{jpg_id}/metadata")
    assert m_res.status_code == 200
    m = m_res.json()
    assert m["image_width"] == 64
    assert m["image_height"] == 48
    assert m["exif_capture_at"] == "2026:12:01 14:30:00"
    assert m["software"] == "TestCameraApp 1.0"
    assert "GPSInfo" not in (m["sanitized_metadata_json"] or {})

    # Cross-user access rejected
    client.post("/api/v1/auth/logout")
    _setup_user_and_incident(client, fake_email_service, "other@example.com")
    assert client.get(f"/api/v1/evidence/{jpg_id}/metadata").status_code == 404
    assert client.get(f"/api/v1/evidence/{jpg_id}/ocr").status_code == 404
    assert client.post(f"/api/v1/evidence/{jpg_id}/ocr", json={"language": "eng"}).status_code == 404
