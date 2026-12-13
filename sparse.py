"""BM25 keyword search with Arabic-aware normalisation.

Dense embeddings are good at meaning; BM25 is good at exact terms such as article
numbers, law numbers and rare legal words, so the two are fused (see retrieve.py).
"""
from __future__ import annotations

import re
import unicodedata
from typing import List

import numpy as np
from rank_bm25 import BM25Okapi

_DIACRITICS = re.compile(r"[ؐ-ًؚ-ٰٟۖ-ۭـ]")
_DIGITS = str.maketrans("٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹", "01234567890123456789")
_PREFIXES = ("وال", "بال", "كال", "فال", "لل", "ال")


def normalize(text: str) -> str:
    t = unicodedata.normalize("NFKC", text or "").translate(_DIGITS)
    t = _DIACRITICS.sub("", t)
    t = re.sub("[أإآٱ]", "ا", t).replace("ى", "ي").replace("ة", "ه")
    return t.lower()


def tokenize(text: str) -> List[str]:
    tokens = []
    for tok in re.findall(r"\w+", normalize(text)):
        for prefix in _PREFIXES:
            if tok.startswith(prefix) and len(tok) - len(prefix) >= 3:
                tok = tok[len(prefix):]
                break
        tokens.append(tok)
    return tokens


class BM25Index:
    def __init__(self, texts: List[str]):
        self._bm25 = BM25Okapi([tokenize(t) or ["_"] for t in texts])

    def scores(self, query: str) -> np.ndarray:
        tokens = tokenize(query)
        if not tokens:
            return np.zeros(len(self._bm25.doc_len))
        return np.asarray(self._bm25.get_scores(tokens), dtype=np.float64)
