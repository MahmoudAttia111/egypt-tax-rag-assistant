from __future__ import annotations

import time
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.orm import Session

from app.api.deps import get_optional_user
from app.core.config import settings
from app.core.database import get_db
from app.core.rate_limit import limiter
from app.models.models import AIRequestLog, User
from app.schemas.chat import AskLegacyRequest
from app.services.rag_service import LLMNotConfiguredError, rag_service

router = APIRouter(tags=["Legacy Compatible"])


@router.get("/")
def root():
    return {
        "status": "ok",
        "service": settings.APP_NAME,
        "version": settings.APP_VERSION,
        "articles_loaded": rag_service.docs_count,
    }


@router.get("/health")
def health():
    return {
        "status": "ok",
        "articles_loaded": rag_service.docs_count,
        "llm_configured": rag_service.is_llm_configured,
    }


@router.get("/articles")
def get_articles():
    articles = rag_service.get_articles()
    out = [
        {
            "id": d["id"],
            "law_id": d["law_id"],
            "number": d["number"],
            "article": d["article"],
            "title": d.get("title"),
            "text": d.get("text"),
            "effective_from": d["effective_from"],
            "effective_to": d["effective_to"],
            "effective_note": d.get("effective_note"),
            "deadline_note": d.get("deadline_note"),
            "applies_to": d.get("applies_to", []),
            "source_url": d.get("source_url"),
            "status": d["status"],
        }
        for d in articles
    ]
    return {"articles": out}


@router.post("/ask")
@limiter.limit(settings.RATE_LIMIT_ASK)
def ask(
    request: Request,
    req: AskLegacyRequest,
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(get_optional_user),
):
    started = time.perf_counter()
    try:
        result = rag_service.ask(req.question)
        latency_ms = int((time.perf_counter() - started) * 1000)
        db.add(
            AIRequestLog(
                user_id=current_user.id if current_user else None,
                endpoint="/ask",
                status=result.get("status", "unknown"),
                score=result.get("score"),
                latency_ms=latency_ms,
            )
        )
        db.commit()
        return result
    except LLMNotConfiguredError as exc:
        latency_ms = int((time.perf_counter() - started) * 1000)
        db.add(
            AIRequestLog(
                user_id=current_user.id if current_user else None,
                endpoint="/ask",
                status="error",
                latency_ms=latency_ms,
                error_message="LLM_API_KEY not configured",
            )
        )
        db.commit()
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc))
    except Exception as exc:
        latency_ms = int((time.perf_counter() - started) * 1000)
        db.add(
            AIRequestLog(
                user_id=current_user.id if current_user else None,
                endpoint="/ask",
                status="error",
                latency_ms=latency_ms,
                error_message=type(exc).__name__,
            )
        )
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Failed to process tax question via AI service.",
        )
