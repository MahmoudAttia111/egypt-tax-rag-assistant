from __future__ import annotations

import sys
import threading
from datetime import date
from pathlib import Path
from typing import Any, Callable, Dict, List, Optional

REPO_ROOT = Path(__file__).resolve().parents[3]
if str(REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(REPO_ROOT))

import answer as rag_answer  # noqa: E402
import llm as rag_llm  # noqa: E402
import retrieve as rag_retrieve  # noqa: E402


class LLMNotConfiguredError(RuntimeError):
    """Raised when LLM_API_KEY is not configured for answer generation."""


class RAGService:
    """Thread-safe service wrapping the repository's existing RAG engine."""

    def __init__(self) -> None:
        self._lock = threading.RLock()
        self._docs: Optional[List[Dict[str, Any]]] = None
        self._emb = None
        self._llm_fn: Optional[Callable[..., str]] = None
        self._initialized = False

    def initialize(self, force_reindex: bool = False) -> None:
        with self._lock:
            self._docs = rag_retrieve.load_articles()
            self._emb = rag_retrieve.build_index(self._docs, force=force_reindex)
            if self._llm_fn is None:
                self._llm_fn = rag_llm.make_llm(required=False)
            self._initialized = True

    def ensure_initialized(self) -> None:
        if not self._initialized:
            self.initialize()

    def reload_knowledge_base(self, force_reindex: bool = True) -> int:
        self.initialize(force_reindex=force_reindex)
        return len(self._docs or [])

    def set_llm_fn(self, fn: Optional[Callable[..., str]]) -> None:
        with self._lock:
            self._llm_fn = fn

    @property
    def is_llm_configured(self) -> bool:
        if self._llm_fn is not None:
            return True
        self._llm_fn = rag_llm.make_llm(required=False)
        return self._llm_fn is not None

    @property
    def docs_count(self) -> int:
        self.ensure_initialized()
        return len(self._docs or [])

    def get_articles(self, today: Optional[date] = None) -> List[Dict[str, Any]]:
        self.ensure_initialized()
        ref_date = today or date.today()
        with self._lock:
            docs_copy = list(self._docs or [])
        return [
            {
                **d,
                "status": rag_retrieve.status(d, ref_date),
            }
            for d in docs_copy
        ]

    def get_article_by_id(self, article_id: str, today: Optional[date] = None) -> Optional[Dict[str, Any]]:
        for art in self.get_articles(today=today):
            if art.get("id") == article_id:
                return art
        return None

    def get_laws_summary(self, today: Optional[date] = None) -> List[Dict[str, Any]]:
        articles = self.get_articles(today=today)
        grouped: Dict[str, Dict[str, Any]] = {}
        for art in articles:
            law_id = art["law_id"]
            if law_id not in grouped:
                number = art.get("number", "")
                year = None
                if "/" in number:
                    try:
                        year = int(number.split("/")[-1])
                    except ValueError:
                        year = None
                grouped[law_id] = {
                    "law_id": law_id,
                    "number": number,
                    "title": art.get("title", ""),
                    "year": year,
                    "applies_to": art.get("applies_to") or [],
                    "effective_from": art.get("effective_from"),
                    "effective_to": art.get("effective_to"),
                    "effective_note": art.get("effective_note"),
                    "source_url": art.get("source_url"),
                    "articles_count": 0,
                    "active_count": 0,
                    "expired_count": 0,
                    "upcoming_count": 0,
                }
            entry = grouped[law_id]
            entry["articles_count"] += 1
            st = art["status"]
            if st == "active":
                entry["active_count"] += 1
            elif st == "expired":
                entry["expired_count"] += 1
            elif st == "not_yet":
                entry["upcoming_count"] += 1
        return list(grouped.values())

    def ask(
        self,
        question: str,
        today: Optional[date] = None,
        language: Optional[str] = None,
        conversation_history: Optional[List[Dict[str, str]]] = None,
    ) -> Dict[str, Any]:
        self.ensure_initialized()
        with self._lock:
            docs = list(self._docs or [])
            emb = self._emb
            llm_fn = self._llm_fn

        if llm_fn is None:
            llm_fn = rag_llm.make_llm(required=False)
            if llm_fn is not None:
                with self._lock:
                    self._llm_fn = llm_fn

        def guarded_llm(system_prompt: str, user_prompt: str, **kwargs):
            if llm_fn is None:
                raise LLMNotConfiguredError(
                    "LLM_API_KEY is not configured. Please set LLM_API_KEY in the backend environment."
                )
            return llm_fn(system_prompt, user_prompt, **kwargs)

        return rag_answer.ask(
            question,
            docs,
            emb,
            guarded_llm,
            today=today,
            language=language,
            conversation_history=conversation_history,
        )


rag_service = RAGService()
