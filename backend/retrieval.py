import os
import json
import time
import numpy as np
from dotenv import load_dotenv
from google import genai
from google.genai import errors

load_dotenv()
client = genai.Client(api_key=os.environ["GEMINI_API_KEY"])

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
INDEX_PATH = os.path.join(BASE_DIR, "index.json")

with open(INDEX_PATH, "r", encoding="utf-8") as f:
    CHUNKS = json.load(f)

def cosine_similarity(a, b):
    a, b = np.array(a), np.array(b)
    return np.dot(a, b) / (np.linalg.norm(a) * np.linalg.norm(b))

def embed_with_retry(text):
    for attempt in range(3):
        try:
            result = client.models.embed_content(
                model="models/gemini-embedding-001",
                contents=text
            )
            return result.embeddings[0].values
        except (errors.ServerError, errors.ClientError) as e:
            if attempt < 2:
                time.sleep(3)
            else:
                raise

def retrieve(query, top_k=4):
    query_embedding = embed_with_retry(query)

    scored = []
    for chunk in CHUNKS:
        score = cosine_similarity(query_embedding, chunk["embedding"])
        scored.append((score, chunk))

    scored.sort(key=lambda x: x[0], reverse=True)
    top_chunks = [c for _, c in scored[:top_k]]
    return top_chunks
