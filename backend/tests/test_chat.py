from tests.conftest import register_and_login


def test_chat_persistence_conversation_crud_and_feedback(client):
    auth = register_and_login(client, email="chat@taxora.eg")
    headers = {"Authorization": f"Bearer {auth['access_token']}"}

    # Ask first question (creates conversation automatically)
    r1 = client.post(
        "/api/v1/chat/ask",
        headers=headers,
        json={"question": "ما هي نسبة الضريبة لمشروع حجم أعماله 3 مليون جنيه؟", "language": "ar"},
    )
    assert r1.status_code == 200, r1.text
    d1 = r1.json()
    conv_id = d1["conversation_id"]
    msg_id = d1["assistant_message_id"]
    assert d1["status"] == "active"
    assert d1["disclaimer"]
    assert len(d1["citations"]) >= 1

    # Follow-up in same conversation
    r2 = client.post(
        "/api/v1/chat/ask",
        headers=headers,
        json={"question": "And what about dividend distributions?", "conversation_id": conv_id, "language": "en"},
    )
    assert r2.status_code == 200
    assert r2.json()["conversation_id"] == conv_id

    # Conversation detail has 4 messages (2 user, 2 assistant)
    detail = client.get(f"/api/v1/chat/conversations/{conv_id}", headers=headers)
    assert detail.status_code == 200
    assert len(detail.json()["messages"]) == 4

    # Rename conversation
    ren = client.patch(
        f"/api/v1/chat/conversations/{conv_id}",
        headers=headers,
        json={"title": "Tax Law 6/2025 Inquiry"},
    )
    assert ren.status_code == 200
    assert ren.json()["title"] == "Tax Law 6/2025 Inquiry"

    # Submit feedback
    fb = client.post(
        "/api/v1/chat/feedback",
        headers=headers,
        json={"message_id": msg_id, "rating": "helpful", "comment": "Accurate citation"},
    )
    assert fb.status_code == 200
    assert fb.json()["rating"] == "helpful"

    # Another user cannot read or delete this conversation
    other = register_and_login(client, email="other@taxora.eg")
    other_headers = {"Authorization": f"Bearer {other['access_token']}"}
    forbidden = client.get(f"/api/v1/chat/conversations/{conv_id}", headers=other_headers)
    assert forbidden.status_code == 404

    # Owner deletes conversation
    deleted = client.delete(f"/api/v1/chat/conversations/{conv_id}", headers=headers)
    assert deleted.status_code == 204
