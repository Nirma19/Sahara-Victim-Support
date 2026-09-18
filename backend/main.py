import os
import time
from dotenv import load_dotenv
from fastapi import FastAPI, File, UploadFile, Form
from pydantic import BaseModel
from google import genai
from google.genai import errors, types
from retrieval import retrieve

load_dotenv()
client = genai.Client(api_key=os.environ["GEMINI_API_KEY"])

app = FastAPI()

class ChatRequest(BaseModel):
    message: str

def grounded_reply(query_text):
    """Shared logic: retrieve context, build prompt, call Gemini with retries."""
    top_chunks = retrieve(query_text)
    context = "\n\n".join(f"[Source: {c['source']}]\n{c['text']}" for c in top_chunks)

    prompt = f"""You are a support assistant. Answer ONLY using the context below.
If the context doesn't contain relevant information, say you don't have
verified information on that specific topic rather than guessing.

Context:
{context}

User question: {query_text}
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

@app.get("/ping")
def ping():
    return {"status": "ok"}

@app.post("/api/chat")
def chat(request: ChatRequest):
    return grounded_reply(request.message)

@app.post("/api/chat-with-image")
async def chat_with_image(file: UploadFile = File(...), message: str = Form("")):
    image_bytes = await file.read()

    safety_check = client.models.generate_content(
        model="gemini-flash-latest",
        contents=[
            types.Part.from_bytes(data=image_bytes, mime_type=file.content_type),
            "If this image involves a minor in any sexual or exploitative context, "
            "respond with exactly: UNSAFE_CONTENT. Otherwise, describe in one sentence "
            "what type of evidence this shows (e.g. threatening message screenshot, "
            "injury photo, damaged property, fraudulent transaction screenshot)."
        ]
    )
    description = safety_check.text.strip()

    if "UNSAFE_CONTENT" in description:
        return {
            "reply": "This platform can't process this image. If it involves content "
                     "showing the exploitation of a minor, please report it directly "
                     "at cybercrime.gov.in, which has a dedicated channel for this."
        }

    query_text = f"{description}. {message}".strip()
    result = grounded_reply(query_text)
    result["detected"] = description
    return result

@app.post("/api/chat-with-audio")
async def chat_with_audio(file: UploadFile = File(...)):
    audio_bytes = await file.read()

    transcription = client.models.generate_content(
        model="gemini-flash-latest",
        contents=[
            types.Part.from_bytes(data=audio_bytes, mime_type=file.content_type),
            "Transcribe this audio exactly, with no extra commentary."
        ]
    )
    transcript = transcription.text.strip()

    result = grounded_reply(transcript)
    result["transcript"] = transcript
    return result
