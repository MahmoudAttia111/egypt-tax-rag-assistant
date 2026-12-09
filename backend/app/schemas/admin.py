from __future__ import annotations

from datetime import datetime
from typing import List, Literal, Optional

from pydantic import BaseModel, Field


class AdminUserOut(BaseModel):
    id: str
    email: str
    full_name: str
    role: str
    profession: Optional[str] = None
    is_active: bool
    language: str
    created_at: datetime
    questions_count: int = 0


class AdminUserUpdateRequest(BaseModel):
    role: Optional[Literal["user", "admin"]] = None
    is_active: Optional[bool] = None


class AIRequestLogOut(BaseModel):
    id: str
    user_id: Optional[str] = None
    endpoint: str
    status: str
    score: Optional[float] = None
    latency_ms: int
    language: Optional[str] = None
    error_message: Optional[str] = None
    created_at: datetime

    model_config = {"from_attributes": True}


class IngestionJobOut(BaseModel):
    id: str
    law_id: str
    law_number: str
    law_title: str
    filename: str
    status: str
    articles_count: int
    warnings: List[str] = []
    error_message: Optional[str] = None
    created_at: datetime
    completed_at: Optional[datetime] = None

    model_config = {"from_attributes": True}


class AdminStatsResponse(BaseModel):
    total_users: int
    active_users: int
    total_conversations: int
    total_ai_requests: int
    active_answers_count: int
    expired_only_count: int
    low_confidence_count: int
    no_match_count: int
    error_count: int
    avg_latency_ms: float
    total_articles_indexed: int
    total_laws_count: int
    helpful_feedback_count: int
    not_helpful_feedback_count: int
    requests_by_status: dict
    ingestion_jobs_summary: dict
