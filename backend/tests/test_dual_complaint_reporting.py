from fastapi.testclient import TestClient
from sqlalchemy import select

from app.models.reporting import ComplaintRecord


def _register_and_login(
    client: TestClient, fake_email_service, email: str, name: str = "User"
):
    reg = client.post(
        "/api/v1/auth/register",
        json={"name": name, "email": email, "password": "StrongPassword123!"},
    )
    assert reg.status_code == 201
    if fake_email_service.sent:
        token = fake_email_service.sent[-1][1]
        assert client.post("/api/v1/auth/verify-email", json={"token": token}).status_code == 200
    assert (
        client.post(
            "/api/v1/auth/login",
            json={"email": email, "password": "StrongPassword123!"},
        ).status_code
        == 200
    )


def test_anonymous_complaint_without_auth_and_privacy_isolation(
    client: TestClient, test_db, fake_email_service
):
    # 1. Submit anonymously without logging in and without identity fields
    res = client.post(
        "/api/v1/complaints/anonymous",
        data={
            "incident_category": "Online Crime Against Women / Children",
            "incident_datetime": "2026-12-05 21:00",
            "platform_involved": "Instagram",
            "narrative": "Repeated threatening messages from an unknown account.",
            "suspect_username": "@anon_harasser",
        },
        files=[("files", ("chat.txt", b"Threat message from @anon_harasser", "text/plain"))],
    )
    assert res.status_code == 201
    body = res.json()
    assert body["complaint_reference"].startswith("ANON-")
    assert body["reporting_mode"] == "anonymous"
    assert body["tracking_enabled"] is False
    assert body["attachments_count"] == 1

    # Duplicate anonymous report rejected
    dup = client.post(
        "/api/v1/complaints/anonymous",
        data={
            "incident_category": "Online Crime Against Women / Children",
            "incident_datetime": "2026-12-05 21:00",
            "platform_involved": "Instagram",
            "narrative": "Repeated threatening messages from an unknown account.",
        },
    )
    assert dup.status_code == 409

    # 2. Even when logged in, anonymous submission is NOT linked to user_id
    _register_and_login(client, fake_email_service, "anon.check@example.com", "Check User")
    res2 = client.post(
        "/api/v1/complaints/anonymous",
        data={
            "incident_category": "Cyberbullying / Online Harassment",
            "incident_datetime": "2026-12-06 10:00",
            "platform_involved": "WhatsApp",
            "narrative": "Harassing messages sent while user happened to have a session.",
        },
    )
    assert res2.status_code == 201
    ref2 = res2.json()["complaint_reference"]

    row2 = test_db.scalar(
        select(ComplaintRecord).where(ComplaintRecord.complaint_reference == ref2)
    )
    assert row2 is not None
    assert row2.user_id is None
    assert row2.incident_id is None
    assert row2.complainant_info_encrypted is None

    # Authenticated user's complaint list must NEVER expose anonymous records
    listed = client.get("/api/v1/complaints").json()["items"]
    assert all(item["reporting_mode"] == "identified" for item in listed)


def test_identified_complaint_financial_encryption_tracking_and_isolation(
    client: TestClient, test_db, fake_email_service
):
    _register_and_login(client, fake_email_service, "det.a@example.com", "Complainant A")

    res = client.post(
        "/api/v1/complaints/identified",
        json={
            "incident_category": "Financial Fraud",
            "incident_datetime": "2026-12-05 18:15",
            "platform_involved": "WhatsApp",
            "narrative": "Fraudster tricked me into transferring money via a fake payment link.",
            "complainant_info": {
                "full_name": "Riya Sharma",
                "mobile_number": "9876543210",
                "email": "det.a@example.com",
                "state": "Maharashtra",
                "district": "Pune",
            },
            "suspect_info": {
                "username": "@fake_pay_support",
                "mobile_number": "9999988888",
            },
            "financial_info": {
                "bank_wallet_merchant": "Sample UPI",
                "transaction_id_utr": "UTR987654321",
                "transaction_date": "2026-12-05",
                "fraud_amount": "5000 INR",
            },
            "status": "prepared",
        },
    )
    assert res.status_code == 201
    item = res.json()
    assert item["complaint_reference"].startswith("CMP-")
    assert item["reporting_mode"] == "identified"
    assert item["tracking_enabled"] is True
    assert item["financial_info"]["transaction_id_utr"] == "UTR987654321"

    # Sensitive fields must be encrypted in DB
    db_row = test_db.scalar(
        select(ComplaintRecord).where(ComplaintRecord.id == item["id"])
    )
    assert db_row is not None
    assert "Riya Sharma" not in db_row.complainant_info_encrypted
    assert "UTR987654321" not in db_row.financial_info_encrypted

    # Update status & verify status history
    upd = client.patch(
        f"/api/v1/complaints/{item['id']}",
        json={
            "status": "submitted_externally",
            "external_reference_number": "NCRP-2026-777",
            "status_notes": "Submitted on cybercrime.gov.in",
        },
    )
    assert upd.status_code == 200
    assert upd.json()["status"] == "submitted_externally"
    assert len(upd.json()["status_history"]) == 2

    # User B cannot access User A's identified complaint
    client.post("/api/v1/auth/logout")
    _register_and_login(client, fake_email_service, "det.b@example.com", "Complainant B")
    assert client.get(f"/api/v1/complaints/{item['id']}").status_code == 404
    assert client.patch(f"/api/v1/complaints/{item['id']}", json={"status": "closed"}).status_code == 404
