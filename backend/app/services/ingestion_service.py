from __future__ import annotations

import json
import re
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import List, Optional

from sqlalchemy.orm import Session

REPO_ROOT = Path(__file__).resolve().parents[3]
if str(REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(REPO_ROOT))

import ingest as rag_ingest  # noqa: E402
from app.core.config import settings  # noqa: E402
from app.models.models import IngestionJob  # noqa: E402
from app.services.rag_service import rag_service  # noqa: E402


def _safe_filename(name: str) -> str:
    base = Path(name).name
    cleaned = re.sub(r"[^A-Za-z0-9._-]", "_", base)
    return cleaned or "law_document.pdf"


def ingest_pdf_law(
    db: Session,
    *,
    file_bytes: bytes,
    filename: str,
    law_id: str,
    law_number: str,
    law_title: str,
    effective_from: Optional[str],
    effective_to: Optional[str],
    effective_note: Optional[str],
    applies_to: List[str],
    admin_user_id: str,
) -> IngestionJob:
    safe_name = _safe_filename(filename)
    job = IngestionJob(
        law_id=law_id,
        law_number=law_number,
        law_title=law_title,
        filename=safe_name,
        status="processing",
        created_by=admin_user_id,
    )
    db.add(job)
    db.commit()
    db.refresh(job)

    raw_dir = settings.RAW_PDF_DIR
    raw_dir.mkdir(parents=True, exist_ok=True)
    pdf_path = raw_dir / safe_name

    try:
        pdf_path.write_bytes(file_bytes)
        raw_text = rag_ingest.extract_text(pdf_path)
        cleaned_text = rag_ingest.clean(raw_text)
        articles = rag_ingest.split_articles(cleaned_text)

        warnings: List[str] = []
        if len(raw_text.strip()) < 200:
            warnings.append("Extracted text is very short; the PDF may be scanned or image-based.")

        if not articles:
            job.status = "failed"
            job.warnings = warnings
            job.error_message = "No numbered articles could be extracted from the uploaded PDF."
            job.completed_at = datetime.now(timezone.utc)
            db.commit()
            db.refresh(job)
            return job

        for num, body in articles:
            if rag_ingest.suspicious_fragments(body):
                warnings.append(f"Article {num} may contain fragmented PDF extraction text; review recommended.")
        for problem in rag_ingest.check_sequence([n for n, _ in articles]):
            warnings.append(problem)

        new_records = []
        for num, body in articles:
            new_records.append(
                {
                    "id": f"{law_id}-art-{num.replace(' ', '')}",
                    "law_id": law_id,
                    "title": law_title,
                    "number": law_number,
                    "article": f"مادة {num}",
                    "text": body,
                    "effective_from": effective_from,
                    "effective_to": effective_to,
                    "effective_note": effective_note,
                    "deadline_note": None,
                    "amends": None,
                    "repeals": None,
                    "applies_to": applies_to or ["all"],
                    "source_url": None,
                }
            )

        articles_file = settings.ARTICLES_FILE
        existing = json.loads(articles_file.read_text(encoding="utf-8")) if articles_file.exists() else []
        filtered = [item for item in existing if item.get("law_id") != law_id]
        filtered.extend(new_records)
        articles_file.write_text(json.dumps(filtered, ensure_ascii=False, indent=2), encoding="utf-8")

        rag_service.reload_knowledge_base(force_reindex=True)

        job.status = "completed"
        job.articles_count = len(new_records)
        job.warnings = warnings
        job.completed_at = datetime.now(timezone.utc)
        db.commit()
        db.refresh(job)
        return job
    except Exception as exc:
        job.status = "failed"
        job.error_message = str(exc)
        job.completed_at = datetime.now(timezone.utc)
        db.commit()
        db.refresh(job)
        return job
