"""Retrieval evaluation for the Egypt tax RAG assistant.

Runs every question in eval/golden_set.json through the project's retrieval
(no LLM and no API key needed) and reports Recall@k, Hit@k, MRR, NDCG@3,
expired-law handling and out-of-scope refusal.

Usage (from the project root):
    python eval/eval_retrieval.py                   # current system (dense)
    python eval/eval_retrieval.py --method dense --out eval/results_baseline.json
"""
from __future__ import annotations

import argparse
import json
import math
import os
import sys
from collections import defaultdict
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

import retrieve  # noqa: E402
import rag_config  # noqa: E402

GOLDEN = ROOT / "eval" / "golden_set.json"
POOL = 10  # how many active articles to rank so Recall@5 and MRR are meaningful


def _search(mode):
    def run(question, docs, emb, today):
        os.environ["RETRIEVAL_MODE"] = mode
        res = retrieve.retrieve(question, docs, emb, k=POOL, today=today)
        return _pack(res)
    return run


def _pack(res):
    return {
        "threshold": res.get("threshold", 0.35),
        "ranked": [(h["doc"]["id"], h["score"]) for h in res["active"]],
        "expired": (res["expired_better"]["doc"]["id"], res["expired_better"]["score"]) if res["expired_better"] else None,
        "upcoming": (res["upcoming_better"]["doc"]["id"], res["upcoming_better"]["score"]) if res["upcoming_better"] else None,
    }


# dense = the original system (baseline). hybrid = BM25 + dense (+ reranker when enabled) with RRF.
METHODS = {"dense": _search("dense"), "hybrid": _search("hybrid")}


def ndcg_at(ranked_ids, relevant, k=3):
    dcg = sum(1.0 / math.log2(i + 2) for i, d in enumerate(ranked_ids[:k]) if d in relevant)
    idcg = sum(1.0 / math.log2(i + 2) for i in range(min(len(relevant), k)))
    return dcg / idcg if idcg else 0.0


def recall_at(ranked_ids, relevant, k):
    return len(set(ranked_ids[:k]) & set(relevant)) / len(relevant)


def mrr(ranked_ids, relevant):
    for i, d in enumerate(ranked_ids):
        if d in relevant:
            return 1.0 / (i + 1)
    return 0.0


def calibrate(method="hybrid"):
    """Pick a relevance threshold from a SEPARATE set (eval/calibration_set.json), not the 52 reported questions."""
    docs = retrieve.load_articles()
    emb = retrieve.build_index(docs)
    cal = json.loads((ROOT / "eval" / "calibration_set.json").read_text(encoding="utf-8"))
    gold = [q for q in json.loads(GOLDEN.read_text(encoding="utf-8")) if q["expected_behavior"] == "answer"]
    inn, out = [], []
    for q in cal["in_scope"] + gold:
        today = date.fromisoformat(q["today"]) if q.get("today") else date.today()
        r = METHODS[method](q["question"], docs, emb, today)
        inn.append(r["ranked"][0][1] if r["ranked"] else 0.0)
    for q in cal["out_of_scope"]:
        r = METHODS[method](q, docs, emb, date.today())
        out.append(r["ranked"][0][1] if r["ranked"] else 0.0)
    best = None
    for t in sorted(set(inn + out)):
        # keep >=95% of in-scope questions, then refuse as many out-of-scope ones as possible
        keep = sum(x >= t for x in inn) / len(inn)
        ref = sum(x < t for x in out) / len(out)
        if keep >= 0.95 and (best is None or ref > best[1]):
            best = (t, ref, keep)
    print(f"in-scope top scores: min={min(inn):.3f} median={sorted(inn)[len(inn)//2]:.3f}")
    print(f"out-of-scope top scores: median={sorted(out)[len(out)//2]:.3f} max={max(out):.3f}")
    if best:
        print(f"\nSuggested RELEVANCE_THRESHOLD={best[0]:.3f}  (refuses {best[1]:.0%} out-of-scope, keeps {best[2]:.0%} in-scope)")
        print("Put it in .env, e.g.  RELEVANCE_THRESHOLD=%.3f" % best[0])


def evaluate(method="dense", out=None):
    docs = retrieve.load_articles()
    emb = retrieve.build_index(docs)
    search = METHODS[method]
    rows = []
    for q in json.loads(GOLDEN.read_text(encoding="utf-8")):
        today = date.fromisoformat(q["today"]) if q.get("today") else date.today()
        r = search(q["question"], docs, emb, today)
        ids = [d for d, _ in r["ranked"]]
        top = r["ranked"][0][1] if r["ranked"] else None
        row = {"id": q["id"], "category": q["category"], "difficulty": q["difficulty"], "question": q["question"],
               "behavior": q["expected_behavior"], "relevant": q["relevant"], "top3": r["ranked"][:3], "expired": r["expired"]}
        rel = set(q["relevant"])
        if q["expected_behavior"] == "answer":
            row.update(recall1=recall_at(ids, rel, 1), recall3=recall_at(ids, rel, 3), recall5=recall_at(ids, rel, 5),
                       hit3=float(bool(rel & set(ids[:3]))), mrr=mrr(ids, rel), ndcg3=ndcg_at(ids, rel, 3))
        elif q["expected_behavior"] == "expired_warning":
            # Passes when the system tells the user about the right expired article.
            row["expired_ok"] = float(bool(r["expired"] and r["expired"][0] in rel))
        else:  # refuse
            row["refused"] = float(top is None or top < r["threshold"])
            row["top_score"] = top
        row["top_score"] = top
        rows.append(row)

    def avg(rs, key):
        v = [x[key] for x in rs if key in x]
        return sum(v) / len(v) if v else None

    ans = [r for r in rows if r["behavior"] == "answer"]
    summary = {"method": method, "n_questions": len(rows), "n_answerable": len(ans)}
    for key, name in [("recall1", "Recall@1"), ("recall3", "Recall@3"), ("recall5", "Recall@5"),
                      ("hit3", "Hit@3"), ("mrr", "MRR"), ("ndcg3", "NDCG@3")]:
        summary[name] = avg(ans, key)
    summary["Expired-law warning rate"] = avg(rows, "expired_ok")
    summary["Out-of-scope refusal rate"] = avg(rows, "refused")

    by_cat = defaultdict(list)
    for r in ans:
        by_cat[r["category"]].append(r)
    summary["by_category"] = {c: {"n": len(v), "Hit@3": avg(v, "hit3"), "MRR": avg(v, "mrr")} for c, v in by_cat.items()}

    result = {"summary": summary, "questions": rows}
    if out:
        Path(out).write_text(json.dumps(result, ensure_ascii=False, indent=1), encoding="utf-8")
    return result


def show(result):
    s = result["summary"]
    print(f"\nMethod: {s['method']}   questions: {s['n_questions']} ({s['n_answerable']} answerable)\n")
    for k in ["Recall@1", "Recall@3", "Recall@5", "Hit@3", "MRR", "NDCG@3", "Expired-law warning rate", "Out-of-scope refusal rate"]:
        v = s[k]
        print(f"  {k:28s} {'n/a' if v is None else f'{v:.2f}'}")
    print("\n  By category (answerable):")
    for c, m in s["by_category"].items():
        print(f"    {c:20s} n={m['n']:2d}  Hit@3={m['Hit@3']:.2f}  MRR={m['MRR']:.2f}")
    print("\n  Failures:")
    for r in result["questions"]:
        bad = (r["behavior"] == "answer" and r["hit3"] < 1) or (r["behavior"] == "expired_warning" and not r["expired_ok"]) \
              or (r["behavior"] == "refuse" and not r["refused"])
        if bad:
            got = [d for d, _ in r["top3"]]
            print(f"    {r['id']} [{r['behavior']}] want={r['relevant']} got={got} top_score={r['top3'][0][1] if r['top3'] else None}")
            print(f"        {r['question']}")


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--method", default="dense", choices=list(METHODS))
    ap.add_argument("--out", default=None)
    ap.add_argument("--calibrate", action="store_true")
    a = ap.parse_args()
    if a.calibrate:
        sys.exit(calibrate(a.method if a.method != "dense" else "hybrid"))
    show(evaluate(a.method, a.out or str(ROOT / "eval" / f"results_{a.method}.json")))
