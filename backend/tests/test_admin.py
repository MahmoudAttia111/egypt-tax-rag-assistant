import json
from pathlib import Path

from retrieve import load_articles

_ARTICLES = json.loads((Path(__file__).resolve().parents[2] / "data" / "articles.json").read_text(encoding="utf-8"))
EXPECTED_ARTICLES = len(_ARTICLES)
EXPECTED_LAW_NUMBERS = {a["number"] for a in _ARTICLES}

from tests.conftest import create_admin_and_login, register_and_login


def test_admin_rbac_and_operations(client):
    regular = register_and_login(client, email="regular@taxora.eg")
    reg_headers = {"Authorization": f"Bearer {regular['access_token']}"}

    # Regular user blocked from admin routes
    assert client.get("/api/v1/admin/stats", headers=reg_headers).status_code == 403
    assert client.get("/api/v1/admin/users", headers=reg_headers).status_code == 403

    admin = create_admin_and_login(client)
    admin_headers = {"Authorization": f"Bearer {admin['access_token']}"}

    stats = client.get("/api/v1/admin/stats", headers=admin_headers)
    assert stats.status_code == 200
    assert stats.json()["total_articles_indexed"] == len(load_articles())
    assert stats.json()["total_users"] >= 2

    users = client.get("/api/v1/admin/users", headers=admin_headers)
    assert users.status_code == 200
    target_id = next(u["id"] for u in users.json() if u["email"] == "regular@taxora.eg")

    # Deactivate user
    upd = client.patch(
        f"/api/v1/admin/users/{target_id}",
        headers=admin_headers,
        json={"is_active": False},
    )
    assert upd.status_code == 200
    assert upd.json()["is_active"] is False

    # Deactivated user cannot access API
    assert client.get("/api/v1/auth/me", headers=reg_headers).status_code == 403

    # Upload invalid PDF content -> creates failed ingestion job without crashing
    ingest_resp = client.post(
        "/api/v1/admin/laws/ingest",
        headers=admin_headers,
        files={"file": ("broken_law.pdf", b"not-a-valid-pdf", "application/pdf")},
        data={"law_id": "law-test-2026", "law_number": "99/2026", "law_title": "Test Law"},
    )
    assert ingest_resp.status_code == 201
    assert ingest_resp.json()["status"] == "failed"

    jobs = client.get("/api/v1/admin/ingestion-jobs", headers=admin_headers, params={"status": "failed"})
    assert jobs.status_code == 200
    assert len(jobs.json()) >= 1
