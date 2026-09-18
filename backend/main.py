import os
import time
from dotenv import load_dotenv
from fastapi import FastAPI
from pydantic import BaseModel
from google import genai
from google.genai import errors
from retrieval import retrieve

load_dotenv()
client = genai.Client(api_key=os.environ["GEMINI_API_KEY"])

app = FastAPI()

class ChatRequest(BaseModel):
    message: str

@app.get("/ping")
def ping():
    return {"status": "ok"}

@app.post("/api/chat")
def chat(request: ChatRequest):
    top_chunks = retrieve(request.message)
    context = "\n\n".join(f"[Source: {c['source']}]\n{c['text']}" for c in top_chunks)

    prompt = f"""You are a support assistant. Answer ONLY using the context below.
If the context doesn't contain relevant information, say you don't have
verified information on that specific topic rather than guessing.

Context:
{context}

User question: {request.message}
"""

    for attempt in range(3):
        try:
            response = client.models.generate_content(
                model="gemini-flash-latest",
                contents=prompt
            )
            return {"reply": response.text, "sources": [c["source"] for c in top_chunks]}
        except errors.ServerError:
            if attempt < 2:
                time.sleep(3)
            else:
                return {"error": "The AI service is busy right now. Please try again in a moment."}
