"""Cross-encoder reranker (BAAI/bge-reranker-v2-m3, multilingual including Arabic).

A cross-encoder reads the question and the article together and returns a calibrated
0-1 relevance probability. Unlike the cosine similarity of the dense search, that number
separates "answers this question" from "merely about tax", so it is also used to refuse
questions the laws do not cover.
"""
from __future__ import annotations

import logging
import threading
from typing import List, Optional

import rag_config

logger = logging.getLogger("taxora.rerank")
_lock = threading.Lock()
_model = None
_failed = False


def available() -> bool:
    return rag_config.reranker_enabled() and not _failed


def _load():
    global _model, _failed
    if _model is None and not _failed:
        with _lock:
            if _model is None and not _failed:
                try:
                    from sentence_transformers import CrossEncoder

                    _model = CrossEncoder(rag_config.reranker_model(), max_length=512)
                except Exception as exc:  # no network, no memory, wrong name...
                    _failed = True
                    logger.warning("Reranker unavailable (%s); falling back to dense scores.", type(exc).__name__)
    return _model


def rerank(query: str, passages: List[str]) -> Optional[List[float]]:
    """Return one 0-1 probability per passage, or None when the reranker is unavailable."""
    if not rag_config.reranker_enabled():
        return None
    model = _load()
    if model is None:
        return None
    scores = model.predict([(query, p) for p in passages], show_progress_bar=False)
    return [float(s) for s in scores]
