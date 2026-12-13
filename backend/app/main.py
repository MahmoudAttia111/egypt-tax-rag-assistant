from __future__ import annotations

import logging
import time
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from slowapi import _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded

from app.api import legacy
from app.api.v1.router import api_v1_router
from app.core.config import settings
from app.core.database import Base, SessionLocal, engine
from app.core.rate_limit import limiter
from app.core.security import hash_password
import app.models  # noqa: F401
from app.models.models import User
from app.services.rag_service import rag_service

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
logger = logging.getLogger("taxora.api")


def _seed_configured_admin() -> None:
    if not settings.ADMIN_PASSWORD:
        return
    db = SessionLocal()
    try:
        email = settings.ADMIN_EMAIL.strip().lower()
        existing = db.query(User).filter(User.email == email).first()
        if not existing:
            db.add(
                User(
                    email=email,
                    full_name="Taxora Administrator",
                    hashed_password=hash_password(settings.ADMIN_PASSWORD),
                    role="admin",
                    language="ar",
                )
            )
            db.commit()
            logger.info("Seeded configured administrator account.")
    finally:
        db.close()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    Base.metadata.create_all(bind=engine)
    _seed_configured_admin()
    rag_service.ensure_initialized()
    logger.info("Taxora AI initialized with %s legal articles.", rag_service.docs_count)
    try:
        import retrieve as _retrieve
        _retrieve.get_model().encode(["warm-up"], normalize_embeddings=True)
        logger.info("Embedding model warmed up.")
    except Exception as exc:  # warm-up must never block startup
        logger.warning("Embedding warm-up skipped: %s", exc)
    yield


def create_app() -> FastAPI:
    application = FastAPI(
        title=settings.APP_NAME,
        version=settings.APP_VERSION,
        description="Production API for Taxora AI — Egyptian Tax Laws RAG Assistant",
        lifespan=lifespan,
    )

    application.state.limiter = limiter
    application.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

    application.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins_list,
        allow_origin_regex=r"^https?://(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+)(:\d+)?$"
        if settings.ENVIRONMENT != "production"
        else None,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    @application.middleware("http")
    async def request_logging_middleware(request: Request, call_next):
        started = time.perf_counter()
        try:
            response = await call_next(request)
            elapsed_ms = int((time.perf_counter() - started) * 1000)
            logger.info("%s %s -> %s (%sms)", request.method, request.url.path, response.status_code, elapsed_ms)
            return response
        except Exception as exc:
            elapsed_ms = int((time.perf_counter() - started) * 1000)
            logger.exception("Unhandled error on %s %s (%sms): %s", request.method, request.url.path, elapsed_ms, type(exc).__name__)
            return JSONResponse(status_code=500, content={"detail": "Internal server error."})

    application.include_router(legacy.router)
    application.include_router(api_v1_router)
    return application


app = create_app()
