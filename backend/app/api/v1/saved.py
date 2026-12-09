from __future__ import annotations

from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import desc
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.database import get_db
from app.models.models import Bookmark, SavedAnswer, User
from app.schemas.saved import (
    BookmarkCreateRequest,
    BookmarkOut,
    BookmarkUpdateRequest,
    SavedAnswerCreateRequest,
    SavedAnswerOut,
    SavedAnswerUpdateRequest,
)
from app.services.rag_service import rag_service

router = APIRouter(tags=["Bookmarks & Saved Items"])


def _hydrate_bookmark(b: Bookmark, article_map: dict) -> BookmarkOut:
    art = article_map.get(b.article_id) or {}
    return BookmarkOut(
        id=b.id,
        article_id=b.article_id,
        law_id=b.law_id,
        law_number=b.law_number,
        article_label=b.article_label,
        folder=b.folder,
        note=b.note,
        article_text=art.get("text"),
        article_title=art.get("title"),
        article_status=art.get("status"),
        effective_from=art.get("effective_from"),
        effective_to=art.get("effective_to"),
        created_at=b.created_at,
    )


@router.get("/bookmarks", response_model=List[BookmarkOut])
def list_bookmarks(
    q: Optional[str] = Query(default=None),
    folder: Optional[str] = Query(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    query = db.query(Bookmark).filter(Bookmark.user_id == current_user.id)
    if folder:
        query = query.filter(Bookmark.folder == folder)
    rows = query.order_by(desc(Bookmark.created_at)).all()
    article_map = {a["id"]: a for a in rag_service.get_articles()}
    out = [_hydrate_bookmark(b, article_map) for b in rows]
    if q and q.strip():
        needle = q.strip().lower()
        out = [
            item
            for item in out
            if needle in (item.article_text or "").lower()
            or needle in (item.article_title or "").lower()
            or needle in item.article_label.lower()
            or needle in item.law_number.lower()
            or needle in (item.note or "").lower()
        ]
    return out


@router.post("/bookmarks", response_model=BookmarkOut, status_code=status.HTTP_201_CREATED)
def create_bookmark(
    payload: BookmarkCreateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    article = rag_service.get_article_by_id(payload.article_id)
    if not article:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Article not found.")

    existing = (
        db.query(Bookmark)
        .filter(Bookmark.user_id == current_user.id, Bookmark.article_id == payload.article_id)
        .first()
    )
    if existing:
        existing.folder = payload.folder.strip()
        if payload.note is not None:
            existing.note = payload.note
        db.commit()
        db.refresh(existing)
        return _hydrate_bookmark(existing, {article["id"]: article})

    bm = Bookmark(
        user_id=current_user.id,
        article_id=article["id"],
        law_id=article["law_id"],
        law_number=article["number"],
        article_label=article["article"],
        folder=payload.folder.strip(),
        note=payload.note,
    )
    db.add(bm)
    db.commit()
    db.refresh(bm)
    return _hydrate_bookmark(bm, {article["id"]: article})


@router.patch("/bookmarks/{bookmark_id}", response_model=BookmarkOut)
def update_bookmark(
    bookmark_id: str,
    payload: BookmarkUpdateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    bm = db.query(Bookmark).filter(Bookmark.id == bookmark_id, Bookmark.user_id == current_user.id).first()
    if not bm:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Bookmark not found.")
    if payload.folder is not None:
        bm.folder = payload.folder.strip()
    if payload.note is not None:
        bm.note = payload.note
    db.commit()
    db.refresh(bm)
    article_map = {a["id"]: a for a in rag_service.get_articles()}
    return _hydrate_bookmark(bm, article_map)


@router.delete("/bookmarks/{bookmark_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_bookmark(
    bookmark_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    bm = db.query(Bookmark).filter(Bookmark.id == bookmark_id, Bookmark.user_id == current_user.id).first()
    if not bm:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Bookmark not found.")
    db.delete(bm)
    db.commit()
    return None


@router.get("/saved-answers", response_model=List[SavedAnswerOut])
def list_saved_answers(
    q: Optional[str] = Query(default=None),
    folder: Optional[str] = Query(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    query = db.query(SavedAnswer).filter(SavedAnswer.user_id == current_user.id)
    if folder:
        query = query.filter(SavedAnswer.folder == folder)
    rows = query.order_by(desc(SavedAnswer.created_at)).all()
    if q and q.strip():
        needle = q.strip().lower()
        rows = [
            r
            for r in rows
            if needle in (r.title or "").lower()
            or needle in r.question.lower()
            or needle in r.answer.lower()
        ]
    return [SavedAnswerOut.model_validate(r) for r in rows]


@router.post("/saved-answers", response_model=SavedAnswerOut, status_code=status.HTTP_201_CREATED)
def create_saved_answer(
    payload: SavedAnswerCreateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    item = SavedAnswer(
        user_id=current_user.id,
        message_id=payload.message_id,
        title=(payload.title or payload.question[:80]).strip(),
        question=payload.question.strip(),
        answer=payload.answer.strip(),
        status=payload.status,
        citations=payload.citations,
        notes=payload.notes,
        folder=payload.folder.strip(),
    )
    db.add(item)
    db.commit()
    db.refresh(item)
    return SavedAnswerOut.model_validate(item)


@router.patch("/saved-answers/{saved_id}", response_model=SavedAnswerOut)
def update_saved_answer(
    saved_id: str,
    payload: SavedAnswerUpdateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    item = (
        db.query(SavedAnswer)
        .filter(SavedAnswer.id == saved_id, SavedAnswer.user_id == current_user.id)
        .first()
    )
    if not item:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Saved answer not found.")
    if payload.title is not None:
        item.title = payload.title.strip()
    if payload.folder is not None:
        item.folder = payload.folder.strip()
    db.commit()
    db.refresh(item)
    return SavedAnswerOut.model_validate(item)


@router.delete("/saved-answers/{saved_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_saved_answer(
    saved_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    item = (
        db.query(SavedAnswer)
        .filter(SavedAnswer.id == saved_id, SavedAnswer.user_id == current_user.id)
        .first()
    )
    if not item:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Saved answer not found.")
    db.delete(item)
    db.commit()
    return None
