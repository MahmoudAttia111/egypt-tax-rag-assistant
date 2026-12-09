from __future__ import annotations

from typing import List, Optional

from pydantic import BaseModel


class LawSummary(BaseModel):
    law_id: str
    number: str
    title: str
    year: Optional[int] = None
    applies_to: List[str] = []
    effective_from: Optional[str] = None
    effective_to: Optional[str] = None
    effective_note: Optional[str] = None
    source_url: Optional[str] = None
    articles_count: int
    active_count: int
    expired_count: int
    upcoming_count: int


class ArticleOut(BaseModel):
    id: str
    law_id: str
    title: str
    number: str
    article: str
    text: str
    effective_from: Optional[str] = None
    effective_to: Optional[str] = None
    effective_note: Optional[str] = None
    deadline_note: Optional[str] = None
    applies_to: List[str] = []
    source_url: Optional[str] = None
    status: str


class PaginatedArticlesResponse(BaseModel):
    items: List[ArticleOut]
    total: int
    page: int
    page_size: int
    total_pages: int
