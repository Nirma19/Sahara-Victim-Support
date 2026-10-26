"""Lists the Gemini models your key can use for answers, so you can pick a faster one.

Run from the backend folder (with the venv on):
    python list_models.py
"""
import os
import sys

from dotenv import load_dotenv
from google import genai

sys.stdout.reconfigure(encoding="utf-8", errors="replace")
load_dotenv()

client = genai.Client(api_key=os.environ["GEMINI_API_KEY"])

can_answer = []
everything = []
for m in client.models.list():
    name = (m.name or "").replace("models/", "")
    everything.append(name)
    actions = getattr(m, "supported_actions", None) or []
    if "generateContent" in actions:
        can_answer.append(name)

names = sorted(can_answer or everything)
print(f"{len(names)} models are listed for your key.")

fast = [n for n in names if "lite" in n or "flash" in n]
print("\nLikely fast ones (names containing 'lite' or 'flash'):")
for n in fast:
    print("  ", n)

print("\nAll of them:")
for n in names:
    print("  ", n)

print("\nTry one with:  ADVISOR_MODEL=<name> python diagnose_police.py")
