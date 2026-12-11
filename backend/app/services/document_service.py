"""Text extraction for documents a user attaches to a question.

The file is read in memory and never added to the shared law index.
"""
from __future__ import annotations

import io
import logging
import unicodedata
from typing import List

from app.core.config import settings
from app.services.media_service import MediaNotConfiguredError, MediaProcessingError, media_service

logger = logging.getLogger("taxora.documents")

MAX_DOCUMENT_CHARS = 30000
MIN_PAGE_CHARS = 30  # below this a PDF page is treated as scanned
ALLOWED_EXTENSIONS = (".pdf", ".docx", ".txt")


def _clean(text: str) -> str:
    return unicodedata.normalize("NFKC", text.replace("\r\n", "\n")).strip()


def _page_png(page) -> bytes:
    buf = io.BytesIO()
    page.render(scale=2).to_pil().save(buf, format="PNG")
    return buf.getvalue()


def _extract_pdf(data: bytes) -> str:
    # pypdfium2 keeps Arabic in reading order; pdfplumber returns it reversed.
    import pypdfium2 as pdfium

    parts: List[str] = []
    ocr_used = 0
    total = 0
    pdf = pdfium.PdfDocument(data)
    try:
        for page in pdf:
            text = page.get_textpage().get_text_range().strip()
            if len(text) < MIN_PAGE_CHARS and ocr_used < settings.MAX_OCR_PAGES:
                ocr_used += 1
                text = media_service.extract_image_text(_page_png(page), "image/png")
            parts.append(text)
            total += len(text)
            if total >= MAX_DOCUMENT_CHARS:
                break
    finally:
        pdf.close()
    return "\n\n".join(p for p in parts if p)


def _extract_docx(data: bytes) -> str:
    from docx import Document

    doc = Document(io.BytesIO(data))
    lines = [p.text for p in doc.paragraphs]
    for table in doc.tables:
        lines += [" | ".join(c.text for c in row.cells) for row in table.rows]
    return "\n".join(line for line in lines if line.strip())


def extract_document_text(data: bytes, filename: str) -> str:
    name = filename.lower()
    try:
        if name.endswith(".pdf"):
            text = _extract_pdf(data)
        elif name.endswith(".docx"):
            text = _extract_docx(data)
        else:
            text = data.decode("utf-8-sig")
    except (MediaNotConfiguredError, MediaProcessingError):
        raise
    except Exception as exc:
        logger.warning("Document extraction failed: %s", type(exc).__name__)
        raise MediaProcessingError("Could not read the document. It may be damaged or password protected.") from exc
    return _clean(text)[:MAX_DOCUMENT_CHARS]


def select_relevant(text: str, question: str, limit: int, encoder) -> str:
    """Pick the parts of a long document closest to the question, in document order."""
    if len(text) <= limit:
        return text
    size = 600
    chunks = [text[i : i + size] for i in range(0, len(text), size)]
    if question.strip():
        vectors = encoder.encode(chunks + [question], normalize_embeddings=True)
        scores = vectors[:-1] @ vectors[-1]
        order = sorted(range(len(chunks)), key=lambda i: -scores[i])
    else:
        order = list(range(len(chunks)))
    keep = sorted(order[: max(1, limit // size)])
    return "\n...\n".join(chunks[i] for i in keep)[:limit]
