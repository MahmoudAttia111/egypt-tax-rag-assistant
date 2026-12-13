import hashlib
import json
import logging
import threading
from datetime import date
from pathlib import Path

import numpy as np

import rag_config
import rerank

logger = logging.getLogger("taxora.retrieve")

BASE_DIR = Path(__file__).resolve().parent
ARTICLES_FILE = BASE_DIR / "data" / "articles.json"
EMB_FILE = BASE_DIR / "data" / "embeddings.npy"
HASH_FILE = BASE_DIR / "data" / "embeddings.hash"
MODEL_NAME = "BAAI/bge-m3"

_model = None
_model_lock = threading.Lock()
_index_lock = threading.Lock()
_store = None  # ChromaStore once build_index has synced it
_bm25_cache = {}

CANDIDATES = 30  # candidates taken from each of the dense and keyword searches
RERANK_POOL = 12  # fused candidates passed to the reranker
RRF_K = 60


def get_model():
    global _model
    if _model is None:
        with _model_lock:
            if _model is None:
                from sentence_transformers import SentenceTransformer
                _model = SentenceTransformer(MODEL_NAME)
    return _model


def load_articles():
    return json.loads(ARTICLES_FILE.read_text(encoding="utf-8"))


def doc_text(d):
    return f'{d["title"]} - {d["article"]}\n{d["text"]}'


def _digest(docs):
    return hashlib.md5("\n".join(doc_text(d) for d in docs).encode("utf-8")).hexdigest()


def build_index(docs, force=False):
    """Return the NumPy embedding matrix (cached on disk) and sync it into ChromaDB."""
    texts = [doc_text(d) for d in docs]
    digest = _digest(docs)

    with _index_lock:
        if not force and EMB_FILE.exists() and HASH_FILE.exists() and HASH_FILE.read_text() == digest:
            emb = np.load(EMB_FILE)
        else:
            emb = get_model().encode(texts, normalize_embeddings=True, batch_size=8, show_progress_bar=True)
            np.save(EMB_FILE, emb)
            HASH_FILE.write_text(digest)
        _sync_store(docs, emb, digest)
        return emb


def _sync_store(docs, emb, digest):
    global _store
    if rag_config.retrieval_mode() != "hybrid":
        return
    try:
        from vectorstore import ChromaStore

        store = ChromaStore(rag_config.chroma_path())
        store.sync(docs, np.asarray(emb), digest)
        _store = store
    except Exception as exc:  # the app must keep working on the NumPy index
        _store = None
        logger.warning("ChromaDB unavailable (%s); using the in-memory NumPy index.", type(exc).__name__)


def status(doc, today=None):
    today = today or date.today()
    if not doc.get("effective_from"):
        return "unknown"

    start = date.fromisoformat(doc["effective_from"])
    end = date.fromisoformat(doc["effective_to"]) if doc.get("effective_to") else None

    if today < start:
        return "not_yet"
    if end and today > end:
        return "expired"
    return "active"


def _split_by_status(ordered, today, k):
    """ordered: hits sorted best-first. Same rules as before: top-k active, plus a better expired/upcoming note."""
    active, best_expired, best_upcoming = [], None, None
    for hit in ordered:
        s = status(hit["doc"], today)
        hit["status"] = s
        if s == "active" and len(active) < k:
            active.append(hit)
        elif s == "expired" and best_expired is None:
            best_expired = hit
        elif s == "not_yet" and best_upcoming is None:
            best_upcoming = hit

    top_active = active[0]["score"] if active else -1
    expired_better = best_expired if best_expired and best_expired["score"] > top_active else None
    upcoming_better = best_upcoming if best_upcoming and best_upcoming["score"] > top_active else None
    return {"active": active, "expired_better": expired_better, "upcoming_better": upcoming_better}


def _retrieve_dense(query, docs, emb, k, today):
    """The original search: cosine similarity against every article."""
    q = get_model().encode([query], normalize_embeddings=True)[0]
    scores = emb @ q
    ordered = [{"doc": docs[i], "score": float(scores[i])} for i in np.argsort(-scores)]
    res = _split_by_status(ordered, today, k)
    res.update(mode="dense", threshold=rag_config.dense_threshold())
    return res


def _bm25_for(docs):
    from sparse import BM25Index

    key = _digest(docs)
    if key not in _bm25_cache:
        _bm25_cache.clear()
        _bm25_cache[key] = BM25Index([doc_text(d) for d in docs])
    return _bm25_cache[key]


def _store_matches(docs):
    return _store is not None and _store.ids == {d["id"] for d in docs}


def _retrieve_hybrid(query, docs, emb, k, today):
    """Dense (ChromaDB) + BM25 keyword search -> Reciprocal Rank Fusion -> cross-encoder rerank."""
    q = get_model().encode([query], normalize_embeddings=True)[0]
    dense_all = emb @ q  # used to score any candidate, whichever search found it
    id_to_idx = {d["id"]: i for i, d in enumerate(docs)}
    n = min(CANDIDATES, len(docs))

    if _store_matches(docs):
        dense_rank = [id_to_idx[i] for i, _ in _store.query(q, n)]
    else:
        dense_rank = [int(i) for i in np.argsort(-dense_all)[:n]]

    bm25 = _bm25_for(docs).scores(query)
    sparse_rank = [int(i) for i in np.argsort(-bm25)[:n] if bm25[i] > 0]

    fused = {}
    for ranking in (dense_rank, sparse_rank):
        for pos, idx in enumerate(ranking):
            fused[idx] = fused.get(idx, 0.0) + 1.0 / (RRF_K + pos + 1)
    pool = sorted(fused, key=lambda i: -fused[i])[:RERANK_POOL]

    rr = rerank.rerank(query, [doc_text(docs[i]) for i in pool]) if rerank.available() else None
    if rr is not None:
        ordered = sorted(
            ({"doc": docs[i], "score": rr[j], "dense_score": float(dense_all[i]), "rerank_score": rr[j]} for j, i in enumerate(pool)),
            key=lambda h: -h["score"],
        )
        mode, threshold = "reranked", rag_config.relevance_threshold()
    else:
        ordered = [{"doc": docs[i], "score": float(dense_all[i]), "dense_score": float(dense_all[i])} for i in pool]
        mode, threshold = "hybrid", rag_config.dense_threshold()

    res = _split_by_status(ordered, today, k)
    res.update(mode=mode, threshold=threshold)
    return res


def retrieve(query, docs, emb, k=3, today=None):
    today = today or date.today()
    if rag_config.retrieval_mode() == "dense":
        return _retrieve_dense(query, docs, emb, k, today)
    return _retrieve_hybrid(query, docs, emb, k, today)
