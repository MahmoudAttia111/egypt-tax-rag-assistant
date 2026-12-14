import hashlib
import json
import threading
from datetime import date
from pathlib import Path

import numpy as np

BASE_DIR = Path(__file__).resolve().parent
ARTICLES_FILE = BASE_DIR / "data" / "articles.json"
EMB_FILE = BASE_DIR / "data" / "embeddings.npy"
HASH_FILE = BASE_DIR / "data" / "embeddings.hash"
MODEL_NAME = "BAAI/bge-m3"

_model = None
_model_lock = threading.Lock()
_index_lock = threading.Lock()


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


def build_index(docs, force=False):
    texts = [doc_text(d) for d in docs]
    digest = hashlib.md5("\n".join(texts).encode("utf-8")).hexdigest()

    with _index_lock:
        if not force and EMB_FILE.exists() and HASH_FILE.exists() and HASH_FILE.read_text() == digest:
            return np.load(EMB_FILE)

        emb = get_model().encode(texts, normalize_embeddings=True, batch_size=8, show_progress_bar=True)
        np.save(EMB_FILE, emb)
        HASH_FILE.write_text(digest)
        return emb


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


def retrieve(query, docs, emb, k=3, today=None):
    q = get_model().encode([query], normalize_embeddings=True)[0]
    scores = emb @ q

    active, best_expired, best_upcoming = [], None, None
    for i in np.argsort(-scores):
        s = status(docs[i], today)
        hit = {"doc": docs[i], "score": float(scores[i]), "status": s}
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
