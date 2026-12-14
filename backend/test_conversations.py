"""Walks through the whole private-conversation flow against the running server.

Run from the backend folder (server running, demo data freshly reset):
    python test_conversations.py
"""
import sys
import os
import getpass
import httpx

from database import engine

# Safety: this integration test creates and deletes conversations.
# Never run it against the configured PostgreSQL production database.
if engine.dialect.name != "sqlite":
    sys.exit(
        "SAFETY STOP: test_conversations.py only runs with SQLite. "
        "Use an isolated SQLite database and matching backend server."
    )

BASE = "http://127.0.0.1:8000"
USERNAME = os.getenv("CONVERSATION_TEST_USERNAME", "conversation_test")
PASSWORD = os.getenv("CONVERSATION_TEST_PASSWORD") or getpass.getpass(
    "Disposable conversation-test password: "
)
client = httpx.Client(base_url=BASE, timeout=90)
failures = 0


def check(name, ok, detail=""):
    global failures
    print(("PASS  " if ok else "FAIL  ") + name)
    if not ok:
        failures += 1
        if detail:
            print("      server said:", detail[:300])


r = client.post("/api/helper/login", json={"username": USERNAME, "password": PASSWORD})
check("helper login", r.status_code == 200, r.text)
if r.status_code != 200:
    sys.exit("Cannot continue without a helper login. Run reset_test_data.py first.")
auth = {"Authorization": "Bearer " + r.json()["token"]}

me = client.get("/api/helper/me", headers=auth)
check("helper profile", me.status_code == 200, me.text)
if me.status_code != 200:
    sys.exit("Cannot continue.")
helper_id = me.json()["helper_id"]

r = client.post("/api/conversations/start",
                json={"helper_id": helper_id, "message": "hello", "confirmed_adult": False})
check("under-18 gate blocks starting a conversation", r.status_code == 400, r.text)

r = client.post("/api/conversations/start", json={
    "helper_id": helper_id,
    "message": "I am in danger, someone is threatening to share my photos",
    "confirmed_adult": True})
check("victim starts a conversation", r.status_code == 200, r.text)
if r.status_code != 200:
    sys.exit("Cannot continue.")
cid, secret = r.json()["conversation_id"], r.json()["secret"]
check("urgent banner is returned for an urgent message", r.json().get("urgent") is True, r.text)

r = client.post(f"/api/conversations/{cid}/messages", json={"secret": "WRONG-CODE-0000-1111"})
check("wrong private code is refused", r.status_code == 404, r.text)

r = client.post(f"/api/conversations/{cid}/messages", json={"secret": secret})
ok = r.status_code == 200 and r.json()["status"] == "pending" and len(r.json()["messages"]) == 1
check("victim can read the conversation (pending, 1 message)", ok, r.text)

r = client.get("/api/helper/conversations", headers=auth)
ok = r.status_code == 200 and any(c["conversation_id"] == cid for c in r.json())
check("helper inbox lists the conversation", ok, r.text)

r = client.get("/api/helper/conversations/" + cid, headers=auth)
check("helper can read the thread", r.status_code == 200 and len(r.json()["messages"]) == 1, r.text)

r = client.post(f"/api/helper/conversations/{cid}/send", headers=auth, json={
    "message": "I am sorry this is happening. Keep every message and screenshot as evidence, and you can report it at cybercrime.gov.in."})
check("helper reply is sent", r.status_code == 200, r.text)
check("a normal reply has no safety caution", r.status_code == 200 and r.json().get("caution") == "", r.text)

r = client.post(f"/api/helper/conversations/{cid}/send", headers=auth, json={
    "message": "Send me 500 rupees on UPI and call me on 9876543210"})
ok = r.status_code == 200 and "never ask for payment" in r.json().get("caution", "")
check("a risky helper message gets a safety caution", ok, r.text)

r = client.post(f"/api/conversations/{cid}/messages", json={"secret": secret})
data = r.json() if r.status_code == 200 else {}
ok = r.status_code == 200 and data.get("status") == "active" and len(data.get("messages", [])) == 3
check("victim sees 3 messages and the conversation is active", ok, r.text)
ok = bool(data.get("messages")) and "never ask for payment" in data["messages"][-1]["caution"]
check("victim sees the caution on the risky message", ok, r.text)
check("victim can now rate the helper", data.get("can_rate") is True, r.text)

r = client.post(f"/api/conversations/{cid}/send",
                json={"secret": secret, "message": "Thank you, I will save everything."})
check("victim can reply", r.status_code == 200, r.text)

r = client.post(f"/api/conversations/{cid}/rate",
                json={"secret": secret, "rating": 5, "comment": "Kind and clear"})
check("victim rates once", r.status_code == 200, r.text)
r = client.post(f"/api/conversations/{cid}/rate", json={"secret": secret, "rating": 5})
check("a second rating is refused", r.status_code == 409, r.text)

r = client.post(f"/api/conversations/{cid}/report",
                json={"secret": secret, "reason": "Asked for money (test)"})
check("victim can report the helper", r.status_code == 200, r.text)

r = client.post(f"/api/conversations/{cid}/delete", json={"secret": secret})
check("victim deletes the conversation", r.status_code == 200, r.text)
r = client.post(f"/api/conversations/{cid}/messages", json={"secret": secret})
check("the deleted conversation is gone", r.status_code == 404, r.text)

r = client.post("/api/helper-message",
                json={"message": "x", "helper_id": helper_id, "session_id": "s"})
check("the old open helper-message endpoint needs a login", r.status_code == 401, r.text)

client.post("/api/helper/logout", headers=auth)
print()
if failures == 0:
    print("ALL CHECKS PASSED")
else:
    print(f"{failures} CHECK(S) FAILED. Send me this whole output.")
print("This test leaves 1 rating and a few flagged messages behind. Run reset_test_data.py to clear them.")
