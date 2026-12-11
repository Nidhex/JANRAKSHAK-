"""
Repeatable, isolated demonstration data seeder for JANRAKSHAK.
Creates ONLY a clearly labelled synthetic demonstration account (demo@janrakshak.local)
and never touches or mixes with real user accounts.

Usage (from backend/):
    python -m scripts.seed_demo_data
"""

import io
import sys
from pathlib import Path
from PIL import Image, ImageDraw
from reportlab.pdfgen import canvas
from sqlalchemy import select

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from fastapi.testclient import TestClient  # noqa: E402
from app.core.database import SessionLocal  # noqa: E402
from app.models.user import User  # noqa: E402
from app.main import app  # noqa: E402


DEMO_EMAIL = "demo@example.com"
DEMO_PASSWORD = "DemoUser123!"


def _make_synthetic_screenshot() -> bytes:
    img = Image.new("RGB", (900, 320), color=(255, 255, 255))
    draw = ImageDraw.Draw(img)
    lines = [
        "[SYNTHETIC DEMO SCREENSHOT - NOT REAL EVIDENCE]",
        "From: @demo_bully_account  |  05/12/2026 21:15",
        "Message: If you do not delete your post, I will leak your",
        "phone number +91 9876543210 and embarrass you everywhere.",
        "Profile: https://example.invalid/demo_bully_account",
    ]
    y = 25
    for line in lines:
        draw.text((25, y), line, fill=(20, 20, 20))
        y += 45
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()


def _make_synthetic_pdf() -> bytes:
    buf = io.BytesIO()
    c = canvas.Canvas(buf)
    c.drawString(72, 740, "JANRAKSHAK SYNTHETIC DEMO PDF ATTACHMENT")
    c.drawString(72, 710, "This is a synthetic demonstration document for walkthroughs only.")
    c.showPage()
    c.save()
    return buf.getvalue()


def main() -> None:
    with SessionLocal() as db:
        existing = db.scalar(select(User).where(User.email == DEMO_EMAIL))
        if existing:
            print(f"Demo user {DEMO_EMAIL} already exists (id={existing.id}). Skipping.")
            return

    client = TestClient(app)
    reg = client.post(
        "/api/v1/auth/register",
        json={
            "name": "Asha Demo (Synthetic)",
            "email": DEMO_EMAIL,
            "password": DEMO_PASSWORD,
        },
    )
    assert reg.status_code == 201, reg.text

    login = client.post(
        "/api/v1/auth/login",
        json={"email": DEMO_EMAIL, "password": DEMO_PASSWORD},
    )
    assert login.status_code == 200, login.text

    inc = client.post(
        "/api/v1/incidents",
        json={
            "title": "[DEMO] Repeated Online Threats & Impersonation",
            "description": "Synthetic demonstration incident showing how JANRAKSHAK organizes evidence.",
            "platform": "Instagram",
        },
    )
    assert inc.status_code == 201, inc.text
    inc_id = inc.json()["id"]
    case_code = inc.json()["case_code"]

    txt_bytes = (
        "[SYNTHETIC DEMO CHAT EXPORT]\n"
        "05/12/2026 21:15 - @demo_bully_account: Stop posting or I will share your private photos.\n"
        "06/12/2026 09:10 - @demo_bully_account: Everyone is laughing at you.\n"
    ).encode("utf-8")

    up = client.post(
        f"/api/v1/incidents/{inc_id}/evidence",
        data={"platform": "Instagram"},
        files=[
            ("files", ("demo_threat_screenshot.png", _make_synthetic_screenshot(), "image/png")),
            ("files", ("demo_chat_export.txt", txt_bytes, "text/plain")),
            ("files", ("demo_reference.pdf", _make_synthetic_pdf(), "application/pdf")),
        ],
    )
    assert up.status_code == 201, up.text
    ev_png, ev_txt, _ev_pdf = up.json()["uploaded"]

    # Extract TXT (always works) and attempt PNG OCR (works when Tesseract is configured)
    assert client.post(f"/api/v1/evidence/{ev_txt['id']}/ocr", json={}).status_code == 200
    ocr_png = client.post(f"/api/v1/evidence/{ev_png['id']}/ocr", json={})
    if ocr_png.status_code != 200:
        print(f"Note: PNG OCR skipped ({ocr_png.status_code}). TXT extraction succeeded.")

    # Local heuristic AI analysis + approved summary
    assert client.post(f"/api/v1/evidence/{ev_txt['id']}/analyze", json={}).status_code == 200
    assert client.post(f"/api/v1/incidents/{inc_id}/summary/generate", json={}).status_code == 200
    assert client.post(f"/api/v1/incidents/{inc_id}/summary/approve").status_code == 200

    # Timeline & Suspicious Account
    assert client.post(f"/api/v1/incidents/{inc_id}/timeline/generate").status_code == 200
    acc = client.post(
        f"/api/v1/incidents/{inc_id}/suspicious-accounts",
        json={
            "platform": "Instagram",
            "username": "@demo_bully_account",
            "profile_url": "https://example.invalid/demo_bully_account",
            "phone_number": "+91 9876543210",
            "notes": "Synthetic demonstration account record.",
            "evidence_ids": [ev_png["id"], ev_txt["id"]],
        },
    )
    assert acc.status_code == 201, acc.text

    print(f"Demo dataset seeded for {DEMO_EMAIL} / {DEMO_PASSWORD} (incident={case_code}).")


if __name__ == "__main__":
    main()
