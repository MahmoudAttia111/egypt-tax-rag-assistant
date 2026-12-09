from tests.conftest import register_and_login


def test_bookmarks_saved_answers_and_preferences(client):
    auth = register_and_login(client, email="saved@taxora.eg")
    headers = {"Authorization": f"Bearer {auth['access_token']}"}

    # Bookmark an article
    bm = client.post(
        "/api/v1/bookmarks",
        headers=headers,
        json={"article_id": "law-6-2025-art-10", "folder": "SME Rates", "note": "Check 1% tier"},
    )
    assert bm.status_code == 201
    bm_id = bm.json()["id"]
    assert bm.json()["article_title"]

    # List & search bookmarks
    bms = client.get("/api/v1/bookmarks", headers=headers, params={"q": "1% tier"})
    assert bms.status_code == 200
    assert len(bms.json()) == 1

    # Save an AI answer
    sa = client.post(
        "/api/v1/saved-answers",
        headers=headers,
        json={
            "title": "3M Turnover Rate",
            "question": "نسبة الضريبة لحجم أعمال 3 مليون؟",
            "answer": "1% وفقا للمادة 10 من قانون 6/2025",
            "status": "active",
            "citations": [{"ref": "6/2025 مادة 10"}],
            "folder": "SME Rates",
        },
    )
    assert sa.status_code == 201
    sa_id = sa.json()["id"]

    # Preferences update
    pref = client.patch(
        "/api/v1/users/preferences",
        headers=headers,
        json={"language": "en", "theme": "dark"},
    )
    assert pref.status_code == 200
    assert pref.json()["language"] == "en"
    assert pref.json()["theme"] == "dark"

    # Dashboard reflects counts
    dash = client.get("/api/v1/users/dashboard", headers=headers)
    assert dash.status_code == 200
    assert dash.json()["total_bookmarks"] == 1
    assert dash.json()["total_saved_answers"] == 1

    # Cleanup
    assert client.delete(f"/api/v1/bookmarks/{bm_id}", headers=headers).status_code == 204
    assert client.delete(f"/api/v1/saved-answers/{sa_id}", headers=headers).status_code == 204
