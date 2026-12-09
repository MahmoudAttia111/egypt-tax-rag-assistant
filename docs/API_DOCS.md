# Taxora AI — API Documentation

## Legacy Endpoints (Backward Compatible)

- `GET /` — Service status and count of loaded legal articles (`articles_loaded`).
- `GET /health` — Health check including `articles_loaded` and `llm_configured`.
- `GET /articles` — Returns all indexed tax articles with `status` (`active`, `expired`, `not_yet`, `unknown`).
- `POST /ask` — Body: `{"question": "..."}`. Runs the original RAG pipeline (`retrieve.retrieve` + `answer.ask`) and returns `{status, score, answer, citations, notes}`.

## Versioned API (`/api/v1`)

### Authentication (`/api/v1/auth`)
- `POST /api/v1/auth/register` — Register user, returns JWT access & refresh tokens + user profile.
- `POST /api/v1/auth/login` — Authenticate with email + password.
- `POST /api/v1/auth/refresh` — Exchange refresh token for a new token pair.
- `POST /api/v1/auth/forgot-password` — Issue password reset token.
- `POST /api/v1/auth/reset-password` — Reset password with token.
- `GET /api/v1/auth/me` — Current authenticated user profile.

### AI Tax Assistant (`/api/v1/chat`)
- `POST /api/v1/chat/ask` — Authenticated RAG query with optional `conversation_id`, `language` (`ar` | `en`), and `as_of_date` (`YYYY-MM-DD`). Persists user & assistant messages and returns structured citations + disclaimer.
- `GET /api/v1/chat/conversations` — List user's conversations.
- `POST /api/v1/chat/conversations` — Create a new conversation.
- `GET /api/v1/chat/conversations/{id}` — Load conversation with messages and feedback.
- `PATCH /api/v1/chat/conversations/{id}` — Rename conversation.
- `DELETE /api/v1/chat/conversations/{id}` — Delete conversation.
- `POST /api/v1/chat/feedback` — Submit `helpful` or `not_helpful` rating on a message.

### Tax Laws & Articles (`/api/v1/laws`)
- `GET /api/v1/laws` — Summary of all indexed Egyptian tax laws with active/expired/upcoming article counts.
- `GET /api/v1/laws/articles` (alias `/api/v1/laws/search`) — Search and filter articles by `q`, `law_id`, `law_number`, `article_number`, `year`, `applies_to`, `effective_status`, `page`, `page_size`.
- `GET /api/v1/laws/articles/{article_id}` — Detailed article record (also updates user's recently viewed history).

### Saved Items (`/api/v1/bookmarks`, `/api/v1/saved-answers`)
- `GET / POST /api/v1/bookmarks`, `PATCH / DELETE /api/v1/bookmarks/{id}`
- `GET / POST /api/v1/saved-answers`, `PATCH / DELETE /api/v1/saved-answers/{id}`

### User Profile & Dashboard (`/api/v1/users`)
- `GET /api/v1/users/dashboard` — Real user stats, recent conversations, recently viewed articles, laws summary, and deadline notices.
- `GET / PATCH /api/v1/users/profile`
- `PATCH /api/v1/users/preferences`
- `POST /api/v1/users/change-password`
- `DELETE /api/v1/users/account`

### Admin Console (`/api/v1/admin`, requires `role == "admin"`)
- `GET /api/v1/admin/stats`
- `GET / PATCH /api/v1/admin/users`
- `GET /api/v1/admin/ai-requests`
- `GET /api/v1/admin/laws`
- `GET /api/v1/admin/ingestion-jobs`
- `POST /api/v1/admin/laws/ingest` — Multipart PDF upload + automatic ingestion & re-indexing.
- `POST /api/v1/admin/rag/reload`
