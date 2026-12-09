from __future__ import annotations

from typing import List, Literal, Optional

from pydantic import BaseModel, Field

from app.schemas.chat import ConversationSummary
from app.schemas.laws import ArticleOut, LawSummary


class UserUpdateRequest(BaseModel):
    full_name: Optional[str] = Field(default=None, min_length=2, max_length=150)
    profession: Optional[str] = Field(default=None, max_length=100)


class UserPreferencesRequest(BaseModel):
    language: Optional[Literal["ar", "en"]] = None
    theme: Optional[Literal["light", "dark", "system"]] = None
    notifications_enabled: Optional[bool] = None
    email_updates_enabled: Optional[bool] = None


class ChangePasswordRequest(BaseModel):
    current_password: str = Field(min_length=1, max_length=128)
    new_password: str = Field(min_length=8, max_length=128)


class DashboardSummaryResponse(BaseModel):
    total_questions_asked: int
    total_conversations: int
    total_bookmarks: int
    total_saved_answers: int
    recent_conversations: List[ConversationSummary]
    recently_viewed_articles: List[ArticleOut]
    available_laws: List[LawSummary]
    upcoming_or_expiring_notices: List[ArticleOut]
