from __future__ import annotations

import secrets
from pathlib import Path
from typing import List

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

REPO_ROOT = Path(__file__).resolve().parents[3]
DATA_DIR = REPO_ROOT / "data"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=(str(REPO_ROOT / ".env"), ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    APP_NAME: str = "Taxora AI API"
    APP_VERSION: str = "1.0.0"
    ENVIRONMENT: str = "development"
    DEBUG: bool = False

    # Database: defaults to local SQLite for zero-config dev, PostgreSQL in production
    DATABASE_URL: str = f"sqlite:///{(REPO_ROOT / 'data' / 'taxora.db').as_posix()}"

    # Security / JWT
    JWT_SECRET_KEY: str = Field(default_factory=lambda: secrets.token_urlsafe(32))
    JWT_REFRESH_SECRET_KEY: str = Field(default_factory=lambda: secrets.token_urlsafe(32))
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 30
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7
    PASSWORD_RESET_EXPIRE_MINUTES: int = 30

    # CORS
    CORS_ORIGINS: str = "http://localhost:5173,http://127.0.0.1:5173,http://localhost:3000,http://localhost:8081,http://localhost:19006"

    # Rate limiting
    RATE_LIMIT_ASK: str = "20/minute"
    RATE_LIMIT_AUTH: str = "15/minute"
    RATE_LIMIT_DEFAULT: str = "120/minute"

    # Existing RAG / LLM Configuration (never exposed to clients)
    LLM_API_KEY: str = ""
    LLM_BASE_URL: str = "https://api.groq.com/openai/v1"
    LLM_MODEL: str = "openai/gpt-oss-20b"

    # Paths
    DATA_DIR: Path = DATA_DIR
    ARTICLES_FILE: Path = DATA_DIR / "articles.json"
    RAW_PDF_DIR: Path = DATA_DIR / "raw"

    # Optional seed admin on startup (only if configured or in dev)
    ADMIN_EMAIL: str = "admin@taxora.eg"
    ADMIN_PASSWORD: str = ""

    @property
    def cors_origins_list(self) -> List[str]:
        origins = [o.strip() for o in self.CORS_ORIGINS.split(",") if o.strip()]
        return origins or ["http://localhost:5173"]

    @field_validator("DATABASE_URL")
    @classmethod
    def normalize_db_url(cls, v: str) -> str:
        if v.startswith("postgres://"):
            return v.replace("postgres://", "postgresql+psycopg2://", 1)
        return v


settings = Settings()
