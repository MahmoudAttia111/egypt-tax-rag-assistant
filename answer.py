import re
from datetime import date

import guard
import rag_config
import retrieve

SYSTEM_PROMPT = """أنت مساعد قانوني بيجاوب بس على أسئلة عن القانون الضريبي المصري بناء على مواد قانونية متوفرة ليك.
جاوب بس من المواد المرفقة, ماتخترعش معلومة مش موجودة فيها.
لو مفيش مادة بتغطي السؤال, قول بوضوح إن مفيش معلومة كفاية وماتحاولش تأكد كلام من عندك.
لو مادة اتلاقت بس حالتها منتهية (مش سارية دلوقتي), وضح ده صراحة في ردك.
ابدأ ردك بنص الحكم الوارد في المادة المرفقة (اقتباس قصير) مع رقم المادة, وبعدين اذكر الاستنتاج. ماتبدأش بـ «نعم» أو «لا» قبل ما تذكر الحكم, وتأكد إن الاستنتاج مش بيعاكس نص المادة.
لو فيه مادة مكتوب عليها [مادة منتهية الصلاحية] وهي الأقرب للسؤال, ابدأ بتوضيح إن التيسير انتهى وتاريخ انتهائه قبل أي حاجة تانية.
رد بالعربية الفصحى المبسطة, مختصر ومباشر."""

SYSTEM_PROMPT_EN = """You are a legal assistant that answers questions about Egyptian tax law strictly based on the provided legal articles.
Answer ONLY from the attached articles; never invent or assume information not present in them.
If no article covers the question, clearly state that there is insufficient information and do not guess.
If a relevant article is expired or not yet effective, state that explicitly.
Begin your reply by stating the rule exactly as the attached article provides it (a short quotation) with its article number, then give your conclusion. Do not begin with "Yes" or "No" before stating the rule, and make sure your conclusion never contradicts the article text.
If an article is marked [EXPIRED ARTICLE] and is the closest match to the question, begin by stating that the benefit has expired and the date it expired.
Reply in English, clearly citing the Egyptian law numbers and article numbers, concisely and directly."""

SCORE_THRESHOLD = 0.45
ARABIC_CHAR_RE = re.compile(r"[\u0600-\u06FF]")


# PII_GUARD_MARKER
_AR_DIGITS = str.maketrans("٠١٢٣٤٥٦٧٨٩", "0123456789")
_NATIONAL_ID_RE = re.compile(r"(?<!\d)[23]\d{13}(?!\d)")
_TAX_ID_RE = re.compile(r"(?:ضريب|تسجيل|tax|registration)[^\d]{0,30}(?<!\d)\d{9}(?!\d)", re.IGNORECASE)
_NO_INFO_STARTS = ("لا توجد معلومات", "لا يوجد في المواد", "لا تتوافر", "There is insufficient", "The attached articles do not")


def _contains_personal_ids(text: str) -> bool:
    t = (text or "").translate(_AR_DIGITS)
    return bool(_NATIONAL_ID_RE.search(t) or _TAX_ID_RE.search(t))


def _is_no_info_answer(answer: str) -> bool:
    return (answer or "").strip().lstrip("*# ").startswith(_NO_INFO_STARTS)



def _detect_language(query: str, language: str | None = None) -> str:
    if language in ("ar", "en"):
        return language
    return "ar" if ARABIC_CHAR_RE.search(query or "") else "en"


def build_context(hits):
    parts = []
    for h in hits:
        d = h["doc"]
        parts.append(f'{d["number"]} - {d["article"]}:\n{d["text"]}')
    return "\n\n".join(parts)


def _format_citation(hit) -> dict:
    d = hit["doc"]
    text = d.get("text", "")
    excerpt = text[:280].strip() + ("..." if len(text) > 280 else "")
    return {
        "ref": f'{d["number"]} {d["article"]}',
        "article_id": d.get("id"),
        "law_id": d.get("law_id"),
        "title": d.get("title"),
        "number": d.get("number"),
        "article": d.get("article"),
        "status": hit.get("status") or retrieve.status(d),
        "score": round(float(hit["score"]), 4) if hit.get("score") is not None else None,
        "effective_from": d.get("effective_from"),
        "effective_to": d.get("effective_to"),
        "deadline_note": d.get("deadline_note"),
        "text_excerpt": excerpt,
        "source_url": d.get("source_url"),
    }


def _format_history(conversation_history, lang: str) -> str:
    if not conversation_history:
        return ""
    lines = []
    for item in conversation_history[-6:]:
        role = item.get("role", "user")
        content = (item.get("content") or "").strip()
        if not content:
            continue
        label = ("المستخدم" if role == "user" else "المساعد") if lang == "ar" else ("User" if role == "user" else "Assistant")
        lines.append(f"{label}: {content[:500]}")
    if not lines:
        return ""
    header = "سياق المحادثة السابقة:" if lang == "ar" else "Previous conversation context:"
    return f"{header}\n" + "\n".join(lines) + "\n\n"


def ask(query, docs, emb, llm_fn, today=None, language=None, conversation_history=None):
    today = today or date.today()
    lang = _detect_language(query, language)
    if _contains_personal_ids(query):
        return {
            "status": "low_confidence",
            "score": None,
            "answer": (
                "لا يمكنني معالجة بيانات شخصية مثل الرقم القومي أو رقم التسجيل الضريبي. يرجى إعادة صياغة السؤال دون ذكرها."
                if lang == "ar"
                else "I cannot process personal data such as a national ID or tax registration number. Please rephrase your question without it."
            ),
            "citations": [],
            "notes": [],
        }
    result = retrieve.retrieve(query, docs, emb, today=today)

    active = result["active"]
    expired_better = result["expired_better"]
    upcoming_better = result.get("upcoming_better")

    if not active and not expired_better and not upcoming_better:
        return {
            "status": "no_match",
            "score": None,
            "answer": (
                "لم أجد في القوانين المتاحة أي مادة تغطي هذا السؤال."
                if lang == "ar"
                else "No matching article was found in the available Egyptian tax laws to answer this question."
            ),
            "citations": [],
            "notes": [],
        }

    if not active and expired_better:
        d = expired_better["doc"]
        return {
            "status": "expired_only",
            "score": expired_better["score"],
            "answer": (
                f'أقرب مادة لسؤالك هي {d["number"]} {d["article"]}، لكن هذا التيسير انتهى العمل به بتاريخ {d["effective_to"]}.'
                if lang == "ar"
                else f'The closest article to your question is Law {d["number"]} {d["article"]}, but this provision expired on {d["effective_to"]}.'
            ),
            "citations": [_format_citation(expired_better)],
            "notes": [
                "هذه المادة خارج فترة السريان، يُرجى التحقق من صدور قرار بمدّها."
                if lang == "ar"
                else "This article is currently outside its effective period; verify whether an official extension was issued."
            ],
        }

    if not active and upcoming_better:
        d = upcoming_better["doc"]
        return {
            "status": "upcoming_only",
            "score": upcoming_better["score"],
            "answer": (
                f'أقرب مادة لسؤالك هي {d["number"]} {d["article"]}, ولكن يبدأ العمل بها اعتباراً من {d["effective_from"]}.'
                if lang == "ar"
                else f'The closest article to your question is Law {d["number"]} {d["article"]}, which takes effect starting {d["effective_from"]}.'
            ),
            "citations": [_format_citation(upcoming_better)],
            "notes": [
                f'هذه المادة غير سارية بعد وتدخل حيز النفاذ في {d["effective_from"]}'
                if lang == "ar"
                else f'This provision is upcoming and becomes effective on {d["effective_from"]}.'
            ],
        }

    top_score = active[0]["score"]
    if top_score < result.get("threshold", SCORE_THRESHOLD):
        return {
            "status": "low_confidence",
            "score": top_score,
            "answer": (
                "لا تتوافر لديّ مادة كافية للإجابة عن هذا السؤال بدقة."
                if lang == "ar"
                else "There is insufficient evidence in the indexed tax laws to answer this question accurately."
            ),
            "citations": [],
            "notes": [],
        }

    context = build_context(active)
    # EXPIRED_CTX_MARKER: pass the closest expired article to the LLM so it can say the benefit ended
    if expired_better:
        _d = expired_better["doc"]
        _tag = "[مادة منتهية الصلاحية]" if lang == "ar" else "[EXPIRED ARTICLE]"
        _end = f'{_d["effective_to"]}'
        _note = _d.get("deadline_note") or ""
        context += (
            f'\n\n{_tag} {_d["number"]} - {_d["article"]} (انتهى العمل بها بتاريخ {_end}):\n{_d["text"]}\n{_note}'
            if lang == "ar"
            else f'\n\n{_tag} {_d["number"]} - {_d["article"]} (expired on {_end}):\n{_d["text"]}\n{_note}'
        )
    history_block = _format_history(conversation_history, lang)
    base_prompt = SYSTEM_PROMPT if lang == "ar" else SYSTEM_PROMPT_EN
    guard_info = None
    confidence = None

    if rag_config.guard_enabled():
        g = guard.grounded_answer(llm_fn, active, query, lang, history_block, base_prompt, top_score)
        guard_info = {k: g.get(k) for k in ("passed", "reason", "attempts", "structured", "supported_fraction",
                                              "unsupported_claims", "unsupported_numbers")}
        confidence = g.get("confidence")
        if not g["passed"]:
            return {
                "status": "low_confidence",
                "score": top_score,
                "answer": (
                    "مش متأكد إن عندي مادة كفاية تجاوب على السؤال ده بدقة."
                    if lang == "ar"
                    else "There is insufficient evidence in the indexed tax laws to answer this question accurately."
                ),
                "citations": [],
                "notes": [
                    "تم حجب الإجابة لأن بعض ما ورد فيها لا يسنده نص المواد المسترجعة."
                    if lang == "ar"
                    else "The generated answer was withheld because part of it was not supported by the retrieved articles."
                ],
                "confidence": confidence,
                "guard": guard_info,
            }
        llm_answer = g["answer"]
        cited = set(g["citations"])
        active = [h for h in active if h["doc"]["id"] in cited] or active
    else:
        if lang == "ar":
            user_prompt = f"{history_block}المواد:\n{context}\n\nالسؤال: {query}"
        else:
            user_prompt = f"{history_block}Articles:\n{context}\n\nQuestion: {query}"
        llm_answer = llm_fn(base_prompt, user_prompt)
    if _is_no_info_answer(llm_answer):
        return {
            "status": "low_confidence",
            "score": top_score,
            "answer": llm_answer,
            "citations": [],
            "notes": [],
            "confidence": confidence,
            "guard": guard_info,
        }

    notes = []
    if expired_better:
        d = expired_better["doc"]
        notes.append(
            f'توجد أيضًا مادة {d["number"]} {d["article"]} قريبة من السؤال لكنها انتهى العمل بها في {d["effective_to"]}'
            if lang == "ar"
            else f'Note: Law {d["number"]} {d["article"]} is also closely related but expired on {d["effective_to"]}.'
        )
    if upcoming_better:
        d = upcoming_better["doc"]
        notes.append(
            f'توجد أيضًا مادة {d["number"]} {d["article"]} قريبة من السؤال ويبدأ العمل بها في {d["effective_from"]}'
            if lang == "ar"
            else f'Note: Law {d["number"]} {d["article"]} is also closely related and takes effect on {d["effective_from"]}.'
        )

    citations = [_format_citation(h) for h in active]
    # EXPIRED_STATUS_MARKER: closest match is expired -> flag the response and cite the expired article first
    final_status = "active"
    if expired_better:
        final_status = "expired_only"
        citations.insert(0, _format_citation(expired_better))

    return {
        "status": final_status,
        "score": top_score,
        "answer": llm_answer,
        "citations": citations,
        "notes": notes,
        "confidence": confidence,
        "guard": guard_info,
    }
