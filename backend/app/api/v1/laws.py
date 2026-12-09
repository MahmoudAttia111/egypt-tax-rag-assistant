from __future__ import annotations

import math
from datetime import datetime, timezone
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.api.deps import get_optional_user
from app.core.database import get_db
from app.models.models import RecentlyViewedArticle, User
from app.schemas.laws import ArticleOut, LawSummary, PaginatedArticlesResponse
from app.services.rag_service import rag_service

router = APIRouter(prefix="/laws", tags=["Tax Laws & Articles"])


def _normalize_arabic(text: str) -> str:
    return (
        text.replace("أ", "ا")
        .replace("إ", "ا")
        .replace("آ", "ا")
        .replace("ى", "ي")
        .replace("ة", "ه")
        .lower()
    )


@router.get("", response_model=List[LawSummary])
@router.get("/list", response_model=List[LawSummary])
def list_laws():
    return [LawSummary(**item) for item in rag_service.get_laws_summary()]


@router.get("/articles", response_model=PaginatedArticlesResponse)
@router.get("/search", response_model=PaginatedArticlesResponse)
def search_articles(
    q: Optional[str] = Query(default=None, description="Keyword search across title and article text"),
    law_id: Optional[str] = Query(default=None),
    law_number: Optional[str] = Query(default=None),
    article_number: Optional[str] = Query(default=None),
    year: Optional[int] = Query(default=None),
    applies_to: Optional[str] = Query(default=None, description="Law scope/type e.g. all or small"),
    effective_status: Optional[str] = Query(
        default=None, description="active | expired | not_yet | unknown"
    ),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
):
    articles = rag_service.get_articles()

    if law_id:
        articles = [a for a in articles if a.get("law_id") == law_id]
    if law_number:
        articles = [a for a in articles if law_number.strip() in (a.get("number") or "")]
    if article_number:
        norm_art = article_number.strip()
        articles = [
            a
            for a in articles
            if norm_art == a.get("article", "").replace("مادة", "").strip()
            or norm_art in a.get("article", "")
        ]
    if year is not None:
        year_str = str(year)
        articles = [a for a in articles if (a.get("number") or "").endswith(year_str)]
    if applies_to:
        articles = [a for a in articles if applies_to in (a.get("applies_to") or [])]
    if effective_status:
        articles = [a for a in articles if a.get("status") == effective_status]
    if q and q.strip():
        needle = _normalize_arabic(q.strip())
        articles = [
            a
            for a in articles
            if needle in _normalize_arabic(a.get("title", ""))
            or needle in _normalize_arabic(a.get("text", ""))
            or needle in _normalize_arabic(a.get("article", ""))
            or needle in _normalize_arabic(a.get("number", ""))
        ]

    total = len(articles)
    total_pages = max(1, math.ceil(total / page_size)) if total else 1
    start = (page - 1) * page_size
    end = start + page_size
    items = [ArticleOut(**a) for a in articles[start:end]]
    return PaginatedArticlesResponse(
        items=items,
        total=total,
        page=page,
        page_size=page_size,
        total_pages=total_pages,
    )


@router.get("/articles/{article_id}", response_model=ArticleOut)
def get_article_detail(
    article_id: str,
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(get_optional_user),
):
    article = rag_service.get_article_by_id(article_id)
    if not article:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Article not found.")

    if current_user:
        existing = (
            db.query(RecentlyViewedArticle)
            .filter(
                RecentlyViewedArticle.user_id == current_user.id,
                RecentlyViewedArticle.article_id == article_id,
            )
            .first()
        )
        now = datetime.now(timezone.utc)
        if existing:
            existing.viewed_at = now
        else:
            db.add(RecentlyViewedArticle(user_id=current_user.id, article_id=article_id, viewed_at=now))
        db.commit()

    return ArticleOut(**article)
