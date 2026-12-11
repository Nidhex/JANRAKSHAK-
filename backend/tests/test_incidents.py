def _login_new_user(client, fake_email_service, email: str):
    client.post(
        "/api/v1/auth/register",
        json={"name": "User", "email": email, "password": "StrongPassword!123"},
    )
    raw_token = fake_email_service.sent[-1][1]
    client.post("/api/v1/auth/verify-email", json={"token": raw_token})
    res = client.post(
        "/api/v1/auth/login",
        json={"email": email, "password": "StrongPassword!123"},
    )
    assert res.status_code == 200


def test_incident_crud_archive_and_search(client, fake_email_service):
    # Unauthenticated access rejected
    assert client.get("/api/v1/incidents").status_code == 401

    _login_new_user(client, fake_email_service, "owner@example.com")

    create_res = client.post(
        "/api/v1/incidents",
        json={
            "title": "Harassment on Instagram",
            "description": "Threatening DMs",
            "platform": "Instagram",
            "incident_date": "2026-12-01",
        },
    )
    assert create_res.status_code == 201
    inc = create_res.json()
    assert inc["status"] == "active"
    assert inc["case_code"].startswith("JR-")
    inc_id = inc["id"]

    # Second incident for filter/search tests
    client.post(
        "/api/v1/incidents",
        json={"title": "Impersonation on Facebook", "platform": "Facebook"},
    )

    list_res = client.get("/api/v1/incidents?platform=Instagram&q=Harassment")
    assert list_res.status_code == 200
    assert list_res.json()["total"] == 1
    assert list_res.json()["items"][0]["id"] == inc_id

    get_res = client.get(f"/api/v1/incidents/{inc_id}")
    assert get_res.status_code == 200
    assert get_res.json()["title"] == "Harassment on Instagram"

    patch_res = client.patch(
        f"/api/v1/incidents/{inc_id}",
        json={"title": "Updated Harassment Case"},
    )
    assert patch_res.status_code == 200
    assert patch_res.json()["title"] == "Updated Harassment Case"

    arch_res = client.post(f"/api/v1/incidents/{inc_id}/archive")
    assert arch_res.status_code == 200
    assert arch_res.json()["status"] == "archived"
    assert arch_res.json()["archived_at"] is not None

    # Invalid ID returns 404
    assert client.get("/api/v1/incidents/non-existent-id").status_code == 404


def test_cross_user_incident_access_prevented(client, fake_email_service):
    _login_new_user(client, fake_email_service, "alice@example.com")
    inc_id = client.post(
        "/api/v1/incidents",
        json={"title": "Alice Private Incident"},
    ).json()["id"]
    client.post("/api/v1/auth/logout")

    _login_new_user(client, fake_email_service, "bob@example.com")
    assert client.get("/api/v1/incidents").json()["total"] == 0
    assert client.get(f"/api/v1/incidents/{inc_id}").status_code == 404
    assert (
        client.patch(
            f"/api/v1/incidents/{inc_id}", json={"title": "Hijacked"}
        ).status_code
        == 404
    )
    assert client.post(f"/api/v1/incidents/{inc_id}/archive").status_code == 404
