from __future__ import annotations

import time
from datetime import date, datetime, timezone
from typing import List, Optional

from fastapi.concurrency import run_in_threadpool
from fastapi import APIRouter, Depends, File, Form, HTTPException, Request, UploadFile, status
from sqlalchemy import desc
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.config import settings
from app.core.database import get_db
from app.core.rate_limit import limiter
from app.models.models import AIRequestLog, Conversation, Feedback, Message, User
from app.schemas.chat import (
    ChatAskRequest,
    ChatAskResponse,
    CitationItem,
    ConversationCreateRequest,
    ConversationDetail,
    ConversationSummary,
    ConversationUpdateRequest,
    FeedbackRequest,
    FeedbackResponse,
    ImageExtractionResponse,
    MessageOut,
    TranscriptionResponse,
)
from app.services.document_service import ALLOWED_EXTENSIONS, extract_document_text, select_relevant
from app.services.media_service import (
    MediaNotConfiguredError,
    MediaProcessingError,
    is_allowed_audio,
    is_allowed_image,
    media_service,
)
from app.services.rag_service import LLMNotConfiguredError, rag_service
import retrieve as rag_retrieve

router = APIRouter(prefix="/chat", tags=["AI Tax Assistant"])

DISCLAIMER_AR = "تنبيه: هذه الإجابة معلوماتية وتستند إلى نصوص القوانين الضريبية المفهرسة، ولا تغني عن استشارة محاسب قانوني أو مستشار ضريبي معتمد."
DISCLAIMER_EN = "Disclaimer: This AI response is for informational purposes only based on indexed Egyptian tax laws and does not replace professional tax or legal advice."


def _get_user_conversation(db: Session, conversation_id: str, user_id: str) -> Conversation:
    conv = (
        db.query(Conversation)
        .filter(Conversation.id == conversation_id, Conversation.user_id == user_id)
        .first()
    )
    if not conv:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Conversation not found.")
    return conv


IMAGE_ONLY_QUESTION_AR = "ما الحكم الضريبي لما ورد في الصورة المرفقة؟"
IMAGE_ONLY_QUESTION_EN = "What do the Egyptian tax laws say about the content of the attached image?"
MAX_IMAGE_CONTEXT_CHARS = 3000
DOCUMENT_ONLY_QUESTION_AR = "ما الحكم الضريبي لما ورد في المستند المرفق؟"
DOCUMENT_ONLY_QUESTION_EN = "What do the Egyptian tax laws say about the content of the attached document?"


def _compose_rag_query(question: str, image_texts: List[str], lang: str) -> str:
    """Append text read from attached images so retrieval and the LLM both see it."""
    if not image_texts:
        return question
    header = "نص مستخرج من صورة مرفقة" if lang == "ar" else "Text read from the attached image"
    joined = "\n\n".join(t.strip() for t in image_texts if t.strip())[:MAX_IMAGE_CONTEXT_CHARS]
    return f"{question}\n\n[{header}]:\n{joined}"


async def _read_upload(upload: UploadFile, max_mb: int) -> bytes:
    limit = max_mb * 1024 * 1024
    data = await upload.read(limit + 1)
    if len(data) > limit:
        raise HTTPException(
            status_code=status.HTTP_413_CONTENT_TOO_LARGE,
            detail=f"File is too large. Maximum size is {max_mb} MB.",
        )
    if not data:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Uploaded file is empty.")
    return data


def _build_title_from_question(question: str) -> str:
    clean = " ".join(question.strip().split())
    return clean[:77] + "..." if len(clean) > 80 else clean


@router.post("/ask", response_model=ChatAskResponse)
@limiter.limit(settings.RATE_LIMIT_ASK)
def ask_assistant(
    request: Request,
    payload: ChatAskRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    lang_for_defaults = payload.language or current_user.language or "ar"
    image_texts = [a.extracted_text for a in payload.attachments if a.kind == "image"]
    question = payload.question.strip()
    documents = [a for a in payload.attachments if a.kind == "document"]
    document_texts = [
        select_relevant(a.extracted_text, question, MAX_IMAGE_CONTEXT_CHARS, rag_retrieve.get_model())
        for a in documents
    ]
    if not question and documents:
        question = DOCUMENT_ONLY_QUESTION_AR if lang_for_defaults == "ar" else DOCUMENT_ONLY_QUESTION_EN
    if not question:
        question = IMAGE_ONLY_QUESTION_AR if lang_for_defaults == "ar" else IMAGE_ONLY_QUESTION_EN
    rag_query = _compose_rag_query(question, image_texts, lang_for_defaults)
    if document_texts:
        header = "نص من مستند مرفق" if lang_for_defaults == "ar" else "Text from the attached document"
        rag_query = f"{rag_query}\n\n[{header}]:\n" + "\n\n".join(document_texts)[:MAX_IMAGE_CONTEXT_CHARS]

    if payload.conversation_id:
        conv = _get_user_conversation(db, payload.conversation_id, current_user.id)
    else:
        conv = Conversation(
            user_id=current_user.id,
            title=_build_title_from_question(question),
            language=payload.language or current_user.language or "ar",
        )
        db.add(conv)
        db.commit()
        db.refresh(conv)

    # Load recent messages for conversation context
    prior_msgs = (
        db.query(Message)
        .filter(Message.conversation_id == conv.id)
        .order_by(Message.created_at.asc())
        .all()
    )
    history = [{"role": m.role, "content": m.content} for m in prior_msgs[-6:]]

    user_msg = Message(
        conversation_id=conv.id,
        role="user",
        content=question,
        citations=[],
        notes=[],
        input_type=payload.input_type,
        attachments=[a.model_dump() for a in payload.attachments],
    )
    db.add(user_msg)
    db.commit()
    db.refresh(user_msg)

    ref_date: Optional[date] = None
    if payload.as_of_date:
        ref_date = date.fromisoformat(payload.as_of_date)

    typed_question = payload.question.strip()
    ar_chars = sum("\u0600" <= c <= "\u06FF" for c in typed_question)
    en_chars = sum(c.isascii() and c.isalpha() for c in typed_question)
    if ar_chars > en_chars:
        lang_hint = "ar"
    elif en_chars > ar_chars:
        lang_hint = "en"
    else:
        lang_hint = payload.language
    started = time.perf_counter()
    try:
        rag_result = rag_service.ask(
            rag_query,
            today=ref_date,
            language=lang_hint,
            conversation_history=history,
        )
    except LLMNotConfiguredError as exc:
        latency_ms = int((time.perf_counter() - started) * 1000)
        db.add(
            AIRequestLog(
                user_id=current_user.id,
                endpoint="/api/v1/chat/ask",
                status="error",
                latency_ms=latency_ms,
                language=lang_hint,
                error_message="LLM_API_KEY not configured",
            )
        )
        db.commit()
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc))
    except Exception as exc:
        latency_ms = int((time.perf_counter() - started) * 1000)
        db.add(
            AIRequestLog(
                user_id=current_user.id,
                endpoint="/api/v1/chat/ask",
                status="error",
                latency_ms=latency_ms,
                language=lang_hint,
                error_message=type(exc).__name__,
            )
        )
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="AI assistant could not generate a response right now. Please try again.",
        )

    latency_ms = int((time.perf_counter() - started) * 1000)
    citations_raw = rag_result.get("citations", [])
    notes_raw = rag_result.get("notes", [])

    assistant_msg = Message(
        conversation_id=conv.id,
        role="assistant",
        content=rag_result["answer"],
        status=rag_result.get("status"),
        score=rag_result.get("score"),
        citations=citations_raw,
        notes=notes_raw,
    )
    conv.updated_at = datetime.now(timezone.utc)
    db.add(assistant_msg)
    db.add(
        AIRequestLog(
            user_id=current_user.id,
            endpoint="/api/v1/chat/ask",
            status=rag_result.get("status", "unknown"),
            score=rag_result.get("score"),
            latency_ms=latency_ms,
            language=lang_hint or ("ar" if any("\u0600" <= c <= "\u06FF" for c in question) else "en"),
        )
    )
    db.commit()
    db.refresh(assistant_msg)

    is_ar = (lang_hint == "ar") or (lang_hint is None and any("\u0600" <= c <= "\u06FF" for c in rag_result["answer"]))
    return ChatAskResponse(
        conversation_id=conv.id,
        user_message_id=user_msg.id,
        assistant_message_id=assistant_msg.id,
        status=rag_result["status"],
        score=rag_result.get("score"),
        answer=rag_result["answer"],
        citations=[CitationItem(**c) for c in citations_raw],
        notes=notes_raw,
        disclaimer=DISCLAIMER_AR if is_ar else DISCLAIMER_EN,
    )


@router.get("/conversations", response_model=List[ConversationSummary])
def list_conversations(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    convs = (
        db.query(Conversation)
        .filter(Conversation.user_id == current_user.id)
        .order_by(desc(Conversation.updated_at))
        .all()
    )
    out: List[ConversationSummary] = []
    for c in convs:
        msgs = c.messages
        preview = msgs[-1].content[:120] if msgs else None
        out.append(
            ConversationSummary(
                id=c.id,
                title=c.title,
                language=c.language,
                message_count=len(msgs),
                last_message_preview=preview,
                created_at=c.created_at,
                updated_at=c.updated_at,
            )
        )
    return out


@router.post("/conversations", response_model=ConversationSummary, status_code=status.HTTP_201_CREATED)
def create_conversation(
    payload: ConversationCreateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    default_title = "محادثة ضريبية جديدة" if payload.language == "ar" else "New Tax Conversation"
    conv = Conversation(
        user_id=current_user.id,
        title=(payload.title or default_title).strip(),
        language=payload.language,
    )
    db.add(conv)
    db.commit()
    db.refresh(conv)
    return ConversationSummary(
        id=conv.id,
        title=conv.title,
        language=conv.language,
        message_count=0,
        last_message_preview=None,
        created_at=conv.created_at,
        updated_at=conv.updated_at,
    )


@router.get("/conversations/{conversation_id}", response_model=ConversationDetail)
def get_conversation(
    conversation_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    conv = _get_user_conversation(db, conversation_id, current_user.id)
    feedback_rows = (
        db.query(Feedback)
        .filter(
            Feedback.user_id == current_user.id,
            Feedback.message_id.in_([m.id for m in conv.messages] or ["_"]),
        )
        .all()
    )
    fb_map = {f.message_id: f.rating for f in feedback_rows}

    messages_out = [
        MessageOut(
            id=m.id,
            conversation_id=m.conversation_id,
            role=m.role,
            content=m.content,
            status=m.status,
            score=m.score,
            citations=m.citations or [],
            notes=m.notes or [],
            input_type=m.input_type or "text",
            attachments=m.attachments or [],
            feedback_rating=fb_map.get(m.id),
            created_at=m.created_at,
        )
        for m in conv.messages
    ]
    return ConversationDetail(
        id=conv.id,
        title=conv.title,
        language=conv.language,
        created_at=conv.created_at,
        updated_at=conv.updated_at,
        messages=messages_out,
    )


@router.patch("/conversations/{conversation_id}", response_model=ConversationSummary)
def rename_conversation(
    conversation_id: str,
    payload: ConversationUpdateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    conv = _get_user_conversation(db, conversation_id, current_user.id)
    conv.title = payload.title.strip()
    conv.updated_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(conv)
    msgs = conv.messages
    return ConversationSummary(
        id=conv.id,
        title=conv.title,
        language=conv.language,
        message_count=len(msgs),
        last_message_preview=msgs[-1].content[:120] if msgs else None,
        created_at=conv.created_at,
        updated_at=conv.updated_at,
    )


@router.delete("/conversations/{conversation_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_conversation(
    conversation_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    conv = _get_user_conversation(db, conversation_id, current_user.id)
    db.delete(conv)
    db.commit()
    return None


@router.post("/feedback", response_model=FeedbackResponse)
def submit_feedback(
    payload: FeedbackRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    msg = (
        db.query(Message)
        .join(Conversation, Message.conversation_id == Conversation.id)
        .filter(Message.id == payload.message_id, Conversation.user_id == current_user.id)
        .first()
    )
    if not msg:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Message not found.")

    existing = (
        db.query(Feedback)
        .filter(Feedback.user_id == current_user.id, Feedback.message_id == msg.id)
        .first()
    )
    if existing:
        existing.rating = payload.rating
        existing.comment = payload.comment
        db.commit()
        db.refresh(existing)
        return FeedbackResponse.model_validate(existing)

    fb = Feedback(
        user_id=current_user.id,
        message_id=msg.id,
        rating=payload.rating,
        comment=payload.comment,
    )
    db.add(fb)
    db.commit()
    db.refresh(fb)
    return FeedbackResponse.model_validate(fb)


@router.post("/transcribe", response_model=TranscriptionResponse)
@limiter.limit(settings.RATE_LIMIT_MEDIA)
async def transcribe_voice(
    request: Request,
    file: UploadFile = File(...),
    language: Optional[str] = Form(default=None),
    current_user: User = Depends(get_current_user),
):
    """Turn a recorded voice question into text. The client shows it for review before asking."""
    if not is_allowed_audio(file.content_type):
        raise HTTPException(status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE, detail="Unsupported audio format.")
    data = await _read_upload(file, settings.MAX_AUDIO_UPLOAD_MB)
    try:
        text = media_service.transcribe(data, file.filename or "voice.webm", language)
    except MediaNotConfiguredError as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc))
    except MediaProcessingError as exc:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc))
    if not text:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="No speech was detected in the recording.")
    return TranscriptionResponse(text=text)


@router.post("/extract-image", response_model=ImageExtractionResponse)
@limiter.limit(settings.RATE_LIMIT_MEDIA)
async def extract_image_text(
    request: Request,
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
):
    """Read the text in an image (e.g. a tax notice or invoice) so it can be asked about."""
    if not is_allowed_image(file.content_type):
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail="Unsupported image format. Use JPEG, PNG, WebP or GIF.",
        )
    data = await _read_upload(file, settings.MAX_IMAGE_UPLOAD_MB)
    try:
        text = media_service.extract_image_text(data, file.content_type or "image/jpeg")
    except MediaNotConfiguredError as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc))
    except MediaProcessingError as exc:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc))
    if not text:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="No readable content was found in the image.")
    return ImageExtractionResponse(text=text)


@router.post("/extract-document", response_model=ImageExtractionResponse)
@limiter.limit(settings.RATE_LIMIT_MEDIA)
async def extract_document(
    request: Request,
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
):
    """Read a PDF, Word or text file so the user can ask about it. The file is not stored."""
    filename = file.filename or ""
    if not filename.lower().endswith(ALLOWED_EXTENSIONS):
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail="Unsupported file. Use PDF, DOCX or TXT.",
        )
    data = await _read_upload(file, settings.MAX_DOCUMENT_UPLOAD_MB)
    try:
        text = await run_in_threadpool(extract_document_text, data, filename)
    except MediaNotConfiguredError as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc))
    except MediaProcessingError as exc:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc))
    if not text:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="No readable text was found in the document.")
    return ImageExtractionResponse(text=text)
