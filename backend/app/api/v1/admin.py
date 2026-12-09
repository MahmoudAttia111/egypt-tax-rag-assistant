from __future__ import annotations

from typing import List, Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile, status
from sqlalchemy import desc, func
from sqlalchemy.orm import Session

from app.api.deps import require_admin
from app.core.database import get_db
from app.models.models import (
    AIRequestLog,
    Conversation,
    Feedback,
    IngestionJob,
    Message,
    User,
)
from app.schemas.admin import (
    AdminStatsResponse,
    AdminUserOut,
    AdminUserUpdateRequest,
    AIRequestLogOut,
    IngestionJobOut,
)
from app.schemas.laws import LawSummary
from app.services.ingestion_service import ingest_pdf_law
from app.services.rag_service import rag_service

router = APIRouter(prefix="/admin", tags=["Admin Dashboard"])


@router.get("/stats", response_model=AdminStatsResponse)
def get_admin_stats(
    db: Session = Depends(get_db),
    _: User = Depends(require_admin),
):
    total_users = db.query(User).count()
    active_users = db.query(User).filter(User.is_active.is_(True)).count()
    total_conversations = db.query(Conversation).count()

    logs = db.query(AIRequestLog).all()
    total_ai_requests = len(logs)
    requests_by_status: dict = {}
    latencies = []
    for log in logs:
        requests_by_status[log.status] = requests_by_status.get(log.status, 0) + 1
        latencies.append(log.latency_ms)

    avg_latency = round(sum(latencies) / len(latencies), 2) if latencies else 0.0
    helpful_count = db.query(Feedback).filter(Feedback.rating == "helpful").count()
    not_helpful_count = db.query(Feedback).filter(Feedback.rating == "not_helpful").count()

    jobs = db.query(IngestionJob).all()
    jobs_summary: dict = {}
    for j in jobs:
        jobs_summary[j.status] = jobs_summary.get(j.status, 0) + 1

    laws = rag_service.get_laws_summary()
    return AdminStatsResponse(
        total_users=total_users,
        active_users=active_users,
        total_conversations=total_conversations,
        total_ai_requests=total_ai_requests,
        active_answers_count=requests_by_status.get("active", 0),
        expired_only_count=requests_by_status.get("expired_only", 0),
        low_confidence_count=requests_by_status.get("low_confidence", 0),
        no_match_count=requests_by_status.get("no_match", 0),
        error_count=requests_by_status.get("error", 0),
        avg_latency_ms=avg_latency,
        total_articles_indexed=rag_service.docs_count,
        total_laws_count=len(laws),
        helpful_feedback_count=helpful_count,
        not_helpful_feedback_count=not_helpful_count,
        requests_by_status=requests_by_status,
        ingestion_jobs_summary=jobs_summary,
    )


@router.get("/users", response_model=List[AdminUserOut])
def list_users(
    db: Session = Depends(get_db),
    _: User = Depends(require_admin),
):
    users = db.query(User).order_by(desc(User.created_at)).all()
    q_counts = dict(
        db.query(Conversation.user_id, func.count(Message.id))
        .join(Message, Message.conversation_id == Conversation.id)
        .filter(Message.role == "user")
        .group_by(Conversation.user_id)
        .all()
    )
    return [
        AdminUserOut(
            id=u.id,
            email=u.email,
            full_name=u.full_name,
            role=u.role,
            profession=u.profession,
            is_active=u.is_active,
            language=u.language,
            created_at=u.created_at,
            questions_count=int(q_counts.get(u.id, 0)),
        )
        for u in users
    ]


@router.patch("/users/{user_id}", response_model=AdminUserOut)
def update_user_admin(
    user_id: str,
    payload: AdminUserUpdateRequest,
    db: Session = Depends(get_db),
    admin_user: User = Depends(require_admin),
):
    target = db.query(User).filter(User.id == user_id).first()
    if not target:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found.")
    if target.id == admin_user.id and payload.is_active is False:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Administrators cannot deactivate their own account.",
        )
    if payload.role is not None:
        target.role = payload.role
    if payload.is_active is not None:
        target.is_active = payload.is_active
    db.commit()
    db.refresh(target)

    q_count = (
        db.query(Message)
        .join(Conversation, Message.conversation_id == Conversation.id)
        .filter(Conversation.user_id == target.id, Message.role == "user")
        .count()
    )
    return AdminUserOut(
        id=target.id,
        email=target.email,
        full_name=target.full_name,
        role=target.role,
        profession=target.profession,
        is_active=target.is_active,
        language=target.language,
        created_at=target.created_at,
        questions_count=q_count,
    )


@router.get("/ai-requests", response_model=List[AIRequestLogOut])
def list_ai_requests(
    status_filter: Optional[str] = Query(default=None, alias="status"),
    limit: int = Query(default=50, ge=1, le=200),
    db: Session = Depends(get_db),
    _: User = Depends(require_admin),
):
    query = db.query(AIRequestLog)
    if status_filter:
        query = query.filter(AIRequestLog.status == status_filter)
    rows = query.order_by(desc(AIRequestLog.created_at)).limit(limit).all()
    return [AIRequestLogOut.model_validate(r) for r in rows]


@router.get("/laws", response_model=List[LawSummary])
def list_admin_laws(_: User = Depends(require_admin)):
    return [LawSummary(**item) for item in rag_service.get_laws_summary()]


@router.get("/ingestion-jobs", response_model=List[IngestionJobOut])
def list_ingestion_jobs(
    status_filter: Optional[str] = Query(default=None, alias="status"),
    db: Session = Depends(get_db),
    _: User = Depends(require_admin),
):
    query = db.query(IngestionJob)
    if status_filter:
        query = query.filter(IngestionJob.status == status_filter)
    rows = query.order_by(desc(IngestionJob.created_at)).all()
    return [IngestionJobOut.model_validate(r) for r in rows]


@router.post("/laws/ingest", response_model=IngestionJobOut, status_code=status.HTTP_201_CREATED)
async def upload_and_ingest_law(
    file: UploadFile = File(...),
    law_id: str = Form(..., min_length=2, max_length=100),
    law_number: str = Form(..., min_length=1, max_length=50),
    law_title: str = Form(..., min_length=3, max_length=500),
    effective_from: Optional[str] = Form(default=None),
    effective_to: Optional[str] = Form(default=None),
    effective_note: Optional[str] = Form(default=None),
    applies_to: str = Form(default="all"),
    db: Session = Depends(get_db),
    admin_user: User = Depends(require_admin),
):
    if not file.filename or not file.filename.lower().endswith(".pdf"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Only PDF files are accepted for law ingestion.",
        )

    content = await file.read()
    if len(content) == 0:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Uploaded file is empty.")
    if len(content) > 15 * 1024 * 1024:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail="PDF file size exceeds 15 MB limit.",
        )

    applies_list = [x.strip() for x in applies_to.split(",") if x.strip()] or ["all"]
    job = ingest_pdf_law(
        db,
        file_bytes=content,
        filename=file.filename,
        law_id=law_id.strip(),
        law_number=law_number.strip(),
        law_title=law_title.strip(),
        effective_from=effective_from.strip() if effective_from else None,
        effective_to=effective_to.strip() if effective_to else None,
        effective_note=effective_note.strip() if effective_note else None,
        applies_to=applies_list,
        admin_user_id=admin_user.id,
    )
    return IngestionJobOut.model_validate(job)


@router.post("/rag/reload")
def reload_rag_index(_: User = Depends(require_admin)):
    count = rag_service.reload_knowledge_base(force_reindex=True)
    return {"status": "reloaded", "articles_loaded": count}
