# Egypt Tax RAG Assistant

A RAG-based assistant that answers questions about Egyptian tax laws (5/2025 and 6/2025), with effective-date filtering so it knows when an article is active, expired, or not yet in effect.

## Setup

```bash
pip install -r requirements.txt
sudo apt-get install -y poppler-utils
cp .env.example .env
# put your real LLM_API_KEY in .env
python3 ingest.py          # extracts articles from data/raw/*.pdf
uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

## Files
- `ingest.py`: extracts and cleans law text from PDF files
- `retrieve.py`: embedding-based search + effective-date filtering
- `answer.py`: builds the final answer (RAG logic)
- `llm.py`: Groq API client
- `main.py`: FastAPI endpoints

## API

See `API_DOCS.md` for full endpoint details.

## Adding a new law
1. Put the PDF in `data/raw/`
2. Add an entry to the `LAWS` list in `ingest.py`
3. Run `python3 ingest.py`
4. Delete `data/embeddings.npy` and `data/embeddings.hash`, then restart the server

## Important note
Always manually review the extracted text after processing a new PDF — some PDFs produce corrupted text (encoding issues) that need manual correction, like what happened with law 6/2025.
