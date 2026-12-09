# Taxora AI — Your Intelligent Guide to Egyptian Tax Laws
**مساعدك الذكي لفهم القوانين الضريبية المصرية**

Taxora AI is a full-stack AI-powered Egyptian Tax Assistant platform built on top of the `egypt-tax-rag-assistant` RAG engine (`BAAI/bge-m3` semantic retrieval + effective-date filtering + Groq LLM integration).

## Monorepo Structure

```text
egypt-tax-rag-assistant/
├── retrieve.py / answer.py / llm.py / ingest.py / main.py   # Preserved RAG core & root entrypoint
├── data/                                                    # Indexed tax laws (5/2025, 6/2025) & embeddings
├── backend/                                                 # Modular FastAPI backend, SQLAlchemy, Alembic, tests
├── web/                                                     # React + TypeScript + Vite + Tailwind web app
├── mobile/                                                  # React Native + Expo + Expo Router mobile app
├── docs/                                                    # API & architecture documentation
└── docker-compose.yml                                       # Production multi-service stack
```

## Quick Start (Local Development)

> **Setting up on a new machine?** Follow the full step-by-step guide in [`docs/RUNNING.md`](docs/RUNNING.md) (backend, web, mobile, Docker, troubleshooting).

### 1. Environment Configuration
```bash
cp .env.example .env
# Add your LLM_API_KEY (Groq API key) to .env
```

### 2. Backend API (FastAPI)
```bash
python -m venv .venv --system-site-packages
# Windows PowerShell: .\.venv\Scripts\Activate.ps1
# Linux/macOS: source .venv/bin/activate
pip install torch --index-url https://download.pytorch.org/whl/cpu  # CPU-only, much smaller
pip install -r backend/requirements.txt

# Run migrations (from backend/)
cd backend
alembic upgrade head

# Start API server (from repo root or backend/)
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

### 3. Web Application (React + Vite)
```bash
cd web
cp .env.example .env
npm install
npm run dev
# Opens at http://localhost:5173
```

### 4. Mobile Application (React Native + Expo)
```bash
cd mobile
cp .env.example .env
npm install
npx expo start
```

## Asking by Voice or Image

In the AI assistant (web and mobile) users can type a question, **record it by voice**, or **attach an image**
(for example a photo of a tax notice). The backend turns voice into text with Groq Whisper and reads the text in
images with a Groq vision model, using the same `LLM_API_KEY`. That text is then answered by the existing RAG engine,
so legal citations still come only from the indexed laws. Images and audio are never stored. See `docs/API_DOCS.md`.

- Web: microphone recording needs HTTPS (or `localhost`) and browser microphone permission.
- Mobile: camera, photo library and microphone permissions are declared in `mobile/app.json`; rebuild the native app after changing them.
- Optional: set `LLM_TRANSCRIBE_MODEL` / `LLM_VISION_MODEL` to other models your provider offers.

## Running Tests

- **Backend**: `cd backend && pytest tests -v`
- **Web**: `cd web && npm run build && npm test`
- **Mobile**: `cd mobile && npm run typecheck && npm test`

## Production Deployment (Docker Compose)

```bash
cp .env.example .env
# Set strong JWT_SECRET_KEY, JWT_REFRESH_SECRET_KEY, POSTGRES_PASSWORD, LLM_API_KEY
docker compose up --build -d
```
