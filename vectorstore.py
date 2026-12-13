"""ChromaDB vector store for the law articles.

The embeddings still come from data/embeddings.npy (so no model is needed to build the
store). ChromaDB adds a persistent on-disk index, incremental upserts, and metadata,
so the knowledge base can grow far beyond what fits in one NumPy file.
"""
from __future__ import annotations

import logging
from pathlib import Path
from typing import Any, Dict, List, Tuple

import numpy as np

logger = logging.getLogger("taxora.vectorstore")
COLLECTION = "egypt_tax_articles"
BATCH = 500


class ChromaStore:
    def __init__(self, path: Path):
        import chromadb
        from chromadb.config import Settings

        self.path = Path(path)
        self.path.mkdir(parents=True, exist_ok=True)
        self._client = chromadb.PersistentClient(path=str(self.path), settings=Settings(anonymized_telemetry=False))
        self._col = self._client.get_or_create_collection(name=COLLECTION, metadata={"hnsw:space": "cosine"})
        self._digest_file = self.path / "digest.txt"
        self.ids: set = set()

    def sync(self, docs: List[Dict[str, Any]], emb: np.ndarray, digest: str) -> None:
        """Make the collection match `docs`. A no-op when nothing changed."""
        ids = [d["id"] for d in docs]
        existing = set(self._col.get(include=[])["ids"])
        unchanged = (
            self._digest_file.exists()
            and self._digest_file.read_text() == digest
            and existing == set(ids)
        )
        if not unchanged:
            stale = list(existing - set(ids))
            if stale:
                self._col.delete(ids=stale)
            for start in range(0, len(docs), BATCH):
                chunk = docs[start : start + BATCH]
                self._col.upsert(
                    ids=[d["id"] for d in chunk],
                    embeddings=[e.tolist() for e in emb[start : start + BATCH]],
                    documents=[d.get("text", "") for d in chunk],
                    metadatas=[
                        {
                            "law_id": d.get("law_id") or "",
                            "number": d.get("number") or "",
                            "article": d.get("article") or "",
                            "effective_from": d.get("effective_from") or "",
                            "effective_to": d.get("effective_to") or "",
                        }
                        for d in chunk
                    ],
                )
            self._digest_file.write_text(digest)
            logger.info("ChromaDB synced: %d articles (%d removed)", len(ids), len(stale))
        self.ids = set(ids)

    def query(self, q_vec: np.ndarray, n: int) -> List[Tuple[str, float]]:
        n = max(1, min(n, self._col.count()))
        res = self._col.query(query_embeddings=[q_vec.tolist()], n_results=n, include=["distances"])
        # collection uses cosine distance, so similarity = 1 - distance
        return [(i, 1.0 - float(d)) for i, d in zip(res["ids"][0], res["distances"][0])]
