import json
from pathlib import Path

_ARTICLES = json.loads((Path(__file__).resolve().parents[2] / "data" / "articles.json").read_text(encoding="utf-8"))
EXPECTED_ARTICLES = len(_ARTICLES)
EXPECTED_LAW_NUMBERS = {a["number"] for a in _ARTICLES}

from tests.conftest import register_and_login


def test_list_laws_and_filter_articles(client):
    laws_resp = client.get("/api/v1/laws")
    assert laws_resp.status_code == 200
    laws = laws_resp.json()
    assert len(laws) == len(EXPECTED_LAW_NUMBERS)
    assert {l["number"] for l in laws} == EXPECTED_LAW_NUMBERS

    # Filter by law_number & article_number
    art_filter = client.get("/api/v1/laws/articles", params={"law_number": "6/2025", "article_number": "10"})
    assert art_filter.status_code == 200
    payload = art_filter.json()
    assert payload["total"] >= 1
    assert payload["items"][0]["id"] == "law-6-2025-art-10"

    # Keyword search
    kw = client.get("/api/v1/laws/search", params={"q": "عشرين مليون", "year": 2025})
    assert kw.status_code == 200
    assert kw.json()["total"] > 0

    # Filter by effective status
    expired = client.get("/api/v1/laws/articles", params={"effective_status": "expired"})
    assert expired.status_code == 200
    assert all(a["status"] == "expired" for a in expired.json()["items"])


def test_article_detail_and_recently_viewed(client):
    auth = register_and_login(client, email="viewer@taxora.eg")
    headers = {"Authorization": f"Bearer {auth['access_token']}"}

    detail = client.get("/api/v1/laws/articles/law-6-2025-art-10", headers=headers)
    assert detail.status_code == 200
    assert detail.json()["law_id"] == "law-6-2025"

    dash = client.get("/api/v1/users/dashboard", headers=headers)
    assert dash.status_code == 200
    recent_ids = [a["id"] for a in dash.json()["recently_viewed_articles"]]
    assert "law-6-2025-art-10" in recent_ids
