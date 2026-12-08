from datetime import date

import retrieve

SYSTEM_PROMPT = """أنت مساعد قانوني بيجاوب بس على أسئلة عن القانون الضريبي المصري بناء على مواد قانونية متوفرة ليك.
جاوب بس من المواد المرفقة, ماتخترعش معلومة مش موجودة فيها.
لو مفيش مادة بتغطي السؤال, قول بوضوح إن مفيش معلومة كفاية وماتحاولش تأكد كلام من عندك.
لو مادة اتلاقت بس حالتها منتهية (مش سارية دلوقتي), وضح ده صراحة في ردك.
رد بالعربي, مختصر ومباشر."""

SCORE_THRESHOLD = 0.35


def build_context(hits):
    parts = []
    for h in hits:
        d = h["doc"]
        parts.append(f'{d["number"]} - {d["article"]}:\n{d["text"]}')
    return "\n\n".join(parts)


def ask(query, docs, emb, llm_fn, today=None):
    today = today or date.today()
    result = retrieve.retrieve(query, docs, emb, today=today)

    active = result["active"]
    expired_better = result["expired_better"]

    if not active and not expired_better:
        return {
            "status": "no_match",
            "score": None,
            "answer": "مش لاقي أي مادة في القوانين المتاحة تغطي السؤال ده.",
            "citations": [],
            "notes": [],
        }

    if not active and expired_better:
        d = expired_better["doc"]
        return {
            "status": "expired_only",
            "score": expired_better["score"],
            "answer": f'أقرب مادة لسؤالك هي {d["number"]} {d["article"]}, بس التيسير ده انتهى بتاريخ {d["effective_to"]}.',
            "citations": [{
                "ref": f'{d["number"]} {d["article"]}',
                "effective_from": d["effective_from"],
                "effective_to": d["effective_to"],
            }],
            "notes": ["المادة دي خارج فترة السريان, تحقق هل فيه قرار مد أو لا"],
        }

    top_score = active[0]["score"]
    if top_score < SCORE_THRESHOLD:
        return {
            "status": "low_confidence",
            "score": top_score,
            "answer": "مش متأكد إن عندي مادة كفاية تجاوب على السؤال ده بدقة.",
            "citations": [],
            "notes": [],
        }

    context = build_context(active)
    user_prompt = f"المواد:\n{context}\n\nالسؤال: {query}"
    llm_answer = llm_fn(SYSTEM_PROMPT, user_prompt)

    notes = []
    if expired_better:
        d = expired_better["doc"]
        notes.append(f'فيه كمان مادة {d["number"]} {d["article"]} قريبة من السؤال بس انتهت في {d["effective_to"]}')

    citations = [
        {
            "ref": f'{h["doc"]["number"]} {h["doc"]["article"]}',
            "effective_from": h["doc"]["effective_from"],
            "effective_to": h["doc"]["effective_to"],
        }
        for h in active
    ]

    return {
        "status": "active",
        "score": top_score,
        "answer": llm_answer,
        "citations": citations,
        "notes": notes,
    }
