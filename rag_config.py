"""Runtime switches for the RAG pipeline.

Everything is read from environment variables (or the root .env) at call time,
so tests and deployments can change behaviour without code changes.
"""
from __future__ import annotations

import os
from pathlib import Path

from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent
load_dotenv(BASE_DIR / ".env")


def _flag(name: str, default: bool) -> bool:
    value = os.environ.get(name)
    return default if value is None else value.strip().lower() in ("1", "true", "yes", "on")


def _float(name: str, default: float) -> float:
    try:
        return float(os.environ[name])
    except (KeyError, ValueError):
        return default


def retrieval_mode() -> str:
    """'hybrid' = ChromaDB + BM25 + RRF (+ reranker). 'dense' = the original dense-only search."""
    return "dense" if os.environ.get("RETRIEVAL_MODE", "hybrid").strip().lower() == "dense" else "hybrid"


def reranker_enabled() -> bool:
    return _flag("RERANKER_ENABLED", True)


def reranker_model() -> str:
    return os.environ.get("RERANKER_MODEL", "BAAI/bge-reranker-v2-m3")


def guard_enabled() -> bool:
    return _flag("GUARD_ENABLED", True)


def chroma_path() -> Path:
    return Path(os.environ.get("CHROMA_PATH", str(BASE_DIR / "data" / "chroma")))


def dense_threshold() -> float:
    """Minimum cosine similarity for the dense-only score (the original 0.35 cutoff)."""
    return _float("DENSE_SCORE_THRESHOLD", 0.35)


def relevance_threshold() -> float:
    """Minimum reranker probability (0-1) for an answer to be attempted. Calibrate with
    `python eval/eval_retrieval.py --method hybrid --calibrate`."""
    return _float("RELEVANCE_THRESHOLD", 0.20)


def confidence_threshold() -> float:
    return _float("CONFIDENCE_THRESHOLD", 0.5)


def relevance_full() -> float:
    """Relevance at (or above) which the retrieval part of the confidence score is 100%."""
    return _float("RELEVANCE_FULL", 0.6)
