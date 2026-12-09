import json
import re
import subprocess
import unicodedata
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent
RAW_DIR = BASE_DIR / "data" / "raw"
OUT_FILE = BASE_DIR / "data" / "articles.json"

LAWS = [
    {
        "file": "law_5_2025.pdf",
        "id": "law-5-2025",
        "title": "قانون رقم 5 لسنة 2025 في شأن تسوية أوضاع بعض الممولين والمكلفين",
        "number": "5/2025",
        "source_url": "https://portal.eta.gov.eg/sites/default/files/2025-02/law_no.5.of_.2025.pdf",
        "effective_from": "2025-02-13",
        "effective_to": None,
        "effective_note": "مادة 11: العمل من اليوم التالي لتاريخ النشر",
        "amends": None,
        "repeals": None,
        "applies_to": ["all"],
    },
    {
        "file": "law_6_2025.pdf",
        "id": "law-6-2025",
        "title": "قانون رقم 6 لسنة 2025 بشأن بعض الحوافز والتيسيرات الضريبية للمشروعات التي لا يتجاوز حجم أعمالها السنوي عشرين مليون جنيه",
        "number": "6/2025",
        "source_url": "https://fra.gov.eg/wp-content/uploads/2025/05/alamiria_2025_6.pdf",
        "effective_from": "2025-03-01",
        "effective_to": None,
        "effective_note": "مادة 16: العمل من أول الشهر التالي لتاريخ النشر",
        "amends": None,
        "repeals": None,
        "applies_to": ["small"],
    },
]

# مهل اتاخدت يدوي من نص القانون، مش كل مادة ليها effective_to
ARTICLE_OVERRIDES = {
    ("law-5-2025", "2"): {"effective_to": "2025-05-13", "deadline_note": "3 أشهر تسجيل، قابلة للمد"},
    ("law-5-2025", "3"): {"effective_to": "2025-08-13", "deadline_note": "6 أشهر إقرارات، قابلة للمد"},
    ("law-5-2025", "4"): {"effective_to": "2025-05-13", "deadline_note": "3 أشهر، قابلة للمد"},
    ("law-5-2025", "5"): {"effective_to": "2025-05-13", "deadline_note": "3 أشهر، قابلة للمد"},
    ("law-5-2025", "6"): {"effective_to": "2025-05-13", "deadline_note": "3 أشهر إنهاء منازعة، قابلة للمد"},
    ("law-5-2025", "7"): {"effective_to": "2025-08-13", "deadline_note": "6 أشهر سداد، قابلة للمد"},
}

DIGITS = str.maketrans("٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹", "01234567890123456789")
LETTERS = str.maketrans({"ی": "ي", "ک": "ك"})
DIACRITICS = re.compile(r"[\u064B-\u0652]")
BIDI_RE = re.compile(r"[\u200e\u200f\u202a-\u202e\u2066-\u2069\ue000-\uf8ff]")
HEADER_RE = re.compile(r"^.*الجريدة الرسمية.*العدد.*$", re.MULTILINE)
PAGE_NUM_RE = re.compile(r"^\s*\d{1,3}\s*$", re.MULTILINE)
LIST_MARK_RE = re.compile(r"^\s*-\s*(\d+)", re.MULTILINE)
CHAPTER_RE = re.compile(
    r"\n\s*الفصل\s+(?:الأول|الثاني|الثالث|الرابع|الخامس|السادس|السابع|الثامن|التاسع|العاشر)\b.*",
    re.DOTALL,
)
SEAL_RE = re.compile(r"\n?\s*يبصم هذا القانون.*", re.DOTALL)

# بعض الفقرات طلعت متقطعة من الـ pdf extraction، دول تصحيحات يدوية بعد المراجعة
MANUAL_FIXES = [
    (r"أخير\s+ل الت\s+ستحقة ومقاب\s+ضريبة الم\s+داد ال\s+ف س\s+ول أو المكل\s+ون للمم\s+ويك",
     "ويكون للممول أو المكلف سداد الضريبة المستحقة ومقابل التأخير"),
    (r"ة ،\s+سابات منتظم\s+اتر وح\s+ى دف\s+اء عل\s+ل 2020/1/1 بن\s+ة قب\s+ضريبية المنتهي\s+ال(?=\s)",
     "الضريبية المنتهية قبل 2020/1/1 بناء على دفاتر وحسابات منتظمة،"),
    (r"دة\s*\n(بهذا القانون بتصرف عقارى، أو تصرف فى أوراق مالية غير مقي)",
     r"\1دة"),
]


def _reverse_list(m):
    nums = [m.group(1)] + re.findall(r"\d+", m.group(2))
    return "(" + " ، ".join(reversed(nums)) + ")"


def clean(text):
    text = unicodedata.normalize("NFKC", text)
    text = BIDI_RE.sub("", text)
    text = text.translate(LETTERS).translate(DIGITS)
    text = text.replace("\u0640", "")
    text = DIACRITICS.sub("", text)
    text = HEADER_RE.sub("", text)
    text = PAGE_NUM_RE.sub("", text)
    text = LIST_MARK_RE.sub(r"\1-", text)
    text = re.sub(r"[ \t]+", " ", text)
    text = re.sub(r"\)[ \t]*\([ \t]*([٪%]?\d[\d.,]*)[ \t]*", r"(\1) ", text)
    text = re.sub(r"\)[ \t]*([.،])[ \t]*\([ \t]*([٪%]?\d[\d.,]*)[ \t]*", r"(\2)\1 ", text)
    text = re.sub(r"\)[ \t]*([أبجده])[ \t]*\([ \t]*", r"(\1) ", text)
    text = re.sub(r"^[ \t]*(\([٪%][\d.,]+\))[ \t]*-(\d+)[ \t]*", r"\2- \1 ", text, flags=re.MULTILINE)
    text = re.sub(r"(?<=\d)(?=[\u0621-\u064A])", " ", text)
    text = re.sub(r"[ \t]*،(?=\S)", "، ", text)
    text = re.sub(r"لسنة\s*،\s*(\d{4})", r"لسنة \1،", text)
    text = re.sub(r"(?<=[\u0621-\u064A]) ا(?![\u0621-\u064A])", "ا", text)
    text = re.sub(r"^(\d+-)(?=\S)", r"\1 ", text, flags=re.MULTILINE)
    text = re.sub(r"\((\d+)\)((?:\s*،\s*\d+)+)", _reverse_list, text)
    for pattern, replacement in MANUAL_FIXES:
        text = re.sub(pattern, replacement, text)
    text = re.sub(r"\n\s*\n", "\n", text)
    return text.strip()


def extract_pdfplumber(path):
    import pdfplumber
    with pdfplumber.open(path) as pdf:
        return "\n".join((p.extract_text() or "") for p in pdf.pages)


def extract_text(path):
    try:
        text = subprocess.run(["pdftotext", str(path), "-"], capture_output=True, text=True, check=True).stdout
    except (FileNotFoundError, subprocess.CalledProcessError):
        print(f"  pdftotext فشل مع {path.name}, هستخدم pdfplumber بدل منه")
        text = extract_pdfplumber(path)
    if len(text.strip()) < 200:
        print(f"  {path.name}: النص قصير أوي, يمكن سكان مش نص")
    return text


ARTICLE_RE = re.compile(
    r"^\s*(?:ال)?مادة\s*[()\s]*(\d+(?:\s*مكرر[اً]*(?:\s*[()]*[\u0621-\u064A0-9]+[()]*)?)?)[()\s]*$",
    re.MULTILINE,
)


def split_articles(text):
    matches = list(ARTICLE_RE.finditer(text))
    out = []
    for i, m in enumerate(matches):
        end = matches[i + 1].start() if i + 1 < len(matches) else len(text)
        body = text[m.end():end]
        body = CHAPTER_RE.sub("", body)
        body = SEAL_RE.sub("", body).strip()
        number = re.sub(r"\s+", " ", m.group(1)).strip()
        if body:
            out.append((number, body))
    return out


def suspicious_fragments(body):
    run = 0
    for line in body.split("\n"):
        if re.fullmatch(r"[\u0621-\u064A]{1,3}", line.strip()):
            return True
        run = run + 1 if 0 < len(line.strip()) < 15 else 0
        if run >= 4:
            return True
    return False


def check_sequence(numbers):
    plain = [int(n) for n in numbers if n.isdigit()]
    problems = []
    if plain != list(range(1, len(plain) + 1)):
        missing = sorted(set(range(1, max(plain, default=0) + 1)) - set(plain))
        dup = sorted({n for n in plain if plain.count(n) > 1})
        if missing:
            problems.append(f"مواد ناقصة: {missing}")
        if dup:
            problems.append(f"مواد مكررة: {dup}")
        if not missing and not dup:
            problems.append(f"ترتيب مش متتالي: {plain}")
    return problems


def effective_hints(text):
    flat = re.sub(r"\s+", " ", text)
    return re.findall(r"[^.]{0,80}يعمل به[^.]{0,80}", flat)


def process_law(law):
    path = RAW_DIR / law["file"]
    if not path.exists():
        print(f"مش لاقي {path}")
        return []

    print(f"- {path.name}")
    text = clean(extract_text(path))
    arts = split_articles(text)
    print(f"  {len(arts)} مادة")

    for number, body in arts:
        if suspicious_fragments(body):
            print(f"  مادة {number} فيها أجزاء متفككة، راجعها")
    for p in check_sequence([n for n, _ in arts]):
        print(f"  {p}")
    for h in effective_hints(text):
        print(f"  راجع تاريخ العمل: ...{h.strip()}...")

    records = []
    for number, body in arts:
        rec = {
            "id": f'{law["id"]}-art-{number.replace(" ", "")}',
            "law_id": law["id"],
            "title": law["title"],
            "number": law["number"],
            "article": f"مادة {number}",
            "text": body,
            "effective_from": law["effective_from"],
            "effective_to": law["effective_to"],
            "effective_note": law["effective_note"],
            "deadline_note": None,
            "amends": law["amends"],
            "repeals": law["repeals"],
            "applies_to": law["applies_to"],
            "source_url": law["source_url"],
        }
        rec.update(ARTICLE_OVERRIDES.get((law["id"], number), {}))
        records.append(rec)
    return records


def main():
    OUT_FILE.parent.mkdir(parents=True, exist_ok=True)
    RAW_DIR.mkdir(parents=True, exist_ok=True)
    all_records = []
    for law in LAWS:
        all_records.extend(process_law(law))
    OUT_FILE.write_text(json.dumps(all_records, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"\n{len(all_records)} مادة اتحفظت في {OUT_FILE}")


if __name__ == "__main__":
    main()
