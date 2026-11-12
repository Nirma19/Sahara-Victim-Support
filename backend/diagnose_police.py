"""Times each stage of the police advisor, to find where it is slow or failing.

Run from the backend folder (the server does not need to be running):
    python diagnose_police.py
"""
import os
import sys
import time

sys.stdout.reconfigure(encoding="utf-8", errors="replace")

FACTS = ("A man has been following a woman to her college every day for three weeks and "
         "messaging her on Instagram even after she told him to stop.")


def stage(title, func):
    print(f"\n{title}")
    start = time.time()
    try:
        value = func()
        print(f"   OK in {time.time() - start:.1f}s")
        return value
    except Exception as e:
        detail = getattr(e, "detail", None) or str(e)
        print(f"   FAILED after {time.time() - start:.1f}s: {type(e).__name__}: {str(detail)[:300]}")
        return None


import police  # noqa: E402

print(f"AI model used for answers: {police.MODEL}")
print(f"Fallback model: {police.FALLBACK_MODEL or '(none)'}")
stage("1. Loading the official BNS data from disk", police.load_bns)
if police._SECTIONS:
    print(f"   {len(police._SECTIONS)} sections, {len(police._INDEX)} vectors")

vector = stage("2. Embedding one sentence", lambda: police.embed_query(FACTS))
if vector is not None:
    print(f"   vector length {len(list(vector))}")

numbers = stage("3. Searching the sections by meaning", lambda: police.search_sections(FACTS, k=10))
if numbers:
    for n in numbers:
        print(f"   BNS {n}: {police._SECTIONS[n]['title']}")

small_schema = {"type": "object", "properties": {"reply": {"type": "string"}}, "required": ["reply"]}
small = stage("4. A tiny AI request (checks the AI service is answering)",
              lambda: police.call_structured("Reply with JSON: {\"reply\": \"hello\"}", small_schema))
if small:
    print(f"   answer: {small}")

if numbers:
    prompt = police.build_advise_prompt(FACTS, numbers)
    print(f"\n   The real prompt is {len(prompt)} characters long.")
    result = stage("5. The real advice request", lambda: police.call_structured(prompt, police.ADVISE_SCHEMA))
    if result:
        for item in result.get("suggestions", []):
            print(f"   suggested BNS {item.get('section')} ({item.get('fit')})")
        print("   (numbers the AI was not shown would be thrown away by the advisor)")

print("\nSend me this whole output.")
