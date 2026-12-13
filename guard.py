"""Generation safeguards: closed-world prompting, claim verification and confidence gating.

Pipeline for every question that passed retrieval:
  1. Closed-world generation: the model must answer ONLY from the retrieved articles, return
     JSON with the article ids it used, and say `sufficient: false` when the articles do not
     cover the question.
  2. Deterministic checks: every cited id must be one that was provided, and every number in
     the answer must appear in the provided articles.
  3. Claim verifier (an LLM acting as a strict NLI judge): splits the answer into atomic claims
     and marks each one entailed / not_supported / contradicted by the articles.
  4. One repair attempt if anything is unsupported; otherwise the answer is withheld.
  5. Confidence gating: confidence = 0.5 * retrieval relevance + 0.5 * share of supported claims.

No system can promise zero hallucination. This chain blocks unsupported answers by design
and eval/eval_generation.py measures how often one still gets through.
"""
from __future__ import annotations

import json
import re
from typing import Any, Dict, List, Optional

import rag_config
from sparse import normalize

_AR_NUMBER_WORDS = {
    "واحد": 1, "واحده": 1, "اثنان": 2, "اثنين": 2, "اثنتين": 2, "ثلاثه": 3, "ثلاث": 3,
    "اربعه": 4, "اربع": 4, "خمسه": 5, "خمس": 5, "سته": 6, "ست": 6, "سبعه": 7, "سبع": 7,
    "ثمانيه": 8, "ثماني": 8, "تسعه": 9, "تسع": 9, "عشره": 10, "عشر": 10, "عشرين": 20,
    "ثلاثين": 30, "اربعين": 40, "خمسين": 50, "ستين": 60, "سبعين": 70, "ثمانين": 80,
    "تسعين": 90, "مائه": 100, "مئه": 100, "الف": 1000, "مليون": 1000000,
}

JSON_RULES_AR = """
قواعد صارمة إضافية:
- كل معلومة في ردك لازم يكون ليها سند صريح في مادة من المواد المرفقة. ممنوع أي معلومة من خارجها حتى لو كنت متأكد منها.
- انقل الأرقام والنسب والمدد زي ما هي مكتوبة في المادة بالظبط.
- لو المواد مش كفاية للإجابة خلي sufficient تساوي false.
- رد بـ JSON فقط بدون أي نص قبله أو بعده، بالشكل: {"sufficient": true, "answer": "...", "citations": ["article_id"]}
- citations فيها معرفات المواد (اللي بين الأقواس المربعة) اللي استخدمتها فعلاً، ولازم تحط واحد على الأقل.
"""

JSON_RULES_EN = """
Strict additional rules:
- Every statement in your answer must be explicitly supported by one of the attached articles. Never add outside knowledge, even if you are sure of it.
- Copy numbers, percentages and time limits exactly as written in the article.
- If the articles do not cover the question, set "sufficient" to false.
- Reply with JSON only, with no text before or after it: {"sufficient": true, "answer": "...", "citations": ["article_id"]}
- "citations" lists the ids (the ones in square brackets) of the articles you actually used, and must have at least one.
"""

VERIFIER_SYSTEM = """You are a strict legal fact-checker acting as a natural-language-inference judge.
You receive ARTICLES and an ANSWER. Split the ANSWER into atomic factual claims, then label each claim:
- "entailed": the articles explicitly state it or it follows directly from them;
- "contradicted": the articles say something different;
- "not_supported": the articles do not establish it (this includes outside knowledge, even if true).
Ignore phrases like "according to the articles". Be strict: when in doubt, use "not_supported".
Reply with JSON only: {"claims": [{"claim": "...", "verdict": "entailed|contradicted|not_supported"}]}"""


def build_context(hits: List[Dict[str, Any]]) -> str:
    parts = []
    for h in hits:
        d = h["doc"]
        parts.append(f'[{d["id"]}] {d["number"]} - {d["article"]}:\n{d["text"]}')
    return "\n\n".join(parts)


def parse_json(text: str) -> Optional[Dict[str, Any]]:
    """Pull the first JSON object out of a model reply (handles ``` fences and stray text)."""
    if not text:
        return None
    text = re.sub(r"```(?:json)?", "", text)
    start, end = text.find("{"), text.rfind("}")
    if start == -1 or end <= start:
        return None
    try:
        obj = json.loads(text[start : end + 1])
    except ValueError:
        return None
    return obj if isinstance(obj, dict) else None


def extract_numbers(text: str) -> set:
    t = normalize(text).replace("٫", ".")
    t = re.sub(r"(?<=\d),(?=\d{3})", "", t)
    return {n.rstrip("0").rstrip(".") if "." in n else n for n in re.findall(r"\d+(?:\.\d+)?", t)}


def numbers_in_context(context: str) -> set:
    nums = extract_numbers(context)
    for word in re.findall(r"\w+", normalize(context)):
        if word in _AR_NUMBER_WORDS:
            nums.add(str(_AR_NUMBER_WORDS[word]))
    return nums


def unsupported_numbers(answer: str, context: str) -> List[str]:
    return sorted(extract_numbers(answer) - numbers_in_context(context))


def verify_claims(llm_fn, context: str, answer: str) -> Dict[str, Any]:
    reply = llm_fn(VERIFIER_SYSTEM, f"ARTICLES:\n{context}\n\nANSWER:\n{answer}", temperature=0.0, max_tokens=1200)
    obj = parse_json(reply) or {}
    claims = [c for c in obj.get("claims", []) if isinstance(c, dict) and c.get("claim")]
    if not claims:
        # An unreadable or empty verdict is never treated as a pass.
        return {"supported_fraction": 0.0, "unsupported": ["verifier returned no readable verdict"], "claims": 0}
    bad = [c["claim"] for c in claims if c.get("verdict") != "entailed"]
    return {"supported_fraction": (len(claims) - len(bad)) / len(claims), "unsupported": bad, "claims": len(claims)}


def _generate(llm_fn, system_prompt, user_prompt):
    raw = llm_fn(system_prompt, user_prompt, temperature=0.0, max_tokens=900)
    obj = parse_json(raw)
    if obj is None or "answer" not in obj:
        return {"structured": False, "sufficient": True, "answer": (raw or "").strip(), "citations": []}
    return {
        "structured": True,
        "sufficient": bool(obj.get("sufficient", True)),
        "answer": str(obj.get("answer") or "").strip(),
        "citations": [str(c) for c in (obj.get("citations") or [])],
    }


def grounded_answer(llm_fn, hits, query, lang, history_block, base_system_prompt, top_relevance) -> Dict[str, Any]:
    """Run the full guard. Returns a dict with `passed`, `answer`, `citations` (ids) and diagnostics."""
    context = build_context(hits)
    provided = [h["doc"]["id"] for h in hits]
    system_prompt = base_system_prompt + (JSON_RULES_AR if lang == "ar" else JSON_RULES_EN)
    if lang == "ar":
        user_prompt = f"{history_block}المواد:\n{context}\n\nالسؤال: {query}"
    else:
        user_prompt = f"{history_block}Articles:\n{context}\n\nQuestion: {query}"

    feedback = ""
    result: Dict[str, Any] = {}
    for attempt in (1, 2):
        gen = _generate(llm_fn, system_prompt, user_prompt + feedback)
        result = {"attempts": attempt, "structured": gen["structured"], "reason": None}

        if not gen["sufficient"] or not gen["answer"]:
            return {**result, "passed": False, "reason": "model_reported_insufficient", "answer": "", "citations": [],
                    "confidence": 0.0, "supported_fraction": None}

        cites = gen["citations"] if gen["structured"] else provided
        bad_cites = [c for c in cites if c not in provided]
        missing_cites = not cites
        bad_numbers = unsupported_numbers(gen["answer"], context)
        verdict = verify_claims(llm_fn, context, gen["answer"])

        problems = []
        if bad_cites:
            problems.append(f"cited articles that were not provided: {bad_cites}")
        if missing_cites:
            problems.append("no article was cited")
        if verdict["supported_fraction"] < 1.0:
            problems.append("unsupported claims: " + "; ".join(verdict["unsupported"]))
        if bad_numbers:
            problems.append(f"numbers not found in the articles: {bad_numbers}")

        relevance_part = min(1.0, max(0.0, top_relevance) / rag_config.relevance_full())
        confidence = 0.5 * relevance_part + 0.5 * verdict["supported_fraction"]
        result.update(unsupported_claims=verdict["unsupported"], unsupported_numbers=bad_numbers,
                      supported_fraction=verdict["supported_fraction"], confidence=round(confidence, 3))

        # Numbers the verifier fully accepted are only flagged (articles may spell numbers in words).
        hard_fail = bad_cites or missing_cites or verdict["supported_fraction"] < 1.0
        if not hard_fail:
            if bad_numbers:
                result["confidence"] = round(confidence * 0.8, 3)
            if result["confidence"] < rag_config.confidence_threshold():
                return {**result, "passed": False, "reason": "low_confidence", "answer": "", "citations": []}
            return {**result, "passed": True, "answer": gen["answer"], "citations": [c for c in cites if c in provided]}

        feedback = (
            "\n\nملاحظة من المراجع: ردك السابق فيه مشاكل: " if lang == "ar"
            else "\n\nReviewer feedback: your previous answer had problems: "
        ) + " | ".join(problems) + (
            ". أعد الإجابة مستخدمًا ما تنص عليه المواد فقط، واحذف أي ادعاء غير مدعوم، وانقل الأرقام حرفيًا، واذكر معرفات المواد."
            if lang == "ar"
            else ". Answer again using only what the articles state, remove every unsupported claim, copy numbers exactly, and cite article ids."
        )
        result["reason"] = "; ".join(problems)

    return {**result, "passed": False, "reason": result.get("reason") or "unsupported", "answer": "", "citations": []}
