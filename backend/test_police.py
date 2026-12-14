"""Tests the police advisor against the running server.

Run from the backend folder (server running):
    python test_police.py             (all tests, uses about 6 Gemini calls)
    python test_police.py --no-ai     (only the tests that need no AI)

Before the first run: use credentials for an existing approved officer.
"""
import os
import sys
import uuid
from getpass import getpass

import httpx
from dotenv import load_dotenv

load_dotenv()

from sqlmodel import select
from database import engine, get_session, Officer, OfficerSession

# Safety: this integration suite sends requests to a running server and
# creates temporary records. Never allow it to run against PostgreSQL.
if engine.dialect.name != "sqlite":
    sys.exit(
        "SAFETY STOP: test_police.py only runs with SQLite. "
        "The configured database is not SQLite. "
        "Use an isolated SQLite test database and matching backend server."
    )

BASE = "http://127.0.0.1:8000"
USERNAME = (
    os.environ.get("POLICE_TEST_USERNAME")
    or input("Approved police officer username: ")
).strip()
PASSWORD = getpass("Police officer password: ")

if not USERNAME or not PASSWORD:
    sys.exit("Police test username and password are required.")

with get_session() as session:
    demo_officer = session.exec(
        select(Officer).where(Officer.username == USERNAME)
    ).first()

if not demo_officer:
    sys.exit("Demo officer not found. Run: python create_officer.py --demo")

OFFICER_ID = demo_officer.officer_id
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



# ---- OFFICER REGISTRATION WORKFLOW TESTS ----
registration_headers = {"X-Admin-Key": POLICE_ADMIN_KEY}
test_suffix = uuid.uuid4().hex[:10]
pending_username = "test_officer_" + test_suffix
rejected_username = "test_reject_" + test_suffix
test_password = "TestOfficer#2026"
created_test_usernames = [pending_username, rejected_username]

try:
    registration_data = {
        "username": pending_username,
        "password": test_password,
        "name": "Temporary Test Officer",
        "station": "Test Station",
        "officer_rank": "Inspector",
    }

    r = client.post("/api/police/register", json=registration_data)
    registered = r.status_code == 200 and r.json().get("status") == "pending"
    check("officer self-registration creates a pending account", registered, r.text)

    if registered:
        r = client.post("/api/police/register", json=registration_data)
        check("duplicate officer username is refused", r.status_code == 409, r.text)

        r = client.post(
            "/api/police/login",
            json={"username": pending_username, "password": test_password},
        )
        check("pending officer cannot log in", r.status_code == 401, r.text)

    r = client.get("/api/admin/pending-officers")
    check("pending officer list requires Police Admin key", r.status_code == 401, r.text)

    if POLICE_ADMIN_KEY:
        r = client.get(
            "/api/admin/pending-officers",
            headers=registration_headers,
        )
        pending_rows = r.json() if r.status_code == 200 else []
        check(
            "Police Admin can view pending officer registrations",
            r.status_code == 200
            and any(row.get("username") == pending_username for row in pending_rows),
            r.text,
        )

        if registered:
            r = client.post(
                "/api/admin/review-officer",
                headers=registration_headers,
                json={
                    "officer_id": next(
                        (
                            row["officer_id"]
                            for row in pending_rows
                            if row.get("username") == pending_username
                        ),
                        "",
                    ),
                    "action": "approve",
                },
            )
            approved = r.status_code == 200 and r.json().get("status") == "approved"
            check("Police Admin can approve a pending officer", approved, r.text)

            if approved:
                r = client.post(
                    "/api/police/login",
                    json={"username": pending_username, "password": test_password},
                )
                check("approved officer can log in with chosen username", r.status_code == 200, r.text)
                if r.status_code == 200:
                    client.post(
                        "/api/police/logout",
                        headers={"Authorization": "Bearer " + r.json()["token"]},
                    )

        rejected_data = dict(
            registration_data,
            username=rejected_username,
            name="Temporary Rejected Officer",
        )
        r = client.post("/api/police/register", json=rejected_data)
        rejected_registered = r.status_code == 200 and r.json().get("status") == "pending"
        check("second test officer can submit a registration", rejected_registered, r.text)

        if rejected_registered:
            r = client.get(
                "/api/admin/pending-officers",
                headers=registration_headers,
            )
            rejected_rows = r.json() if r.status_code == 200 else []
            rejected_id = next(
                (
                    row["officer_id"]
                    for row in rejected_rows
                    if row.get("username") == rejected_username
                ),
                "",
            )

            r = client.post(
                "/api/admin/review-officer",
                headers=registration_headers,
                json={"officer_id": rejected_id, "action": "reject"},
            )
            rejected = r.status_code == 200 and r.json().get("status") == "rejected"
            check("Police Admin can reject a pending officer", rejected, r.text)

            if rejected:
                r = client.post(
                    "/api/police/login",
                    json={"username": rejected_username, "password": test_password},
                )
                check("rejected officer cannot log in", r.status_code == 401, r.text)
    else:
        print("SKIP  approval/rejection tests (POLICE_ADMIN_API_KEY not found in .env)")

finally:
    # Remove only the two uniquely generated test accounts and their sessions.
    with get_session() as session:
        for username in created_test_usernames:
            officer = session.exec(
                select(Officer).where(Officer.username == username)
            ).first()
            if officer:
                sessions = session.exec(
                    select(OfficerSession).where(
                        OfficerSession.officer_id == officer.officer_id
                    )
                ).all()
                for officer_session in sessions:
                    session.delete(officer_session)
                session.delete(officer)
        session.commit()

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
check("officer profile", r.status_code == 200 and r.json().get("name") == demo_officer.name, r.text)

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
r = client.get("/api/admin/police-records")
check("admin list needs the admin key", r.status_code == 401, r.text)

admin_access = False
if POLICE_ADMIN_KEY:
    admin_headers = {"X-Admin-Key": POLICE_ADMIN_KEY}
    r = client.get("/api/admin/police-records", headers=admin_headers)
    admin_access = r.status_code == 200
    check("configured police admin key is accepted", admin_access, r.text)
else:
    print("SKIP  record creation and cleanup (POLICE_ADMIN_API_KEY not found in .env)")

if admin_access:
    body = {
        "facts": saved_facts,
        "suggested_sections": saved_numbers,
        "final_sections": [78],
        "case_ref": "TEST-" + uuid.uuid4().hex[:8],
        "note": "fictional integration test case",
        "reviewed_confirmed": False,
    }
    r = client.post("/api/police/record", headers=auth, json=body)
    check("recording without the confirmation tick is refused", r.status_code == 422, r.text)

    body["reviewed_confirmed"] = True
    r = client.post("/api/police/record", headers=auth, json=body)
    check("recording with confirmation works", r.status_code == 200, r.text)
    record_id = r.json().get("record_id") if r.status_code == 200 else ""

    body_bad = dict(body, final_sections=[9999])
    r = client.post("/api/police/record", headers=auth, json=body_bad)
    check("recording an unknown section number is refused", r.status_code == 422, r.text)

    if record_id:
        r = client.get("/api/police/records", headers=auth)
        ok = r.status_code == 200 and any(
            x["record_id"] == record_id and x["facts"] == saved_facts
            for x in r.json()
        )
        check("the officer can read their own record (facts decrypt correctly)", ok, r.text)

        r = client.get("/api/admin/police-records", headers=admin_headers)
        rows = r.json() if r.status_code == 200 else []
        ok = r.status_code == 200 and any(x["record_id"] == record_id for x in rows)
        check("admin can see the record details (who, when, sections)", ok, r.text)
        check("admin list does NOT include the facts", all("facts" not in x for x in rows), rows[:1])

        # Clean up only through the official audited deletion workflow.
        r = client.post(
            f"/api/police/records/{record_id}/request-deletion",
            headers=auth,
            json={"request_reason": "Temporary integration-test record cleanup."},
        )
        request_id = r.json().get("request_id") if r.status_code == 200 else ""
        check("test record deletion request is created", bool(request_id), r.text)

        if request_id:
            r = client.post(
                f"/api/admin/police/deletion-requests/{request_id}/review",
                headers=admin_headers,
                json={
                    "approve": True,
                    "admin_reason": "Approved cleanup of temporary integration-test record.",
                },
            )
            approved = r.status_code == 200 and r.json().get("status") == "approved"
            check("admin approves test record cleanup", approved, r.text)

            if approved:
                r = client.post(
                    f"/api/admin/police/deletion-requests/{request_id}/confirm-deletion",
                    headers=admin_headers,
                    json={
                        "confirm": True,
                        "confirmation_reason": "Confirm removal of temporary integration-test record.",
                    },
                )
                check(
                    "test record is deleted through the audited workflow",
                    r.status_code == 200 and r.json().get("status") == "completed",
                    r.text,
                )

                r = client.get("/api/police/records", headers=auth)
                still_exists = r.status_code == 200 and any(
                    x["record_id"] == record_id for x in r.json()
                )
                check("deleted test record is no longer visible to the officer", not still_exists, r.text)
else:
    print("SKIP  police record creation tests (valid Police Admin key required for audited cleanup)")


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
