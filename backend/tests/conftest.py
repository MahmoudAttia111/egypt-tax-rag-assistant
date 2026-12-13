from __future__ import annotations

import os
import sys
from pathlib import Path

import numpy as np
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

BACKEND_DIR = Path(__file__).resolve().parents[1]
REPO_ROOT = BACKEND_DIR.parent
for p in (str(BACKEND_DIR), str(REPO_ROOT)):
    if p not in sys.path:
        sys.path.insert(0, p)

os.environ.setdefault("ENVIRONMENT", "test")
import tempfile  # noqa: E402
os.environ.setdefault("RERANKER_ENABLED", "0")
os.environ.setdefault("GUARD_ENABLED", "0")
os.environ.setdefault("CHROMA_PATH", tempfile.mkdtemp(prefix="chroma_test_"))

import retrieve as rag_retrieve  # noqa: E402
from app.core.database import Base, get_db  # noqa: E402
from app.core.rate_limit import limiter  # noqa: E402
from app.core.security import hash_password  # noqa: E402
from app.main import create_app  # noqa: E402
from app.models.models import User  # noqa: E402
from app.services.rag_service import rag_service  # noqa: E402


class DeterministicTestEncoder:
    """Uses precomputed real BGE-M3 article embeddings for fast, offline-safe tests."""

    def __init__(self) -> None:
        self.docs = rag_retrieve.load_articles()
        self.emb = rag_retrieve.build_index(self.docs)
        self.id_to_idx = {d["id"]: i for i, d in enumerate(self.docs)}

    def encode(self, texts, normalize_embeddings=True, **_kwargs):
        out = []
        for q in texts:
            ql = (q or "").lower()
            if "chocolate cake" in ql or "unrelated" in ql:
                vec = np.zeros(self.emb.shape[1], dtype=np.float32)
                vec[0] = 0.05
            elif "منازعة" in ql or "dispute" in ql or "فحص تقدير" in ql:
                vec = self.emb[self.id_to_idx["law-5-2025-art-4"]].copy()
            elif "توزيعات" in ql or "dividend" in ql:
                vec = self.emb[self.id_to_idx["law-6-2025-art-9"]].copy()
            else:
                vec = self.emb[self.id_to_idx["law-6-2025-art-10"]].copy()
            if normalize_embeddings:
                norm = np.linalg.norm(vec)
                if norm > 0:
                    vec = vec / norm
            out.append(vec)
        return np.array(out, dtype=np.float32)


@pytest.fixture(autouse=True)
def patch_retrieve_model(monkeypatch):
    if os.environ.get("USE_REAL_BGE_M3") == "1":
        yield
        return
    encoder = DeterministicTestEncoder()
    monkeypatch.setattr(rag_retrieve, "get_model", lambda: encoder)
    yield


@pytest.fixture()
def test_db_session(tmp_path):
    db_file = tmp_path / "test_taxora.db"
    engine = create_engine(
        f"sqlite:///{db_file.as_posix()}",
        connect_args={"check_same_thread": False},
    )
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    Base.metadata.create_all(bind=engine)
    yield engine, TestingSessionLocal
    Base.metadata.drop_all(bind=engine)
    engine.dispose()


@pytest.fixture()
def client(test_db_session):
    _engine, TestingSessionLocal = test_db_session
    limiter.enabled = False

    def override_get_db():
        db = TestingSessionLocal()
        try:
            yield db
        finally:
            db.close()

    def fake_llm(system_prompt: str, user_prompt: str, **_kwargs) -> str:
        if "Articles:" in user_prompt:
            return "Based on the retrieved Egyptian tax law articles (6/2025), the applicable rate is specified in Article 10."
        return "بناءً على نصوص قانون الضرائب المصري المرفقة (6/2025)، تحدد المادة 10 نسبة الضريبة المستحقة."

    rag_service.ensure_initialized()
    rag_service.set_llm_fn(fake_llm)

    app = create_app()
    app.dependency_overrides[get_db] = override_get_db

    with TestClient(app) as c:
        c.TestingSessionLocal = TestingSessionLocal  # type: ignore[attr-defined]
        yield c

    app.dependency_overrides.clear()
    rag_service.set_llm_fn(None)
    limiter.enabled = True


def register_and_login(client: TestClient, email: str = "user@example.com", password: str = "StrongPass123!") -> dict:
    resp = client.post(
        "/api/v1/auth/register",
        json={
            "email": email,
            "password": password,
            "full_name": "Ahmed Hassan",
            "profession": "accountant",
            "language": "ar",
        },
    )
    assert resp.status_code == 201, resp.text
    return resp.json()


def create_admin_and_login(client: TestClient, email: str = "admin@taxora.eg", password: str = "AdminPass123!") -> dict:
    db = client.TestingSessionLocal()  # type: ignore[attr-defined]
    try:
        user = User(
            email=email,
            full_name="Admin User",
            hashed_password=hash_password(password),
            role="admin",
            language="en",
        )
        db.add(user)
        db.commit()
    finally:
        db.close()

    resp = client.post("/api/v1/auth/login", json={"email": email, "password": password})
    assert resp.status_code == 200, resp.text
    return resp.json()
