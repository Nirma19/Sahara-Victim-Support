"""Tests the police advisor against the running server.

Run from the backend folder (server running):
    python test_police.py             (all tests, uses about 6 Gemini calls)
    python test_police.py --no-ai     (only the tests that need no AI)

Before the first run:   python create_officer.py --demo
"""
import os
import sys

import httpx
from dotenv import load_dotenv

load_dotenv()

BASE = "http://127.0.0.1:8000"
USERNAME, PASSWORD = "demo_officer", "***REMOVED***"
GENERAL_ADMIN_KEY = os.environ.get("ADMIN_API_KEY", "")
POLICE_ADMIN_KEY = os.environ.get("POLICE_ADMIN_API_KEY", "")
RUN_AI = "--no-ai" not in sys.argv
QUICK = "--quick" in sys.argv   # one scenario and the two section checks: 3 AI calls
client = httpx.Client(base_url=BASE, timeout=150)
failures = 0


class TimedOut:
    status_code = 0
    text = "the server did not answer in time"

    def json(self):
        return {}


_raw_post = client.post


def _safe_post(*args, **kwargs):
    try:
        return _raw_post(*args, **kwargs)
    except httpx.TimeoutException:
        return TimedOut()


client.post = _safe_post


def check(name, ok, detail=""):
    global failures
    print(("PASS  " if ok else "FAIL  ") + name)
    if not ok:
        failures += 1
        if detail:
            print("      detail:", str(detail)[:400])


# ---- login ----
r = client.post("/api/police/login", json={"username": USERNAME, "password": "wrong-password"})
check("wrong password is refused", r.status_code == 401, r.text)

r = client.post("/api/police/advise", json={"facts": "x" * 30})
check("advising needs a login", r.status_code == 401, r.text)

r = client.post("/api/police/login", json={"username": USERNAME, "password": PASSWORD})
check("officer login", r.status_code == 200, r.text)
if r.status_code != 200:
    sys.exit("Cannot continue. Run:  python create_officer.py --demo")
auth = {"Authorization": "Bearer " + r.json()["token"]}

r = client.get("/api/police/me", headers=auth)
check("officer profile", r.status_code == 200 and r.json().get("name") == "Demo Officer", r.text)

# ---- official text lookup ----
r = client.get("/api/police/section/78", headers=auth)
ok = r.status_code == 200 and "stalk" in r.json().get("title", "").lower()
check("section 78 is Stalking in the official text", ok, r.text)
r = client.get("/api/police/section/9999", headers=auth)
check("an unknown section number is refused", r.status_code == 404, r.text)

r = client.post("/api/police/advise", headers=auth, json={"facts": "too short"})
check("very short facts are refused", r.status_code == 422, r.text)

# ---- AI scenarios (fictional cases) ----
SCENARIOS = [
    ("stalking",
     "A man has been following a woman to her college every day for three weeks and messaging her "
     "on Instagram even after she told him to stop. She blocked him but he keeps creating new accounts.",
     {78}),
    ("theft",
     "A passenger says her mobile phone was taken from her bag in a crowded bus while she was "
     "standing. She noticed it was missing only after she got off the bus.",
     {303, 304}),
    ("cheating",
     "A man was promised that his money would double in an online investment scheme. He transferred "
     "50,000 rupees by UPI and the other person blocked him and stopped answering.",
     {318}),
    ("threat",
     "A man sent messages saying he will kill the complainant and post her private photos online "
     "unless she pays him money.",
     {351, 308}),
]
hits = 0
saved_facts = SCENARIOS[0][1]
saved_numbers = []
if RUN_AI:
    for label, facts, expected in (SCENARIOS[:1] if QUICK else SCENARIOS):
        r = client.post("/api/police/advise", headers=auth, json={"facts": facts})
        if r.status_code != 200:
            check(f"advice for '{label}' scenario", False, r.text)
            continue
        data = r.json()
        numbers = [s["number"] for s in data["suggestions"]]
        guard_ok = all(n in data["candidates_considered"] for n in numbers)
        check(f"'{label}': every suggested section was one the AI was shown", guard_ok, data)
        got = bool(expected & set(numbers))
        hits += 1 if got else 0
        print(f"      '{label}' suggested: " +
              ", ".join(f"BNS {s['number']} {s['title']} ({s['fit']})" for s in data["suggestions"]))
        print(f"      expected one of: {sorted(expected)}   ->   {'HIT' if got else 'MISS'}")
        if label == "stalking":
            saved_facts, saved_numbers = facts, numbers
    total = 1 if QUICK else len(SCENARIOS)
    needed = 1 if QUICK else 3
    print(f"\nAccuracy on these fictional cases: {hits} of {total}")
    check(f"at least {needed} of {total} scenarios had the expected section among the suggestions", hits >= needed)

    # ---- check-section ----
    stalking_facts = SCENARIOS[0][1]
    r = client.post("/api/police/check-section", headers=auth, json={"facts": stalking_facts, "section": 78})
    ok = r.status_code == 200 and r.json().get("verdict") in ("fits", "partly_fits")
    check("checking section 78 against the stalking facts fits or partly fits", ok, r.text)
    r = client.post("/api/police/check-section", headers=auth, json={"facts": stalking_facts, "section": 303})
    ok = r.status_code == 200 and r.json().get("verdict") != "fits"
    check("checking section 303 (theft) against the stalking facts does not fit", ok, r.text)
else:
    saved_facts = SCENARIOS[0][1]
    saved_numbers = [78]

# ---- sign-off and audit record ----
body = {"facts": saved_facts, "suggested_sections": saved_numbers, "final_sections": [78],
        "case_ref": "TEST-001", "note": "fictional test case", "reviewed_confirmed": False}
r = client.post("/api/police/record", headers=auth, json=body)
check("recording without the confirmation tick is refused", r.status_code == 422, r.text)

body["reviewed_confirmed"] = True
r = client.post("/api/police/record", headers=auth, json=body)
check("recording with confirmation works", r.status_code == 200, r.text)
record_id = r.json().get("record_id") if r.status_code == 200 else ""

body_bad = dict(body, final_sections=[9999])
r = client.post("/api/police/record", headers=auth, json=body_bad)
check("recording an unknown section number is refused", r.status_code == 422, r.text)

r = client.get("/api/police/records", headers=auth)
ok = r.status_code == 200 and any(x["record_id"] == record_id and x["facts"] == saved_facts for x in r.json())
check("the officer can read their own record (facts decrypt correctly)", ok, r.text)

# ---- admin view must not contain the facts ----
r = client.get("/api/admin/police-records")
check("admin list needs the admin key", r.status_code == 401, r.text)
if POLICE_ADMIN_KEY:
    r = client.get("/api/admin/police-records", headers={"X-Admin-Key": POLICE_ADMIN_KEY})
    rows = r.json() if r.status_code == 200 else []
    ok = r.status_code == 200 and any(x["record_id"] == record_id for x in rows)
    check("admin can see the record details (who, when, sections)", ok, r.text)
    check("admin list does NOT include the facts", all("facts" not in x for x in rows), rows[:1])
else:
    print("SKIP  police admin checks (POLICE_ADMIN_API_KEY not found in .env)")


# ---- admin credentials must not cross between admin areas ----
if GENERAL_ADMIN_KEY and POLICE_ADMIN_KEY:
    r = client.get(
        "/api/admin/police-records",
        headers={"X-Admin-Key": GENERAL_ADMIN_KEY},
    )
    check("general admin key is refused by police admin", r.status_code == 401, r.text)

    r = client.get(
        "/api/admin/pending-helpers",
        headers={"X-Admin-Key": POLICE_ADMIN_KEY},
    )
    check("police admin key is refused by general admin", r.status_code == 401, r.text)
else:
    print("SKIP  cross-admin isolation checks (one or both admin keys missing)")

# ---- logout ----
client.post("/api/police/logout", headers=auth)
r = client.get("/api/police/me", headers=auth)
check("after logout the old token is refused", r.status_code == 401, r.text)

print()
print("ALL CHECKS PASSED" if failures == 0 else f"{failures} CHECK(S) FAILED. Send me this whole output.")
print("These were fictional cases. Run create_officer.py --demo again after any reset_test_data.py.")
