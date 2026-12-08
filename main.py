import os
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from dotenv import load_dotenv

load_dotenv()

import retrieve
import answer
import llm

app = FastAPI(title="Egypt Tax Assistant API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

docs = retrieve.load_articles()
emb = retrieve.build_index(docs)
llm_fn = llm.make_llm()


class AskRequest(BaseModel):
    question: str


@app.get("/")
def root():
    return {"status": "ok", "articles_loaded": len(docs)}


@app.get("/articles")
def get_articles():
    out = []
    for d in docs:
        out.append({
            "id": d["id"],
            "law_id": d["law_id"],
            "number": d["number"],
            "article": d["article"],
            "effective_from": d["effective_from"],
            "effective_to": d["effective_to"],
            "status": retrieve.status(d),
        })
    return {"articles": out}


@app.post("/ask")
def ask(req: AskRequest):
    result = answer.ask(req.question, docs, emb, llm_fn)
    return result
