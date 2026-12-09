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
