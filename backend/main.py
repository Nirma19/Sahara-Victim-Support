import os
import time
from dotenv import load_dotenv
from fastapi import FastAPI
from pydantic import BaseModel
from google import genai
from google.genai import errors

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
    for attempt in range(3):
        try:
            response = client.models.generate_content(
                model="gemini-flash-latest",
                contents=request.message
            )
            return {"reply": response.text}
        except errors.ServerError:
            if attempt < 2:
                time.sleep(3)
            else:
                return {"error": "The AI service is busy right now. Please try again in a moment."}
