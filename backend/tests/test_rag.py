import json
from pathlib import Path

_ARTICLES = json.loads((Path(__file__).resolve().parents[2] / "data" / "articles.json").read_text(encoding="utf-8"))
EXPECTED_ARTICLES = len(_ARTICLES)
EXPECTED_LAW_NUMBERS = {a["number"] for a in _ARTICLES}

from datetime import date

from retrieve import load_articles
import answer
import retrieve


def test_effective_date_status_detection():
    art = {
        "id": "test-art",
        "effective_from": "2025-02-13",
        "effective_to": "2025-05-13",
    }
    assert retrieve.status(art, today=date(2025, 1, 1)) == "not_yet"
    assert retrieve.status(art, today=date(2025, 3, 1)) == "active"
    assert retrieve.status(art, today=date(2025, 6, 1)) == "expired"
    assert retrieve.status({"id": "no-date"}, today=date(2025, 3, 1)) == "unknown"


def test_real_retrieval_law6_tax_rate():
    docs = retrieve.load_articles()
    emb = retrieve.build_index(docs)
    assert len(docs) == len(load_articles())

    res = retrieve.retrieve(
        "مشروعي حجم أعماله السنوي 3 مليون جنيه، نسبة الضريبة كام؟",
        docs,
        emb,
        today=date(2025, 4, 1),
    )
    assert len(res["active"]) > 0
    top_ids = [h["doc"]["id"] for h in res["active"]]
    assert "law-6-2025-art-10" in top_ids


def test_expired_only_and_expired_better_note():
    docs = retrieve.load_articles()
    emb = retrieve.build_index(docs)

    def stub_llm(_sys, _usr, **_kw):
        return "توضيح بناءً على المواد السارية."

    # When both active articles and a higher-scoring expired article exist, returns active + expired warning note
    res_mixed = answer.ask(
        "عايز أقدم طلب إنهاء منازعة ضريبية عن فحص تقديري قبل 2020",
        docs,
        emb,
        stub_llm,
        today=date(2026, 12, 9),
    )
    assert res_mixed["status"] == "expired_only"
    assert any("2025-08-12" in n for n in res_mixed["notes"])

    # When only expired articles exist in the evaluated subset, LLM is NOT called and status is expired_only
    expired_indices = [i for i, d in enumerate(docs) if d.get("effective_to")]
    expired_docs = [docs[i] for i in expired_indices]
    expired_emb = emb[expired_indices]

    def fail_if_called(*_args, **_kwargs):
        raise AssertionError("LLM should not be called when only expired articles match")

    res_expired = answer.ask(
        "عايز أقدم طلب إنهاء منازعة ضريبية عن فحص تقديري قبل 2020",
        expired_docs,
        expired_emb,
        fail_if_called,
        today=date(2026, 12, 9),
    )
    assert res_expired["status"] == "expired_only"
    assert len(res_expired["citations"]) == 1
    assert res_expired["citations"][0]["effective_to"] is not None


def test_upcoming_only_detection():
    docs = retrieve.load_articles()
    emb = retrieve.build_index(docs)

    def fail_if_called(*_args, **_kwargs):
        raise AssertionError("LLM should not be called before effective_from")

    res = answer.ask(
        "مشروعي حجم أعماله السنوي 3 مليون جنيه، نسبة الضريبة كام؟",
        docs,
        emb,
        fail_if_called,
        today=date(2025, 1, 1),
    )
    assert res["status"] == "upcoming_only"
    assert len(res["citations"]) == 1
    assert res["citations"][0]["status"] == "not_yet"


def test_low_confidence_no_hallucination():
    docs = retrieve.load_articles()
    emb = retrieve.build_index(docs)

    def fail_if_called(*_args, **_kwargs):
        raise AssertionError("LLM should not be called on low-confidence unrelated queries")

    res = answer.ask(
        "What is the best recipe for chocolate cake in Paris?",
        docs,
        emb,
        fail_if_called,
        today=date(2025, 4, 1),
    )
    assert res["status"] == "low_confidence"
    assert res["citations"] == []


def test_legacy_endpoints(client):
    root_resp = client.get("/")
    assert root_resp.status_code == 200
    assert root_resp.json()["articles_loaded"] == len(load_articles())

    art_resp = client.get("/articles")
    assert art_resp.status_code == 200
    articles = art_resp.json()["articles"]
    assert len(articles) == len(load_articles())
    assert {"id", "law_id", "number", "article", "effective_from", "effective_to", "status"} <= set(articles[0].keys())

    ask_resp = client.post("/ask", json={"question": "ما هي نسبة الضريبة لمشروع حجم أعماله 3 مليون جنيه؟"})
    assert ask_resp.status_code == 200
    data = ask_resp.json()
    assert data["status"] == "active"
    assert len(data["citations"]) >= 1
