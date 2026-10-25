"""Builds the official-text section list (data/bns_sections.json) for the
Police FIR Section Advisor, then checks that the parse looks right.

Before running:
  1. In your browser, download the ENGLISH text of the Bharatiya Nyaya
     Sanhita, 2023 from an official site (indiacode.nic.in or mha.gov.in).
  2. Save it as   backend/data/bns.pdf
  3. pip install pypdf

Run from the backend folder:
  python build_bns.py                     (normal run)
  python build_bns.py --engine pymupdf    (use the PyMuPDF reader: pip install pymupdf)
  python build_bns.py --head              (shows how the PDF text starts)
  python build_bns.py --probe 63          (shows the raw text around section 63)
The cleaned text is always saved to data/bns_text_debug.txt so you can open it.
"""
import json
import os
import re
import sys

sys.stdout.reconfigure(encoding="utf-8", errors="replace")

PDF_PATH = os.path.join("data", "bns.pdf")
OUT_PATH = os.path.join("data", "bns_sections.json")
DEBUG_PATH = os.path.join("data", "bns_text_debug.txt")
EXPECTED = 358
SPOT_CHECK = [63, 78, 79, 255, 303, 318, 351]

engine = "pypdf"
if "--engine" in sys.argv:
    try:
        engine = sys.argv[sys.argv.index("--engine") + 1]
    except IndexError:
        sys.exit("Use:  --engine pypdf   or   --engine pymupdf")

if not os.path.exists(PDF_PATH):
    sys.exit(f"{PDF_PATH} not found. Download the official English PDF and save it there.")

# ---- read the PDF ----
if engine == "pymupdf":
    try:
        import fitz  # PyMuPDF
    except ImportError:
        sys.exit("Install PyMuPDF first:   pip install pymupdf")
    doc = fitz.open(PDF_PATH)
    page_texts = [page.get_text() for page in doc]
else:
    try:
        from pypdf import PdfReader
    except ImportError:
        sys.exit("Install the PDF reader first:   pip install pypdf")
    reader = PdfReader(PDF_PATH)
    page_texts = [(page.extract_text() or "") for page in reader.pages]

raw = "\n".join(page_texts)
print(f"Reader: {engine}   Pages read: {len(page_texts)}   Characters: {len(raw)}")
if len(raw) < 50000:
    sys.exit("Very little text was found. The PDF may be a scan. Download a text-based PDF instead.")

# ---- clean running headers and page numbers ----
NOISE = re.compile(
    r"^\s*(\d{1,3}|THE BHARATIYA NYAYA SANHITA,?\s*2023|\[?PART II.*|SEC\.?\s*\d+\]?)\s*$",
    re.IGNORECASE,
)
lines = [ln.rstrip() for ln in raw.splitlines()]
lines = [ln for ln in lines if ln.strip() and not NOISE.match(ln)]
text = "\n".join(lines)

os.makedirs("data", exist_ok=True)
with open(DEBUG_PATH, "w", encoding="utf-8") as dbg:
    dbg.write(text)

the_count = len(re.findall(r"\bthe\b", text, re.IGNORECASE))
print(f"The word 'the' appears {the_count} times")
if the_count < 1500:
    print("WARNING: very few 'the' found, so words may be glued together.")
    print("         Try:  pip install pymupdf   then   python build_bns.py --engine pymupdf")


# ---- where does section 1 start? (several ways, first one that works) ----
def find_body_start(t):
    m1 = re.search(r"This\s*Sanhita\s*may\s*be\s*called", t)
    if m1:
        return max(0, m1.start() - 200), "the phrase 'This Sanhita may be called'"
    m2 = re.search(r"(?m)^[ \t]*1\.[ \t]*\(1\)", t)
    if m2:
        return max(0, m2.start() - 5), "a line starting '1. (1)'"
    chapter_one = list(re.finditer(r"(?m)^[ \t]*CHAPTER[ \t]+I[ \t]*$", t))
    if len(chapter_one) >= 2:
        return chapter_one[1].start(), "the second 'CHAPTER I' heading"
    return None, None


search_from, how = find_body_start(text)

if (len(sys.argv) >= 2 and sys.argv[1] == "--head") or search_from is None:
    if search_from is None:
        print("\nCould not find where section 1 starts. Diagnostics:")
        print("  occurrences of 'Sanhita':", len(re.findall(r"Sanhita", text)))
        print("  occurrences of 'CHAPTER':", len(re.findall(r"CHAPTER", text)))
        print("  occurrences of 'called':", len(re.findall(r"called", text)))
        for mm in list(re.finditer(r"called", text))[:3]:
            print("  context:", repr(text[max(0, mm.start() - 80): mm.start() + 80]))
    print("\n----- START OF TEXT -----")
    print(text[:1500])
    if search_from is not None:
        print("\n----- AROUND SECTION 1 -----")
        print(text[search_from: search_from + 1500])
    print(f"\nThe cleaned text was also saved to {DEBUG_PATH}")
    sys.exit()

print(f"Section 1 located using: {how}")

# ---- find each section start, in order ----
positions = {}
missing = []
pos = search_from
misses_in_a_row = 0
for n in range(1, 400):
    found = re.compile(rf"(?m)^[ \t]*{n}\.[ \t]*[\u2014\u2013\-]?[ \t]*(?=[A-Za-z(\u201c])").search(text, pos)
    if found:
        positions[n] = found.start()
        pos = found.end()
        misses_in_a_row = 0
    else:
        missing.append(n)
        misses_in_a_row += 1
        if n > 300 and misses_in_a_row >= 6:
            break
last_found = max(positions) if positions else 0
missing = [n for n in missing if n < last_found]

# ---- try to recover sections whose number is not at the start of a line ----
recovered = []
for n in list(missing):
    earlier = [k for k in positions if k < n]
    later = [k for k in positions if k > n]
    if not earlier or not later:
        continue
    lo, hi = positions[max(earlier)], positions[min(later)]
    span = text[lo:hi]
    loose = re.compile(rf"(?<!\d){n}\.[ \t]*[\u2014\u2013\-]?[ \t]*(?=[A-Z(\u201c])")
    for lm in loose.finditer(span, 30):
        positions[n] = lo + lm.start()
        recovered.append(n)
        break
missing = [n for n in missing if n not in positions]
if recovered:
    print(f"Recovered with a looser search: {recovered}")
    SPOT_CHECK.extend(recovered)

if len(sys.argv) >= 3 and sys.argv[1] == "--probe":
    n = int(sys.argv[2])
    p = positions.get(n)
    if p is None:
        print(f"Section {n} was not found.")
    else:
        print(text[max(0, p - 400): p + 1200])
    sys.exit()

# ---- titles from the 'Arrangement of Sections' list ----
arr_text = text[:search_from]
cut = arr_text.find("An Act to")
if cut > 0:
    arr_text = arr_text[:cut]
titles = {}
current = None
for ln in arr_text.splitlines():
    s = ln.strip()
    t = re.match(r"^(\d{1,3})\.[ \t]*([^\d\s].*)$", s)
    bare = re.match(r"^(\d{1,3})\.$", s)
    if t:
        current = int(t.group(1))
        titles[current] = t.group(2).strip()
    elif bare:
        current = int(bare.group(1))
        titles[current] = ""
    elif current is not None and not re.match(r"^(CHAPTER\b|Of\s)", s) and not s.isupper():
        titles[current] += " " + s
    else:
        current = None
titles = {k: re.sub(r"\s+", " ", v).strip().rstrip(".") for k, v in titles.items()}

# ---- chapters ----
chapter_marks = []
for cm in re.finditer(r"(?m)^[ \t]*CHAPTER[ \t]+([IVXLC]+)\b[ \t]*(.*)$", text):
    if cm.start() < search_from:
        continue
    title_line = cm.group(2).strip()
    if not title_line:
        rest = text[cm.end():].lstrip("\n")
        title_line = rest.split("\n", 1)[0].strip()
    chapter_marks.append((cm.start(), cm.group(1), title_line))


def chapter_for(position):
    label = ""
    for p, roman, title in chapter_marks:
        if p < position:
            label = f"Chapter {roman}: {title}".strip().rstrip(":")
        else:
            break
    return label


def norm(s):
    return re.sub(r"[^a-z0-9]+", " ", s.lower()).strip()


def clean_tail(sec_lines, next_title):
    """Remove the next chapter header, or the next section's heading,
    when it got attached to the end of this section."""
    nt = norm(next_title)
    changed = True
    while sec_lines and changed:
        changed = False
        last = sec_lines[-1].strip()
        if (re.match(r"^CHAPTER\b", last)
                or (last.isupper() and len(last) > 3 and not last.startswith("("))
                or (re.match(r"^Of\s", last) and len(last) < 120)):
            sec_lines.pop()
            changed = True
            continue
        if nt:
            for k in (1, 2, 3):
                if len(sec_lines) > k and norm(" ".join(sec_lines[-k:])) == nt:
                    del sec_lines[-k:]
                    changed = True
                    break
    return sec_lines


# ---- build the section list ----
nums = sorted(positions)
sections = []
for i, n in enumerate(nums):
    start = positions[n]
    end = positions[nums[i + 1]] if i + 1 < len(nums) else len(text)
    sec_lines = text[start:end].strip().splitlines()
    next_title = titles.get(nums[i + 1], "") if i + 1 < len(nums) else ""
    sec_lines = clean_tail(sec_lines, next_title)
    sections.append({
        "number": n,
        "title": titles.get(n, ""),
        "chapter": chapter_for(start),
        "text": "\n".join(sec_lines).strip(),
    })

with open(OUT_PATH, "w", encoding="utf-8") as f:
    json.dump(sections, f, ensure_ascii=False, indent=1)

# ---- self-check ----
by_num = {s["number"]: s for s in sections}
print(f"\nSections found: {len(sections)} (expected about {EXPECTED})")
print(f"Missing numbers below {last_found}: {missing[:30] if missing else 'none'}")
print(f"Sections without a title: {[s['number'] for s in sections if not s['title']][:30] or 'none'}")
print(f"Chapters found: {len(chapter_marks)}")
shortest = sorted(sections, key=lambda s: len(s["text"]))[:3]
print("Shortest 3 sections (number, characters):", [(s["number"], len(s["text"])) for s in shortest])
print(f"\nSaved to {OUT_PATH}\n")
print("---- SPOT CHECKS: compare these with the PDF ----")
for n in SPOT_CHECK:
    s = by_num.get(n)
    if not s:
        print(f"[{n}] NOT FOUND")
        continue
    flat = " ".join(s["text"].split())
    print(f"[{n}] {s['title']!r} | {s['chapter']}")
    print("   starts:", flat[:220])
    print("   ends:  ", flat[-140:])
ok = len(sections) >= 350 and all(n in by_num for n in SPOT_CHECK)
print("\nRESULT:", "LOOKS GOOD" if ok else "CHECK THE PARSE - send me this whole output")
