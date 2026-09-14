import os
import time
from dotenv import load_dotenv
from google import genai
from google.genai import errors

load_dotenv()
client = genai.Client(api_key=os.environ["GEMINI_API_KEY"])

for attempt in range(3):
    try:
        response = client.models.generate_content(
            model="gemini-flash-latest",
            contents="Say hello in one short sentence."
        )
        print(response.text)
        break
    except errors.ServerError:
        print(f"Server busy, retrying in 5 seconds... (attempt {attempt+1})")
        time.sleep(5)
