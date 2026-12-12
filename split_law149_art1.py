import json
import re
from pathlib import Path

ARTICLES_FILE = Path("data/articles.json")
ORIG_ID = "law-149-2026-art-1"
INTRO = "المادة الأولى من القانون رقم 149 لسنة 2026 بتعديل قانون الضريبة على القيمة المضافة رقم 67 لسنة 2016 تستبدل النص الآتي :\n\n"

docs = json.loads(ARTICLES_FILE.read_text(encoding="utf-8"))
orig = next((d for d in docs if d["id"] == ORIG_ID), None)
if orig is None:
    raise SystemExit("مادة 1 الأصلية مش موجودة (يمكن اتقسّمت قبل كده)")

parts = orig["text"].split("\n\nمادة (")[1:]
assert len(parts) == 4, f"المتوقع 4 أجزاء، لقيت {len(parts)}"

new_docs = []
for n, part in enumerate(parts, 1):
    body = "مادة (" + part
    label = re.match(r"مادة \((.*?)\)", body).group(1).strip()
    rec = dict(orig)
    rec["id"] = f"{ORIG_ID}-{n}"
    rec["article"] = f"مادة 1 - تعديل مادة {label}"
    rec["text"] = INTRO + body.strip()
    new_docs.append(rec)

docs = [d for d in docs if d["id"] != ORIG_ID]
docs.extend(new_docs)
ARTICLES_FILE.write_text(json.dumps(docs, ensure_ascii=False, indent=2), encoding="utf-8")
for d in new_docs:
    print(d["id"], "|", d["article"], "|", len(d["text"]), "حروف")
print("إجمالي المواد:", len(docs))
