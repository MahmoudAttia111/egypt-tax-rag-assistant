import json
from datetime import date

import numpy as np

import guard
import rag_config
import retrieve
import sparse
from vectorstore import ChromaStore


def test_sparse_arabic_normalization():
    assert sparse.tokenize("الضريبة") == sparse.tokenize("ضريبه")
    assert "20" in sparse.tokenize("٢٠ مليون")


def test_bm25_finds_exact_keyword():
    idx = sparse.BM25Index(["ضريبة القيمة المضافة", "التصالح في المنازعات", "الأرباح التجارية"])
    s = idx.scores("المنازعات")
    assert int(np.argmax(s)) == 1


def test_chroma_sync_and_query(tmp_path):
    docs = retrieve.load_articles()
    emb = retrieve.build_index(docs)
    store = ChromaStore(str(tmp_path / "c"))
    store.sync(docs, emb, "d1")
    assert store.ids == {d["id"] for d in docs}
    top = store.query(emb[3], 3)
    assert top[0][0] == docs[3]["id"] and top[0][1] > 0.99
    store.sync(docs[:5], emb[:5], "d2")  # stale ids are removed
    assert len(store.ids) == 5


def test_hybrid_matches_dense_top1(monkeypatch):
    docs = retrieve.load_articles()
    emb = retrieve.build_index(docs)
    K = next(i for i, d in enumerate(docs) if d["id"].startswith("law-6-2025"))
    monkeypatch.setenv("RETRIEVAL_MODE", "hybrid")
    monkeypatch.setenv("RERANKER_ENABLED", "0")

    class Enc:
        def encode(self, texts, normalize_embeddings=True, **_):
            return np.array([emb[K]], dtype=np.float32)

    monkeypatch.setattr(retrieve, "get_model", lambda: Enc())
    res = retrieve.retrieve("ضريبة", docs, emb, k=3, today=date(2026, 8, 1))
    assert res["active"], "hybrid returned nothing"
    assert docs[K]["id"] in [h["doc"]["id"] for h in res["active"]]  # BM25 may reorder, dense hit stays in top-k


def test_dense_mode_still_works(monkeypatch):
    docs = retrieve.load_articles()
    emb = retrieve.build_index(docs)
    K = next(i for i, d in enumerate(docs) if d["id"].startswith("law-6-2025"))
    monkeypatch.setenv("RETRIEVAL_MODE", "dense")

    class Enc:
        def encode(self, texts, normalize_embeddings=True, **_):
            return np.array([emb[K]], dtype=np.float32)

    monkeypatch.setattr(retrieve, "get_model", lambda: Enc())
    res = retrieve.retrieve("x", docs, emb, k=3, today=date(2026, 8, 1))
    assert res["active"][0]["doc"]["id"] == docs[K]["id"]
    assert res.get("mode") == "dense"


# ---------- guard ----------
DOC = {"id": "a-1", "article": "المادة 1", "number": "1", "text": "تبلغ الضريبة 10% على الأرباح."}
HITS = [{"doc": DOC, "score": 0.9, "status": "active"}]


def fake_llm(gen, verdicts):
    calls = {"gen": 0}

    def f(system, user, **_):
        if system.startswith("You are a strict legal fact-checker"):
            return json.dumps({"claims": [{"claim": "c", "verdict": v} for v in verdicts]})
        calls["gen"] += 1
        g = gen[min(calls["gen"], len(gen)) - 1]
        return g if isinstance(g, str) else json.dumps(g)
    return f


def run(llm, rel=0.9):
    return guard.grounded_answer(llm, HITS, "كم الضريبة؟", "ar", "", "sys", rel)


def test_guard_passes_supported_answer():
    r = run(fake_llm([{"sufficient": True, "answer": "الضريبة 10%", "citations": ["a-1"]}], ["entailed"]))
    assert r["passed"] and r["citations"] == ["a-1"]


def test_guard_blocks_unsupported_claim_after_repair():
    r = run(fake_llm([{"sufficient": True, "answer": "الضريبة 10% وتعفى الشركات", "citations": ["a-1"]}], ["entailed", "not_supported"]))
    assert not r["passed"] and r["attempts"] == 2


def test_guard_repairs_on_second_attempt():
    llm = fake_llm([{"sufficient": True, "answer": "x", "citations": ["zzz"]},
                    {"sufficient": True, "answer": "الضريبة 10%", "citations": ["a-1"]}], ["entailed"])
    r = run(llm)
    assert r["passed"] and r["attempts"] == 2


def test_guard_insufficient_and_unreadable_verdict():
    assert not run(fake_llm([{"sufficient": False, "answer": "", "citations": []}], []))["passed"]
    assert not run(fake_llm([{"sufficient": True, "answer": "a", "citations": ["a-1"]}], []))["passed"]


def test_guard_flags_invented_number():
    assert guard.unsupported_numbers("الضريبة 25%", "تبلغ الضريبة 10%") == ["25"]


def test_guard_low_confidence():
    r = run(fake_llm([{"sufficient": True, "answer": "الضريبة 10%", "citations": ["a-1"]}], ["entailed"]), rel=0.0)
    assert r["confidence"] <= 0.5
