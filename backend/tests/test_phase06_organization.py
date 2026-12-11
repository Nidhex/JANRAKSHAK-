from sqlalchemy import select

from app.models.audit import AuditChainHead, AuditEvent
from app.models.organization import SuspiciousAccount


def _setup_user_incident_and_txt(client, fake_email_service, email: str, text: str):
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
        json={"title": "Harassment Case", "platform": "Instagram"},
    ).json()
    ev = client.post(
        f"/api/v1/incidents/{inc['id']}/evidence",
        files=[("files", ("export.txt", text.encode("utf-8"), "text/plain"))],
        data={
            "platform": "Instagram",
            "user_claimed_capture_at": "2026-12-01T10:00:00Z",
        },
    ).json()["uploaded"][0]
    client.post(f"/api/v1/evidence/{ev['id']}/ocr", json={"language": "eng"})
    return inc["id"], ev["id"]


def test_timeline_generation_ambiguous_dates_manual_events_and_idempotency(
    client, fake_email_service
):
    inc_id, ev_id = _setup_user_incident_and_txt(
        client,
        fake_email_service,
        "tl@example.com",
        "Message on 5 December 2026 and follow-up on 05/12/2026.",
    )

    # Add a manual event first
    manual = client.post(
        f"/api/v1/incidents/{inc_id}/timeline",
        json={
            "event_title": "Blocked account",
            "event_description": "Blocked after saving evidence",
            "event_at": "2026-12-06T12:00:00Z",
        },
    )
    assert manual.status_code == 201
    manual_id = manual.json()["id"]

    # Generate timeline
    gen1 = client.post(f"/api/v1/incidents/{inc_id}/timeline/generate")
    assert gen1.status_code == 200
    items1 = gen1.json()["items"]
    sources = {i["date_source"] for i in items1}
    assert {"manual", "system_upload", "user_provided", "ocr_extracted"}.issubset(sources)

    # Ambiguous date 05/12/2026 requires review and has no confirmed event_at yet
    ambig = next(
        i for i in items1 if i["original_date_text"] == "05/12/2026"
    )
    assert ambig["date_certainty"] == "ambiguous"
    assert ambig["review_status"] == "pending"
    assert ambig["event_at"] is None

    # Confirm ambiguous date with explicit date
    conf = client.post(
        f"/api/v1/timeline/{ambig['id']}/review",
        json={"decision": "confirmed", "confirmed_event_at": "2026-12-05T00:00:00Z"},
    )
    assert conf.status_code == 200
    assert conf.json()["review_status"] == "confirmed"

    # Regenerating timeline does not duplicate events and preserves confirmed + manual events
    gen2 = client.post(f"/api/v1/incidents/{inc_id}/timeline/generate")
    assert gen2.status_code == 200
    items2 = gen2.json()["items"]
    assert len(items2) == len(items1)
    assert any(i["id"] == manual_id for i in items2)
    ambig_after = next(i for i in items2 if i["id"] == ambig["id"])
    assert ambig_after["review_status"] == "confirmed"

    # Cross-user access rejected
    client.post("/api/v1/auth/logout")
    _setup_user_incident_and_txt(client, fake_email_service, "tl2@example.com", "hi")
    assert client.get(f"/api/v1/incidents/{inc_id}/timeline").status_code == 404


def test_encrypted_search_filters_edited_text_and_isolation(
    client, fake_email_service
):
    inc_id, ev_id = _setup_user_incident_and_txt(
        client,
        fake_email_service,
        "search@example.com",
        "Original threatening keywordalpha text.",
    )
    # Confirm a category
    client.post(
        f"/api/v1/evidence/{ev_id}/categories",
        json={"category_name": "threat", "explanation": "Threatening"},
    )

    # Search original OCR text
    s1 = client.get("/api/v1/search?q=keywordalpha&platform=Instagram&category=threat")
    assert s1.status_code == 200
    assert s1.json()["total"] == 1
    assert s1.json()["items"][0]["match_source"] == "ocr_text"

    # Edit text -> search finds edited text
    client.patch(
        f"/api/v1/evidence/{ev_id}/ocr",
        json={"edited_text": "Corrected keywordbeta message."},
    )
    s2 = client.get("/api/v1/search?q=keywordbeta")
    assert s2.status_code == 200
    assert s2.json()["total"] == 1
    assert s2.json()["items"][0]["match_source"] == "edited_text"

    # Cross-user search isolation
    client.post("/api/v1/auth/logout")
    _setup_user_incident_and_txt(client, fake_email_service, "search2@example.com", "unrelated")
    s3 = client.get("/api/v1/search?q=keywordbeta")
    assert s3.status_code == 200
    assert s3.json()["total"] == 0


def test_suspicious_accounts_encryption_candidates_and_isolation(
    client, test_db, fake_email_service
):
    inc_id, ev_id = _setup_user_incident_and_txt(
        client,
        fake_email_service,
        "acc@example.com",
        "Message from @harasser_99 at https://social.example/harasser_99 or +91 9876543210",
    )

    cands = client.get(f"/api/v1/incidents/{inc_id}/suspicious-accounts/candidates")
    assert cands.status_code == 200
    vals = {c["value"] for c in cands.json()["items"]}
    assert "@harasser_99" in vals

    created = client.post(
        f"/api/v1/incidents/{inc_id}/suspicious-accounts",
        json={
            "platform": "Instagram",
            "username": "@harasser_99",
            "phone_number": "+91 9876543210",
            "notes": "Private victim observation note",
            "linked_evidence_ids": [ev_id],
        },
    )
    assert created.status_code == 201
    acc_id = created.json()["id"]
    assert created.json()["phone_number"] == "+91 9876543210"
    assert created.json()["notes"] == "Private victim observation note"

    # Verify phone & notes are encrypted at rest in DB
    db_row = test_db.scalar(
        select(SuspiciousAccount).where(SuspiciousAccount.id == acc_id)
    )
    assert "9876543210" not in (db_row.phone_number_encrypted or "")
    assert "Private victim observation" not in (db_row.notes_encrypted or "")

    # Update & delete
    upd = client.patch(
        f"/api/v1/suspicious-accounts/{acc_id}",
        json={"notes": "Updated note"},
    )
    assert upd.status_code == 200
    assert upd.json()["notes"] == "Updated note"

    # Cross-user access rejected
    client.post("/api/v1/auth/logout")
    _setup_user_incident_and_txt(client, fake_email_service, "acc2@example.com", "hi")
    assert client.get(f"/api/v1/incidents/{inc_id}/suspicious-accounts").status_code == 404
    assert client.delete(f"/api/v1/suspicious-accounts/{acc_id}").status_code == 404


def test_audit_history_and_tamper_detection(client, test_db, fake_email_service):
    inc_id, _ = _setup_user_incident_and_txt(
        client, fake_email_service, "audit@example.com", "Audit test text"
    )

    a1 = client.get(f"/api/v1/incidents/{inc_id}/audit")
    assert a1.status_code == 200
    assert a1.json()["verification"]["status"] == "verified"
    assert len(a1.json()["items"]) >= 3

    # Tamper an AuditEvent row out-of-band -> verification fails
    ev_row = test_db.scalars(
        select(AuditEvent).where(AuditEvent.incident_id == inc_id)
    ).first()
    ev_row.action = "TAMPERED_ACTION"
    test_db.commit()

    a2 = client.get(f"/api/v1/incidents/{inc_id}/audit")
    assert a2.status_code == 200
    assert a2.json()["verification"]["status"] == "failed"
