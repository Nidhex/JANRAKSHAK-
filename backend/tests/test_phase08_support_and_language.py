from fastapi.testclient import TestClient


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
        ver = client.post("/api/v1/auth/verify-email", json={"token": token})
        assert ver.status_code == 200
    login = client.post(
        "/api/v1/auth/login",
        json={"email": email, "password": "StrongPassword123!"},
    )
    assert login.status_code == 200
    return login.json()["user"]


def test_support_resources_verified_metadata_and_no_private_data(client: TestClient):
    res = client.get("/api/v1/support/resources")
    assert res.status_code == 200
    data = res.json()
    assert data["region"] == "India"
    assert "does not submit complaints" in data["disclaimer"]

    helplines = {h["number_or_url"]: h for h in data["helplines"]}
    assert "112" in helplines
    assert "1930" in helplines
    assert "1098" in helplines
    assert "ERSS-112" in helplines["1098"]["purpose"]
    assert helplines["1098"]["official_source_url"] == "https://www.wcd.gov.in/child/child-helpline"

    for h in data["helplines"]:
        assert h["purpose"]
        assert h["intended_audience"]
        assert h["official_source_url"].startswith("https://")
        assert h["last_reviewed"]

    portals = {p["number_or_url"]: p for p in data["reporting_portals"]}
    assert "https://cybercrime.gov.in/" in portals
    for p in data["reporting_portals"]:
        assert p["official_source_url"].startswith("https://")
        assert p["last_reviewed"]


def test_language_preference_persistence_and_user_isolation(
    client: TestClient, fake_email_service
):
    _register_and_login(client, fake_email_service, "hindi.user@example.com", "Hindi User")
    me1 = client.get("/api/v1/auth/me")
    assert me1.status_code == 200
    assert me1.json()["preferred_language"] == "en"

    patched = client.patch("/api/v1/auth/me", json={"preferred_language": "hi"})
    assert patched.status_code == 200
    assert patched.json()["preferred_language"] == "hi"

    me_again = client.get("/api/v1/auth/me")
    assert me_again.status_code == 200
    assert me_again.json()["preferred_language"] == "hi"

    # Log in as a second user — must remain isolated at default "en"
    client.post("/api/v1/auth/logout")
    _register_and_login(client, fake_email_service, "english.user@example.com", "English User")
    me2 = client.get("/api/v1/auth/me")
    assert me2.status_code == 200
    assert me2.json()["preferred_language"] == "en"


def test_complaint_checklist_seen_persistence_and_isolation(
    client: TestClient, fake_email_service
):
    _register_and_login(
        client, fake_email_service, "checklist.a@example.com", "Checklist A"
    )
    me1 = client.get("/api/v1/auth/me")
    assert me1.status_code == 200
    assert me1.json()["complaint_checklist_seen"] is False

    patched = client.patch("/api/v1/auth/me", json={"complaint_checklist_seen": True})
    assert patched.status_code == 200
    assert patched.json()["complaint_checklist_seen"] is True

    me_again = client.get("/api/v1/auth/me")
    assert me_again.status_code == 200
    assert me_again.json()["complaint_checklist_seen"] is True

    # Log in as second user — must still default to False
    client.post("/api/v1/auth/logout")
    _register_and_login(
        client, fake_email_service, "checklist.b@example.com", "Checklist B"
    )
    me2 = client.get("/api/v1/auth/me")
    assert me2.status_code == 200
    assert me2.json()["complaint_checklist_seen"] is False
