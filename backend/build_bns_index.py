"""Creates data/bns_index.json: a meaning-based search index over the
official BNS sections. Run after build_bns.py:

    python build_bns_index.py

Progress is saved after every batch. If it stops because of a rate limit or
the daily limit, just run it again later: it continues where it stopped.
"""
import json
import os
import re
import sys
import time

from dotenv import load_dotenv
from google import genai
from google.genai import errors

load_dotenv()

SEC_PATH = os.path.join("data", "bns_sections.json")
PARTIAL_PATH = os.path.join("data", "bns_index_partial.json")
OUT_PATH = os.path.join("data", "bns_index.json")
BATCH = 10
TEXT_CHARS = 1200
TOKENS_PER_MINUTE = 18000  # stay safely under the free-tier limit

if not os.path.exists(SEC_PATH):
    sys.exit("data/bns_sections.json not found. Run build_bns.py first.")

client = genai.Client(api_key=os.environ["GEMINI_API_KEY"])
with open(SEC_PATH, encoding="utf-8") as f:
    sections = json.load(f)

done = {}
if os.path.exists(PARTIAL_PATH):
    with open(PARTIAL_PATH, encoding="utf-8") as f:
        for item in json.load(f):
            done[item["number"]] = item["embedding"]
if "--redo" in sys.argv:
    # python build_bns_index.py --redo 254   re-embeds just those sections
    for arg in sys.argv[sys.argv.index("--redo") + 1:]:
        if arg.isdigit():
            done.pop(int(arg), None)
todo = [s for s in sections if s["number"] not in done]
print(f"{len(done)} sections already done, {len(todo)} to do")


def save_partial():
    with open(PARTIAL_PATH, "w", encoding="utf-8") as f:
        json.dump([{"number": n, "embedding": v} for n, v in sorted(done.items())], f)


def wait_time(message, attempt):
    m = re.search(r"retry in ([0-9.]+)s", message)
    if m:
        return float(m.group(1)) + 2
    return [20, 40, 60, 60, 60, 60][min(attempt, 5)]


def embed_batch(texts):
    """Returns a list of vectors, the string 'DAILY' for a daily limit, or None."""
    for attempt in range(6):
        try:
            result = client.models.embed_content(model="models/gemini-embedding-001", contents=texts)
            return [list(e.values) for e in result.embeddings]
        except (errors.ServerError, errors.ClientError) as e:
            message = str(e)
            if "PerDay" in message or "per day" in message.lower():
                return "DAILY"
            wait = wait_time(message, attempt)
            print(f"  rate limit or server busy, waiting {wait:.0f}s (try {attempt + 1}/6)")
            time.sleep(wait)
    return None


for i in range(0, len(todo), BATCH):
    chunk = todo[i:i + BATCH]
    texts = [f"BNS section {s['number']}. {s['title']}. {s['chapter']}. {s['text'][:TEXT_CHARS]}" for s in chunk]
    vectors = embed_batch(texts)
    if vectors == "DAILY":
        save_partial()
        sys.exit("Daily embedding limit reached. Progress is saved. Run this again tomorrow, or turn on billing.")
    if vectors is None:
        save_partial()
        sys.exit("Still rate limited. Progress is saved. Wait a few minutes and run this again.")
    if len(vectors) != len(chunk):
        save_partial()
        sys.exit("The embedding service returned a different number of vectors than expected.")
    for s, v in zip(chunk, vectors):
        done[s["number"]] = [round(x, 5) for x in v]
    save_partial()
    print(f"  embedded {len(done)} / {len(sections)}")
    estimated_tokens = sum(len(t) for t in texts) / 4
    time.sleep(max(2.0, estimated_tokens / TOKENS_PER_MINUTE * 60))

items = [{"number": s["number"], "embedding": done[s["number"]]} for s in sections if s["number"] in done]
with open(OUT_PATH, "w", encoding="utf-8") as f:
    json.dump(items, f)
print(f"Saved {len(items)} section vectors to {OUT_PATH}")
