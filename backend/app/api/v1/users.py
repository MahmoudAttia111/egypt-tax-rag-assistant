from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import desc
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.database import get_db
from app.core.security import hash_password, verify_password
from app.models.models import (
    Bookmark,
    Conversation,
    Message,
    RecentlyViewedArticle,
    SavedAnswer,
    User,
)
from app.schemas.auth import UserPublic
from app.schemas.chat import ConversationSummary
from app.schemas.laws import ArticleOut, LawSummary
from app.schemas.users import (
    ChangePasswordRequest,
    DashboardSummaryResponse,
    UserPreferencesRequest,
    UserUpdateRequest,
)
from app.services.rag_service import rag_service

router = APIRouter(prefix="/users", tags=["User Profile & Dashboard"])


@router.get("/profile", response_model=UserPublic)
def get_profile(current_user: User = Depends(get_current_user)):
    return UserPublic.model_validate(current_user)


@router.patch("/profile", response_model=UserPublic)
def update_profile(
    payload: UserUpdateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if payload.full_name is not None:
        current_user.full_name = payload.full_name.strip()
    if payload.profession is not None:
        current_user.profession = payload.profession.strip() or None
    db.commit()
    db.refresh(current_user)
    return UserPublic.model_validate(current_user)


@router.patch("/preferences", response_model=UserPublic)
def update_preferences(
    payload: UserPreferencesRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if payload.language is not None:
        current_user.language = payload.language
    if payload.theme is not None:
        current_user.theme = payload.theme
    if payload.notifications_enabled is not None:
        current_user.notifications_enabled = payload.notifications_enabled
    if payload.email_updates_enabled is not None:
        current_user.email_updates_enabled = payload.email_updates_enabled
    db.commit()
    db.refresh(current_user)
    return UserPublic.model_validate(current_user)


@router.post("/change-password")
def change_password(
    payload: ChangePasswordRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if not verify_password(payload.current_password, current_user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Current password is incorrect.",
        )
    current_user.hashed_password = hash_password(payload.new_password)
    db.commit()
    return {"message": "Password updated successfully."}


@router.delete("/account", status_code=status.HTTP_204_NO_CONTENT)
def delete_account(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    db.delete(current_user)
    db.commit()
    return None


@router.get("/dashboard", response_model=DashboardSummaryResponse)
def get_dashboard_summary(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    total_questions = (
        db.query(Message)
        .join(Conversation, Message.conversation_id == Conversation.id)
        .filter(Conversation.user_id == current_user.id, Message.role == "user")
        .count()
    )
    total_convs = db.query(Conversation).filter(Conversation.user_id == current_user.id).count()
    total_bookmarks = db.query(Bookmark).filter(Bookmark.user_id == current_user.id).count()
    total_saved_answers = db.query(SavedAnswer).filter(SavedAnswer.user_id == current_user.id).count()

    recent_convs_rows = (
        db.query(Conversation)
        .filter(Conversation.user_id == current_user.id)
        .order_by(desc(Conversation.updated_at))
        .limit(5)
        .all()
    )
    recent_convs = [
        ConversationSummary(
            id=c.id,
            title=c.title,
            language=c.language,
            message_count=len(c.messages),
            last_message_preview=c.messages[-1].content[:120] if c.messages else None,
            created_at=c.created_at,
            updated_at=c.updated_at,
        )
        for c in recent_convs_rows
    ]

    all_articles = rag_service.get_articles()
    article_map = {a["id"]: a for a in all_articles}

    recent_views_rows = (
        db.query(RecentlyViewedArticle)
        .filter(RecentlyViewedArticle.user_id == current_user.id)
        .order_by(desc(RecentlyViewedArticle.viewed_at))
        .limit(6)
        .all()
    )
    recently_viewed = [
        ArticleOut(**article_map[r.article_id])
        for r in recent_views_rows
        if r.article_id in article_map
    ]

    # Real legal notices: articles that have deadline_note, expired, or upcoming status
    notices = [
        ArticleOut(**a)
        for a in all_articles
        if a.get("deadline_note") or a.get("status") in ("expired", "not_yet")
    ][:8]

    available_laws = [LawSummary(**item) for item in rag_service.get_laws_summary()]

    return DashboardSummaryResponse(
        total_questions_asked=total_questions,
        total_conversations=total_convs,
        total_bookmarks=total_bookmarks,
        total_saved_answers=total_saved_answers,
        recent_conversations=recent_convs,
        recently_viewed_articles=recently_viewed,
        available_laws=available_laws,
        upcoming_or_expiring_notices=notices,
    )
