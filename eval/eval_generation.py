"""Generation evaluation: faithfulness, correctness, citations, hallucination, refusals.

Needs LLM_API_KEY in .env. Run once per system and compare:
    RETRIEVAL_MODE=dense  GUARD_ENABLED=0 python eval/eval_generation.py --out eval/gen_baseline.json
    RETRIEVAL_MODE=hybrid GUARD_ENABLED=1 python eval/eval_generation.py --out eval/gen_improved.json
Optional JUDGE_MODEL: a different model for judging (avoids grading the answer with the same model).
"""
from __future__ import annotations

import argparse
import json
import os
import sys
import time
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

import answer  # noqa: E402
import guard  # noqa: E402
import llm  # noqa: E402
import retrieve  # noqa: E402

JUDGE = """You are a strict grader. Given ARTICLES, an ANSWER and KEY FACTS, reply with JSON only:
{"claims": [{"claim": "...", "verdict": "entailed|contradicted|not_supported"}], "facts_covered": [true|false per key fact]}
Split the ANSWER into atomic claims and label each against the ARTICLES only (outside knowledge = not_supported).
facts_covered[i] is true when the ANSWER states key fact i."""


def retry(fn, tries=5):
    for i in range(tries):
        try:
            return fn()
        except Exception as e:  # rate limits etc.
            if i == tries - 1:
                raise
            time.sleep(2 ** i * 2)


def make_judge_llm():
    old = os.environ.get("LLM_MODEL")
    if os.getenv("JUDGE_MODEL"):
        os.environ["LLM_MODEL"] = os.environ["JUDGE_MODEL"]
    fn = llm.make_llm()
    if old is None:
        os.environ.pop("LLM_MODEL", None)
    else:
        os.environ["LLM_MODEL"] = old
    return fn


def judge(judge_fn, docs_by_id, cited, ans, facts):
    ctx = "\n\n".join(f"[{c}] {docs_by_id[c]['text']}" for c in cited if c in docs_by_id)
    msg = f"ARTICLES:\n{ctx}\n\nANSWER:\n{ans}\n\nKEY FACTS:\n" + "\n".join(f"{i}. {f}" for i, f in enumerate(facts))
    return guard.parse_json(retry(lambda: judge_fn(JUDGE, msg, temperature=0.0, max_tokens=1500))) or {}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default=str(ROOT / "eval" / "gen_results.json"))
    ap.add_argument("--limit", type=int, default=0)
    a = ap.parse_args()
    docs = retrieve.load_articles()
    emb = retrieve.build_index(docs)
    by_id = {d["id"]: d for d in docs}
    gen_fn, judge_fn = llm.make_llm(), make_judge_llm()
    qs = json.loads((ROOT / "eval" / "golden_set.json").read_text(encoding="utf-8"))
    if a.limit:
        qs = qs[: a.limit]
    rows = []
    for q in qs:
        today = date.fromisoformat(q["today"]) if q.get("today") else date.today()
        r = retry(lambda: answer.ask(q["question"], docs, emb, gen_fn, today=today))
        refused = r.get("status") != "active"
        row = {"id": q["id"], "behavior": q["expected_behavior"], "status": r.get("status"), "refused": refused,
               "answer": r.get("answer", "")}
        if q["expected_behavior"] == "answer" and not refused:
            cited = [c["article_id"] if isinstance(c, dict) else c for c in r.get("citations", [])]
            j = judge(judge_fn, by_id, cited, r["answer"], q["key_facts"])
            claims = j.get("claims") or []
            row["faithfulness"] = (sum(c.get("verdict") == "entailed" for c in claims) / len(claims)) if claims else None
            cov = j.get("facts_covered") or []
            row["correctness"] = (sum(bool(x) for x in cov) / len(q["key_facts"])) if cov else None
            row["citation_ok"] = float(bool(set(cited) & set(q["relevant"])) and all(c in by_id for c in cited))
            row["hallucinated"] = float(row["faithfulness"] is not None and row["faithfulness"] < 1)
        rows.append(row)
        print(q["id"], q["expected_behavior"], "REFUSED" if refused else "answered", flush=True)

    def avg(rs, k):
        v = [x[k] for x in rs if x.get(k) is not None]
        return sum(v) / len(v) if v else None

    answered = [x for x in rows if x["behavior"] == "answer" and not x["refused"]]
    inscope = [x for x in rows if x["behavior"] == "answer"]
    oos = [x for x in rows if x["behavior"] == "refuse"]
    s = {"Faithfulness": avg(answered, "faithfulness"), "Answer correctness (key facts)": avg(answered, "correctness"),
         "Citation correctness": avg(answered, "citation_ok"), "Hallucination rate (answers with any unsupported claim)": avg(answered, "hallucinated"),
         "Correct refusal (out-of-scope)": (sum(x["refused"] for x in oos) / len(oos)) if oos else None,
         "False refusal (in-scope)": (sum(x["refused"] for x in inscope) / len(inscope)) if inscope else None}
    print()
    for k, v in s.items():
        print(f"  {k:55s} {'n/a' if v is None else f'{v:.2f}'}")
    Path(a.out).write_text(json.dumps({"summary": s, "rows": rows}, ensure_ascii=False, indent=1), encoding="utf-8")


if __name__ == "__main__":
    main()
