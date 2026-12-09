from __future__ import annotations

from datetime import datetime
from typing import Any, Dict, List, Optional

from pydantic import BaseModel, Field


class BookmarkCreateRequest(BaseModel):
    article_id: str = Field(min_length=1, max_length=100)
    folder: str = Field(default="General", min_length=1, max_length=100)
    note: Optional[str] = Field(default=None, max_length=2000)


class BookmarkUpdateRequest(BaseModel):
    folder: Optional[str] = Field(default=None, min_length=1, max_length=100)
    note: Optional[str] = Field(default=None, max_length=2000)


class BookmarkOut(BaseModel):
    id: str
    article_id: str
    law_id: str
    law_number: str
    article_label: str
    folder: str
    note: Optional[str] = None
    article_text: Optional[str] = None
    article_title: Optional[str] = None
    article_status: Optional[str] = None
    effective_from: Optional[str] = None
    effective_to: Optional[str] = None
    created_at: datetime


class SavedAnswerCreateRequest(BaseModel):
    message_id: Optional[str] = None
    title: Optional[str] = Field(default=None, max_length=255)
    question: str = Field(min_length=1, max_length=2000)
    answer: str = Field(min_length=1, max_length=15000)
    status: Optional[str] = None
    citations: List[Dict[str, Any]] = []
    notes: List[str] = []
    folder: str = Field(default="General", min_length=1, max_length=100)


class SavedAnswerUpdateRequest(BaseModel):
    title: Optional[str] = Field(default=None, max_length=255)
    folder: Optional[str] = Field(default=None, min_length=1, max_length=100)


class SavedAnswerOut(BaseModel):
    id: str
    message_id: Optional[str] = None
    title: Optional[str] = None
    question: str
    answer: str
    status: Optional[str] = None
    citations: List[Dict[str, Any]] = []
    notes: List[str] = []
    folder: str
    created_at: datetime

    model_config = {"from_attributes": True}
