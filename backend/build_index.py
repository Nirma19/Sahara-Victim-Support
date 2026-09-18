import os
import re
import json
from dotenv import load_dotenv
from google import genai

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

for chunk in chunks:
    result = client.models.embed_content(
        model="models/gemini-embedding-001",
        contents=chunk["text"]
    )
    chunk["embedding"] = result.embeddings[0].values

with open("index.json", "w") as f:
    json.dump(chunks, f)

print(f"Saved {len(chunks)} embedded chunks to index.json")
