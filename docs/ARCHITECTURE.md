# Taxora AI — System Architecture

## Overview

Taxora AI transforms the `egypt-tax-rag-assistant` RAG core into a full-stack ecosystem consisting of:
1. **Core RAG Engine (Repository Root)**: `retrieve.py`, `answer.py`, `llm.py`, `ingest.py`, and `data/articles.json` + `data/embeddings.npy` (`BAAI/bge-m3` embeddings + effective-date filtering).
2. **Backend API (`backend/`)**: FastAPI application exposing both legacy endpoints (`/`, `/articles`, `/ask`) and versioned REST APIs (`/api/v1/*`) with SQLAlchemy persistence, Alembic migrations, JWT auth, RBAC, rate limiting, and PDF ingestion tracking.
3. **Web Application (`web/`)**: React + TypeScript + Vite + Tailwind CSS + TanStack Query + Recharts SaaS application with full Arabic RTL / English LTR and Light / Dark mode.
4. **Mobile Application (`mobile/`)**: React Native + Expo + Expo Router native application with SecureStore JWT persistence, haptic feedback, native sharing, push notifications support, and offline AsyncStorage caching for saved articles and answers.

## Data Separation

- **Legal Knowledge Base**: Stored in `data/articles.json`, `data/raw/*.pdf`, and `data/embeddings.npy` (1024-dim `BAAI/bge-m3` normalized vectors).
- **Application Persistence**: Stored in SQLite (development) or PostgreSQL (production) via SQLAlchemy & Alembic (`users`, `conversations`, `messages`, `feedback`, `bookmarks`, `saved_answers`, `recently_viewed_articles`, `ai_request_logs`, `ingestion_jobs`).
