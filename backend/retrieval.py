import os
import json
import numpy as np
from dotenv import load_dotenv
from google import genai

load_dotenv()
client = genai.Client(api_key=os.environ["GEMINI_API_KEY"])

with open("index.json", "r") as f:
    CHUNKS = json.load(f)

def cosine_similarity(a, b):
    a, b = np.array(a), np.array(b)
    return np.dot(a, b) / (np.linalg.norm(a) * np.linalg.norm(b))

def retrieve(query, top_k=4):
    result = client.models.embed_content(
        model="models/gemini-embedding-001",
        contents=query
    )
    query_embedding = result.embeddings[0].values

    scored = []
    for chunk in CHUNKS:
        score = cosine_similarity(query_embedding, chunk["embedding"])
        scored.append((score, chunk))

    scored.sort(key=lambda x: x[0], reverse=True)
    top_chunks = [c for _, c in scored[:top_k]]
    return top_chunks
