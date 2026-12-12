import pytest

from app.core.config import settings
from app.services.media_service import media_service
from tests.conftest import register_and_login


@pytest.fixture()
def fake_media():
    calls = {}

    def fake_transcribe(data, filename, language):
        calls["transcribe"] = (len(data), filename, language)
        return "ما هي نسبة الضريبة على توزيعات الأرباح؟"

    def fake_vision(data, content_type):
        calls["vision"] = (len(data), content_type)
        return "إخطار من مصلحة الضرائب بخصوص منازعة ضريبية وفحص تقدير"

    media_service.transcribe_override = fake_transcribe
    media_service.vision_override = fake_vision
    yield calls
    media_service.transcribe_override = None
    media_service.vision_override = None


def _headers(client, email):
    auth = register_and_login(client, email=email)
    return {"Authorization": f"Bearer {auth['access_token']}"}


def test_transcribe_voice_returns_text(client, fake_media):
    headers = _headers(client, "voice@taxora.eg")
    r = client.post(
        "/api/v1/chat/transcribe",
        headers=headers,
        files={"file": ("q.webm", b"\x1a\x45\xdf\xa3fake-audio", "audio/webm;codecs=opus")},
        data={"language": "ar"},
    )
    assert r.status_code == 200, r.text
    assert "توزيعات" in r.json()["text"]
    assert fake_media["transcribe"][1:] == ("q.webm", "ar")


def test_media_endpoints_require_auth(client, fake_media):
    r = client.post("/api/v1/chat/transcribe", files={"file": ("q.webm", b"abc", "audio/webm")})
    assert r.status_code == 401
    r = client.post("/api/v1/chat/extract-image", files={"file": ("a.png", b"abc", "image/png")})
    assert r.status_code == 401


def test_rejects_unsupported_types_and_oversized_files(client, fake_media, monkeypatch):
    headers = _headers(client, "media-limits@taxora.eg")
    r = client.post("/api/v1/chat/transcribe", headers=headers, files={"file": ("x.txt", b"hello", "text/plain")})
    assert r.status_code == 415
    r = client.post("/api/v1/chat/extract-image", headers=headers, files={"file": ("x.pdf", b"%PDF", "application/pdf")})
    assert r.status_code == 415

    monkeypatch.setattr(settings, "MAX_IMAGE_UPLOAD_MB", 1)
    big = b"\x89PNG" + b"0" * (1024 * 1024 + 10)
    r = client.post("/api/v1/chat/extract-image", headers=headers, files={"file": ("big.png", big, "image/png")})
    assert r.status_code == 413
    assert "vision" not in fake_media


def test_image_without_api_key_returns_503(client, monkeypatch):
    headers = _headers(client, "nokey@taxora.eg")
    monkeypatch.setattr(settings, "LLM_API_KEY", "")
    monkeypatch.setattr(settings, "VISION_API_KEY", "")
    monkeypatch.setattr(settings, "HF_TOKEN", "")
    media_service._vision_client = None
    r = client.post("/api/v1/chat/extract-image", headers=headers, files={"file": ("a.png", b"\x89PNG", "image/png")})
    assert r.status_code == 503


def test_ask_with_image_attachment_uses_extracted_text_for_retrieval(client, fake_media):
    headers = _headers(client, "image-ask@taxora.eg")
    extracted = client.post(
        "/api/v1/chat/extract-image",
        headers=headers,
        files={"file": ("notice.jpg", b"\xff\xd8\xff-fake-jpeg", "image/jpeg")},
    ).json()["text"]

    # Image only, no typed question: the extracted text (about a tax dispute) drives retrieval.
    r = client.post(
        "/api/v1/chat/ask",
        headers=headers,
        json={
            "question": "",
            "language": "ar",
            "input_type": "image",
            "attachments": [{"kind": "image", "extracted_text": extracted, "filename": "notice.jpg"}],
        },
    )
    assert r.status_code == 200, r.text
    body = r.json()
    # Law 5/2025 art. 4 (tax dispute settlement) expired on 2025-05-13, so the existing RAG
    # engine surfaces it as an expiry note rather than an active citation.
    assert any("2025-05-13" in n for n in body["notes"]), body

    detail = client.get(f"/api/v1/chat/conversations/{body['conversation_id']}", headers=headers).json()
    user_msg = detail["messages"][0]
    assert user_msg["input_type"] == "image"
    assert user_msg["attachments"][0]["extracted_text"] == extracted
    assert user_msg["content"]  # default question filled in


def test_ask_voice_input_is_recorded(client, fake_media):
    headers = _headers(client, "voice-ask@taxora.eg")
    transcript = "What is the tax on dividend distributions?"
    r = client.post(
        "/api/v1/chat/ask",
        headers=headers,
        json={
            "question": transcript,
            "language": "en",
            "input_type": "voice",
            "attachments": [{"kind": "voice", "extracted_text": transcript}],
        },
    )
    assert r.status_code == 200, r.text
    detail = client.get(f"/api/v1/chat/conversations/{r.json()['conversation_id']}", headers=headers).json()
    assert detail["messages"][0]["input_type"] == "voice"
    assert detail["messages"][0]["content"] == transcript


def test_ask_rejects_empty_question_without_image(client):
    headers = _headers(client, "empty@taxora.eg")
    r = client.post("/api/v1/chat/ask", headers=headers, json={"question": " "})
    assert r.status_code == 422


def test_extract_text_document_and_ask_about_it(client, fake_media):
    headers = _headers(client, "doc@taxora.eg")
    long_text = ("سطر عام. " * 800) + "منازعة ضريبية وفحص تقدير"
    r = client.post(
        "/api/v1/chat/extract-document",
        headers=headers,
        files={"file": ("n.txt", long_text.encode("utf-8"), "text/plain")},
    )
    assert r.status_code == 200, r.text
    r = client.post(
        "/api/v1/chat/ask",
        headers=headers,
        json={
            "question": "",
            "language": "ar",
            "input_type": "document",
            "attachments": [{"kind": "document", "extracted_text": r.json()["text"], "filename": "n.txt"}],
        },
    )
    assert r.status_code == 200, r.text


def test_scanned_pdf_falls_back_to_ocr(client, fake_media):
    import io

    from PIL import Image

    buf = io.BytesIO()
    Image.new("RGB", (200, 200), "white").save(buf, format="PDF")
    headers = _headers(client, "scan@taxora.eg")
    r = client.post(
        "/api/v1/chat/extract-document",
        headers=headers,
        files={"file": ("scan.pdf", buf.getvalue(), "application/pdf")},
    )
    assert r.status_code == 200, r.text
    assert fake_media["vision"][1] == "image/png"


def test_document_rejects_unsupported_and_damaged_files(client, fake_media):
    headers = _headers(client, "baddoc@taxora.eg")
    r = client.post("/api/v1/chat/extract-document", headers=headers, files={"file": ("a.exe", b"MZ", "application/octet-stream")})
    assert r.status_code == 415
    r = client.post("/api/v1/chat/extract-document", headers=headers, files={"file": ("a.pdf", b"not a pdf", "application/pdf")})
    assert r.status_code == 502
