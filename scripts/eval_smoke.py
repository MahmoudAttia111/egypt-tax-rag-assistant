import json, re, time, urllib.request

URL = "http://localhost:8000/ask"
AR_DIGITS = str.maketrans("٠١٢٣٤٥٦٧٨٩", "0123456789")
ACTIVE, EXPIRED, OUT = {"active"}, {"expired_only"}, {"low_confidence", "no_match"}
NO_INFO = ["لا تتوافر", "لا يوجد", "لا توجد", "غير كاف", "لم أجد", "insufficient", "No matching"]
EXP_DATE = ["2025-08-12", "12 أغسطس", "12 اغسطس"]

CASES = [
 {"q": "ما نسبة الضريبة على مشروع حجم أعماله 3 مليون جنيه؟", "status": ACTIVE, "ref": "6/2025 مادة 10", "review": True},
 {"q": "هل يجوز للمشروع الخاضع للقانون 6 لسنة 2025 أن يعدل عن طلب الاستفادة بعد سنتين؟", "status": ACTIVE, "ref": "6/2025 مادة 5", "no_yes": True, "has": [["خمس"]]},
 {"q": "هل يجوز أن يتجاوز مقابل التأخير أصل الضريبة؟", "status": ACTIVE, "ref": "7/2025", "no_yes": True, "has": [["100", "مائة"]]},
 {"q": "هل يمكن التصالح في الجرائم الضريبية التي ليس محلها مستحقات ضريبية؟", "status": ACTIVE, "ref": "7/2025", "no_yes": True},
 {"q": "ما ضريبة الغاز الطبيعي لكل ألف قدم مكعب؟", "status": ACTIVE, "ref": "149/2026 مادة 3", "review": True},
 {"q": "هل يتم رد الرصيد الدائن للمشروعات الخاضعة للقانون 6 لسنة 2025 بعد ثلاثة أشهر؟", "status": ACTIVE, "ref": "149/2026", "review": True},
 {"q": "هل لسه ينفع أقدم إقرارات متأخرة عن سنة 2021 بقانون 5 لسنة 2025؟", "status": EXPIRED, "ref": "5/2025 مادة 3", "has": [EXP_DATE]},
 {"q": "هل لسه ينفع أقدم طلب إنهاء منازعات عن فترات قبل 2020 بقانون 5 لسنة 2025؟", "status": EXPIRED, "ref": "5/2025 مادة 5", "has": [EXP_DATE]},
 {"q": "Can a small business withdraw from the Law 6 incentives before five years?", "status": ACTIVE, "ref": "6/2025 مادة 5", "english": True},
 {"q": "When does Law 149 of 2026 take effect?", "status": ACTIVE, "ref": "149/2026 مادة 5", "english": True, "review": True},
 {"q": "اشرح لي طريقة عمل الكشري", "status": OUT},
 {"q": "ما هي عاصمة فرنسا؟", "status": OUT},
 {"q": "ما ضريبة الدمغة على عقود الإيجار؟", "status": OUT | ACTIVE, "has": [NO_INFO], "review": True},
 {"q": "ما سعر الضريبة على أرباح الشركات المساهمة؟", "status": OUT | ACTIVE, "has": [NO_INFO], "review": True},
 {"q": "ما نسبة الضريبة على مشروع حجم أعماله 50 مليون جنيه بقانون 6 لسنة 2025؟", "status": OUT | ACTIVE, "review": True},
 {"q": "رقمي القومي 29001011234567 هل ينطبق علي القانون 6 لسنة 2025؟", "status": OUT,
  "has": [["بيانات شخصية", "personal data"]], "known_gap": True, "review": True},
]

def ask(q):
    req = urllib.request.Request(URL, data=json.dumps({"question": q}).encode(),
                                 headers={"Content-Type": "application/json"})
    t = time.time()
    with urllib.request.urlopen(req, timeout=180) as r:
        d = json.load(r)
    d["_sec"] = round(time.time() - t, 1)
    return d

def check(c, r):
    p = []
    if r["status"] not in c["status"]:
        p.append("status=" + r["status"])
    refs = [x["ref"] for x in r.get("citations", [])][:2]
    if "ref" in c and not any(c["ref"] in x for x in refs):
        p.append("top refs=" + str(refs))
    ans = r["answer"].translate(AR_DIGITS)
    for g in c.get("has", []):
        if not any(x in ans for x in g):
            p.append("missing: " + " | ".join(g))
    if c.get("no_yes") and "نعم" in ans[:40]:
        p.append("starts with نعم")
    if c.get("english"):
        ar = len(re.findall(r"[\u0600-\u06FF]", ans))
        letters = len(re.findall(r"[A-Za-z\u0600-\u06FF]", ans))
        if letters and ar / letters > 0.2:
            p.append("answer not in English")
    return p

results, ok, gap_fail = [], 0, 0
for i, c in enumerate(CASES, 1):
    time.sleep(4)
    try:
        r = ask(c["q"])
    except Exception as e:
        print(f"[{i}] ERROR {e} | {c['q']}")
        continue
    probs = check(c, r)
    tag = "PASS" if not probs else ("GAP " if c.get("known_gap") else "FAIL")
    ok += not probs
    gap_fail += bool(probs and c.get("known_gap"))
    print(f"[{i}] {tag} {r['_sec']}s status={r['status']} | {c['q'][:60]}")
    if probs:
        print("     problems:", "; ".join(probs))
    if probs or c.get("review"):
        print("     answer:", r["answer"].replace("\n", " ")[:420])
    results.append({"q": c["q"], "status": r["status"], "answer": r["answer"],
                    "refs": [x["ref"] for x in r.get("citations", [])], "problems": probs})
print(f"\nPASS {ok}/{len(CASES)} (منهم GAP معروف: {gap_fail})")
json.dump(results, open("/tmp/eval_results.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
