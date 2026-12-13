FROM python:3.12-slim

WORKDIR /app

RUN apt-get update && apt-get install -y --no-install-recommends \
    poppler-utils \
    curl \
    && rm -rf /var/lib/apt/lists/*

COPY backend/requirements.txt /app/backend/requirements.txt
# CPU-only torch keeps the image small (the default Linux wheel bundles CUDA, several GB).
RUN pip install --no-cache-dir torch --index-url https://download.pytorch.org/whl/cpu     && pip install --no-cache-dir -r /app/backend/requirements.txt

COPY retrieve.py answer.py llm.py ingest.py fix_law6.py main.py rag_config.py sparse.py vectorstore.py rerank.py guard.py /app/
COPY data /app/data
COPY backend /app/backend

ENV PYTHONPATH=/app:/app/backend
ENV ENVIRONMENT=production

EXPOSE 8000

HEALTHCHECK --interval=30s --timeout=10s --start-period=60s --retries=3 \
  CMD curl -f http://localhost:8000/health || exit 1

# The BAAI/bge-m3 embedding model (~2 GB) downloads on the first question and is cached in this volume.
ENV HF_HOME=/app/.cache/huggingface

# Apply database migrations, then start the API.
CMD ["sh", "-c", "cd /app/backend && alembic upgrade head && cd /app && exec gunicorn app.main:app -k uvicorn.workers.UvicornWorker --bind 0.0.0.0:8000 --workers 2 --timeout 120"]
