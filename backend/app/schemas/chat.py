from __future__ import annotations

from datetime import datetime
from typing import Any, Dict, List, Literal, Optional

from pydantic import BaseModel, Field, model_validator


class CitationItem(BaseModel):
    ref: str
    article_id: Optional[str] = None
    law_id: Optional[str] = None
    title: Optional[str] = None
    number: Optional[str] = None
    article: Optional[str] = None
    status: Optional[str] = None
    score: Optional[float] = None
    effective_from: Optional[str] = None
    effective_to: Optional[str] = None
    deadline_note: Optional[str] = None
    text_excerpt: Optional[str] = None
    source_url: Optional[str] = None


class AskLegacyRequest(BaseModel):
    question: str = Field(min_length=2, max_length=2000)


class MessageAttachment(BaseModel):
    """Text extracted from a voice note, image or document. The raw file is never stored."""

    kind: Literal["image", "voice", "document"]
    extracted_text: str = Field(min_length=1, max_length=30000)
    filename: Optional[str] = Field(default=None, max_length=255)


class ChatAskRequest(BaseModel):
    question: str = Field(default="", max_length=2000)
    conversation_id: Optional[str] = None
    language: Optional[Literal["ar", "en"]] = None
    as_of_date: Optional[str] = Field(default=None, pattern=r"^\d{4}-\d{2}-\d{2}$")
    input_type: Literal["text", "voice", "image", "document"] = "text"
    attachments: List[MessageAttachment] = Field(default_factory=list, max_length=3)

    @model_validator(mode="after")
    def _require_question_or_image(self):
        has_file = any(a.kind in ("image", "document") for a in self.attachments)
        if len(self.question.strip()) < 2 and not has_file:
            raise ValueError("Provide a question of at least 2 characters or attach an image or document.")
        return self


class TranscriptionResponse(BaseModel):
    text: str


class ImageExtractionResponse(BaseModel):
    text: str


class MessageOut(BaseModel):
    id: str
    conversation_id: str
    role: str
    content: str
    status: Optional[str] = None
    score: Optional[float] = None
    citations: List[Dict[str, Any]] = []
    notes: List[str] = []
    input_type: str = "text"
    attachments: List[Dict[str, Any]] = []
    feedback_rating: Optional[str] = None
    created_at: datetime

    model_config = {"from_attributes": True}


class ChatAskResponse(BaseModel):
    conversation_id: str
    user_message_id: str
    assistant_message_id: str
    status: str
    score: Optional[float] = None
    answer: str
    citations: List[CitationItem] = []
    notes: List[str] = []
    disclaimer: str


class ConversationCreateRequest(BaseModel):
    title: Optional[str] = Field(default=None, max_length=255)
    language: Literal["ar", "en"] = "ar"


class ConversationUpdateRequest(BaseModel):
    title: str = Field(min_length=1, max_length=255)


class ConversationSummary(BaseModel):
    id: str
    title: str
    language: str
    message_count: int = 0
    last_message_preview: Optional[str] = None
    created_at: datetime
    updated_at: datetime


class ConversationDetail(BaseModel):
    id: str
    title: str
    language: str
    created_at: datetime
    updated_at: datetime
    messages: List[MessageOut]


class FeedbackRequest(BaseModel):
    message_id: str
    rating: Literal["helpful", "not_helpful"]
    comment: Optional[str] = Field(default=None, max_length=1000)


class FeedbackResponse(BaseModel):
    id: str
    message_id: str
    rating: str
    comment: Optional[str] = None
    created_at: datetime

    model_config = {"from_attributes": True}
