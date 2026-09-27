import os
import re
import json
import time
from dotenv import load_dotenv
from google import genai
from google.genai import errors

load_dotenv()
client = genai.Client(api_key=os.environ["GEMINI_API_KEY"])

KB_DIR = "../knowledge-base"
chunks = []

for filename in os.listdir(KB_DIR):
    if not filename.endswith(".md"):
        continue
    with open(os.path.join(KB_DIR, filename), "r", encoding="utf-8") as f:
        content = f.read()
    body = re.sub(r"^---.*?---", "", content, flags=re.DOTALL)
    sections = re.split(r"\n## ", body)
    for section in sections:
        section = section.strip()
        if len(section) > 20:
            chunks.append({"source": filename, "text": section})

print(f"Found {len(chunks)} chunks. Embedding...")

def embed_with_retry(text):
    for attempt in range(3):
        try:
            result = client.models.embed_content(
                model="models/gemini-embedding-001",
                contents=text
            )
            return result.embeddings[0].values
        except (errors.ServerError, errors.ClientError) as e:
            print(f"  Retry {attempt+1}/3 due to: {e}")
            if attempt < 2:
                time.sleep(5)
            else:
                raise

failed_count = 0
for i, chunk in enumerate(chunks):
    try:
        chunk["embedding"] = embed_with_retry(chunk["text"])
        print(f"  [{i+1}/{len(chunks)}] embedded ({chunk['source']})")
    except Exception as e:
        print(f"  [{i+1}/{len(chunks)}] FAILED permanently, skipping: {e}")
        chunk["embedding"] = None
        failed_count += 1

# Only keep chunks that actually got embedded successfully
chunks = [c for c in chunks if c["embedding"] is not None]

with open("index.json", "w") as f:
    json.dump(chunks, f)

print(f"Saved {len(chunks)} embedded chunks to index.json ({failed_count} failed permanently and were skipped)")
