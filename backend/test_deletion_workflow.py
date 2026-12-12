"""Phase 2 Deletion Workflow Automated Test Suite.

Validates:
- Complete database isolation with temporary SQLite database.
- Explicit transaction locking (BEGIN IMMEDIATE).
- Security: General Admin key rejected by all Police Admin endpoints.
- Security: Officer authentication and ownership validation (403 on cross-officer requests).
- Concurrency: Competing officer deletion requests.
- Concurrency: Competing final deletion confirmations and direct admin initiations.
- Repeated confirmation returns HTTP 409 (not 404), zero duplicate audits.
- Request lifecycle: rejected request followed by new request.
- Legal hold lifecycle: placement, release, reactivation, single-row state.
- Legal hold blocks all deletion operations (officer request, direct init, review, confirm).
- Post-deletion record collection check (deleted record absent from officer collection).
- Audit trail persistence and metadata-only verification (no decrypted facts/notes).
- Immutable separation of all three reasons (request, admin, confirmation).
- Atomic rollback on simulated SQLite busy commit failure.
- Validation of status filters and audit pagination bounds.
"""
import os
import sys
import tempfile
import threading
import time
from pathlib import Path

# Setup paths and environment
backend_dir = Path(__file__).resolve().parent
sys.path.insert(0, str(backend_dir))

# Set a dummy Gemini key first so dotenv cannot replace it. Load the remaining
# application settings (including the message-encryption key) before imports.
os.environ["GEMINI_API_KEY"] = "dummy_test_key_no_calls"
from dotenv import load_dotenv
load_dotenv(backend_dir / ".env")
os.environ["GEMINI_API_KEY"] = "dummy_test_key_no_calls"

# Configure test admin keys deterministically
POLICE_ADMIN_KEY = "test_police_admin_secret_key_2026"
GENERAL_ADMIN_KEY = "test_general_admin_secret_key_2026"
os.environ["POLICE_ADMIN_API_KEY"] = POLICE_ADMIN_KEY
os.environ["ADMIN_API_KEY"] = GENERAL_ADMIN_KEY

# 1. Guaranteed Test Database Isolation
temp_dir = tempfile.mkdtemp()
test_db_path = Path(temp_dir) / "test_isolated_deletion.db"

# Safety assertions proving test DB differs from real database
project_sahara_db = (backend_dir / "sahara.db").resolve()
assert test_db_path.resolve() != project_sahara_db, "FATAL: Test DB path matches project database!"
assert "sahara.db" not in test_db_path.name.lower(), "FATAL: 'sahara.db' in test DB name!"

from sqlmodel import SQLModel, Session, create_engine, select
from sqlalchemy.exc import OperationalError
from sqlalchemy import event
import sqlite3

# Configure SQLite test engine with busy timeout
test_engine = create_engine(
    f"sqlite:///{test_db_path}",
    connect_args={"check_same_thread": False, "timeout": 5},
)

# Apply the same 5-second SQLite busy timeout to every test connection.
def _set_test_busy_timeout(dbapi_connection, connection_record):
    cursor = dbapi_connection.cursor()
    cursor.execute("PRAGMA busy_timeout = 5000")
    cursor.close()

event.listen(test_engine, "connect", _set_test_busy_timeout)
with test_engine.connect() as conn:
    timeout_val = conn.exec_driver_sql("PRAGMA busy_timeout").fetchone()[0]
    assert timeout_val == 5000, f"Expected busy_timeout 5000, got {timeout_val}"

# Redirect get_session across modules before routes execute
import database
import police

FAIL_NEXT_COMMIT = False

def isolated_test_session():
    global FAIL_NEXT_COMMIT
    session = Session(test_engine)
    if FAIL_NEXT_COMMIT:
        FAIL_NEXT_COMMIT = False
        def fail_commit_after_flush():
            session.flush()
            raise OperationalError("COMMIT", {}, sqlite3.OperationalError("database is locked"))
        session.commit = fail_commit_after_flush
    return session

database.get_session = isolated_test_session
police.get_session = isolated_test_session
police.POLICE_ADMIN_API_KEY = POLICE_ADMIN_KEY

# Create all tables on isolated test engine only
SQLModel.metadata.create_all(test_engine)

# Build FastAPI test client for police router
from fastapi import FastAPI
from fastapi.testclient import TestClient
from database import Officer, OfficerSession, AdviceRecord, RecordDeletionRequest, PoliceRecordAudit, PoliceRecordLegalHold
from security import hash_password, hash_token, new_token, encrypt_text

app = FastAPI()
app.include_router(police.router)
client = TestClient(app)

# Helper to seed officers and session tokens in isolated test DB
OFFICER_1_ID = "officer_test_001"
OFFICER_2_ID = "officer_test_002"

with isolated_test_session() as s:
    # Officer 1
    s.add(Officer(
        officer_id=OFFICER_1_ID,
        username="officer1",
        password_hash=hash_password("Pass#123456"),
        name="Officer One",
        station="Central",
        active=True
    ))
    # Officer 2
    s.add(Officer(
        officer_id=OFFICER_2_ID,
        username="officer2",
        password_hash=hash_password("Pass#123456"),
        name="Officer Two",
        station="North",
        active=True
    ))
    s.commit()

def create_officer_token(officer_id: str, expired: bool = False) -> str:
    raw = new_token()
    exp = time.time() - 3600 if expired else time.time() + 3600
    with isolated_test_session() as s:
        s.add(OfficerSession(
            token_hash=hash_token(raw),
            officer_id=officer_id,
            expires_at=exp
        ))
        s.commit()
    return raw

def seed_advice_record(officer_id: str, rec_id: str = None) -> str:
    if not rec_id:
        rec_id = f"rec_{time.time()}_{os.urandom(4).hex()}"
    with isolated_test_session() as s:
        s.add(AdviceRecord(
            record_id=rec_id,
            officer_id=officer_id,
            created_at=time.time(),
            case_ref="CR-2026-TEST",
            facts_enc=encrypt_text("Sensitive facts that must never leak in audit"),
            suggested="78,303",
            final_sections="78",
            officer_note_enc=encrypt_text("Sensitive officer thoughts"),
        ))
        s.commit()
    return rec_id

# Track test results
passed_count = 0
total_count = 0

def run_test(name, fn):
    global passed_count, total_count
    total_count += 1
    print(f"RUNNING: {name}", flush=True)
    try:
        fn()
        passed_count += 1
        print(f"PASS: {name}", flush=True)
    except Exception as e:
        print(f"FAIL: {name}", flush=True)
        import traceback
        traceback.print_exc()

# ---------------------------------------------------------------- Tests

def test_security_general_admin_rejected():
    rec_id = seed_advice_record(OFFICER_1_ID)
    headers = {"X-Admin-Key": GENERAL_ADMIN_KEY}

    endpoints = [
        ("POST", f"/api/admin/police/records/{rec_id}/initiate-deletion", {"admin_reason": "Justification text 123"}),
        ("POST", f"/api/admin/police/deletion-requests/any_req/review", {"approve": True, "admin_reason": "Justification text 123"}),
        ("POST", f"/api/admin/police/deletion-requests/any_req/confirm-deletion", {"confirm": True, "confirmation_reason": "Justification text 123"}),
        ("POST", f"/api/admin/police/records/{rec_id}/legal-hold", {"hold_reason": "Justification text 123"}),
        ("POST", f"/api/admin/police/records/{rec_id}/release-legal-hold", {"release_reason": "Justification text 123"}),
        ("GET", "/api/admin/police/deletion-requests", None),
        ("GET", f"/api/admin/police/records/{rec_id}/audits", None),
        ("GET", "/api/admin/police/audits", None),
    ]
    for method, path, body in endpoints:
        if method == "POST":
            r = client.post(path, json=body, headers=headers)
        else:
            r = client.get(path, headers=headers)
        assert r.status_code == 401, f"Expected 401 for General Admin on {path}, got {r.status_code}"

def test_security_officer_auth_and_ownership():
    rec_id = seed_advice_record(OFFICER_1_ID)
    
    # 1. Missing auth
    r = client.post(f"/api/police/records/{rec_id}/request-deletion", json={"request_reason": "Reason 1234567890"})
    assert r.status_code == 401, f"Expected 401 for missing token, got {r.status_code}"

    # 2. Expired token
    exp_token = create_officer_token(OFFICER_1_ID, expired=True)
    r = client.post(
        f"/api/police/records/{rec_id}/request-deletion",
        json={"request_reason": "Reason 1234567890"},
        headers={"Authorization": f"Bearer {exp_token}"}
    )
    assert r.status_code == 401, f"Expected 401 for expired token, got {r.status_code}"

    # 3. Cross-officer deletion attempt
    off2_token = create_officer_token(OFFICER_2_ID)
    r = client.post(
        f"/api/police/records/{rec_id}/request-deletion",
        json={"request_reason": "Reason 1234567890"},
        headers={"Authorization": f"Bearer {off2_token}"}
    )
    assert r.status_code == 403, f"Expected 403 when officer 2 requests officer 1's record, got {r.status_code}"

def test_validation_bounds():
    rec_id = seed_advice_record(OFFICER_1_ID)
    token = create_officer_token(OFFICER_1_ID)
    auth = {"Authorization": f"Bearer {token}"}

    # Too short (<10 chars)
    r = client.post(f"/api/police/records/{rec_id}/request-deletion", json={"request_reason": "Short"}, headers=auth)
    assert r.status_code == 422, f"Expected 422 for short reason, got {r.status_code}"

    # Whitespace only
    r = client.post(f"/api/police/records/{rec_id}/request-deletion", json={"request_reason": "           "}, headers=auth)
    assert r.status_code == 422, f"Expected 422 for whitespace reason, got {r.status_code}"

    # Too long (>500 chars)
    r = client.post(f"/api/police/records/{rec_id}/request-deletion", json={"request_reason": "A" * 501}, headers=auth)
    assert r.status_code == 422, f"Expected 422 for >500 char reason, got {r.status_code}"

def test_concurrency_competing_officer_requests():
    rec_id = seed_advice_record(OFFICER_1_ID)
    token = create_officer_token(OFFICER_1_ID)
    auth = {"Authorization": f"Bearer {token}"}
    
    results = []
    barrier = threading.Barrier(2)

    def send_request():
        # Separate client thread
        c = TestClient(app)
        barrier.wait()
        res = c.post(
            f"/api/police/records/{rec_id}/request-deletion",
            json={"request_reason": "Concurrent deletion attempt reason 1"},
            headers=auth
        )
        results.append(res.status_code)

    t1 = threading.Thread(target=send_request)
    t2 = threading.Thread(target=send_request)
    t1.start(); t2.start()
    t1.join(); t2.join()

    assert sorted(results) == [200, 409], f"Expected exactly one 200 and one 409, got {results}"
    with isolated_test_session() as s:
        count = len(s.exec(select(RecordDeletionRequest).where(RecordDeletionRequest.record_id == rec_id)).all())
        assert count == 1, f"Expected exactly 1 request row, got {count}"

def test_request_lifecycle_rejected_followed_by_new_request():
    rec_id = seed_advice_record(OFFICER_1_ID)
    token = create_officer_token(OFFICER_1_ID)
    auth = {"Authorization": f"Bearer {token}"}
    admin_auth = {"X-Admin-Key": POLICE_ADMIN_KEY}

    # 1. Officer requests deletion
    r1 = client.post(
        f"/api/police/records/{rec_id}/request-deletion",
        json={"request_reason": "First request for case retraction"},
        headers=auth
    )
    assert r1.status_code == 200
    req_id_1 = r1.json()["request_id"]

    # 2. Admin rejects request
    r_rev = client.post(
        f"/api/admin/police/deletion-requests/{req_id_1}/review",
        json={"approve": False, "admin_reason": "Need formal magistrate order first"},
        headers=admin_auth
    )
    assert r_rev.status_code == 200
    assert r_rev.json()["status"] == "rejected"

    # 3. Officer submits new request for same record
    r2 = client.post(
        f"/api/police/records/{rec_id}/request-deletion",
        json={"request_reason": "Second request with magistrate order attached"},
        headers=auth
    )
    assert r2.status_code == 200
    req_id_2 = r2.json()["request_id"]
    assert req_id_2 != req_id_1

    # Verify both requests preserved in database
    with isolated_test_session() as s:
        all_reqs = s.exec(
            select(RecordDeletionRequest)
            .where(RecordDeletionRequest.record_id == rec_id)
            .order_by(RecordDeletionRequest.created_at.asc())
        ).all()
        assert len(all_reqs) == 2
        assert all_reqs[0].status == "rejected"
        assert all_reqs[1].status == "pending"

def test_legal_hold_lifecycle_release_and_reactivation():
    rec_id = seed_advice_record(OFFICER_1_ID)
    admin_auth = {"X-Admin-Key": POLICE_ADMIN_KEY}

    # 1. Place initial hold
    r1 = client.post(
        f"/api/admin/police/records/{rec_id}/legal-hold",
        json={"hold_reason": "High Court inquiry active CRL-101"},
        headers=admin_auth
    )
    assert r1.status_code == 200
    assert r1.json()["active"] is True

    # 2. Placing duplicate hold returns 409
    r_dup = client.post(
        f"/api/admin/police/records/{rec_id}/legal-hold",
        json={"hold_reason": "Duplicate hold request attempt"},
        headers=admin_auth
    )
    assert r_dup.status_code == 409

    # 3. Release hold
    r_rel = client.post(
        f"/api/admin/police/records/{rec_id}/release-legal-hold",
        json={"release_reason": "Inquiry completed with no adverse findings"},
        headers=admin_auth
    )
    assert r_rel.status_code == 200
    assert r_rel.json()["active"] is False

    # 4. Release when already inactive returns 409
    r_rel_dup = client.post(
        f"/api/admin/police/records/{rec_id}/release-legal-hold",
        json={"release_reason": "Second release attempt"},
        headers=admin_auth
    )
    assert r_rel_dup.status_code == 409

    # 5. Reactivate hold on same record
    r_react = client.post(
        f"/api/admin/police/records/{rec_id}/legal-hold",
        json={"hold_reason": "Supreme Court appeal filed SLP-202"},
        headers=admin_auth
    )
    assert r_react.status_code == 200
    assert r_react.json()["active"] is True

    # Verify single row in PoliceRecordLegalHold
    with isolated_test_session() as s:
        holds = s.exec(select(PoliceRecordLegalHold).where(PoliceRecordLegalHold.record_id == rec_id)).all()
        assert len(holds) == 1
        assert holds[0].active is True
        assert holds[0].hold_reason == "Supreme Court appeal filed SLP-202"

        # Verify 3 distinct audit entries
        audits = s.exec(
            select(PoliceRecordAudit)
            .where(PoliceRecordAudit.record_id == rec_id)
            .order_by(PoliceRecordAudit.timestamp.asc())
        ).all()
        assert [a.action_type for a in audits] == ["legal_hold_placed", "legal_hold_released", "legal_hold_placed"]



def test_officer_profile_uses_actual_database_name():
    token = create_officer_token(OFFICER_1_ID)
    response = client.get(
        "/api/police/me",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert response.status_code == 200, response.text
    assert response.json().get("name") == "Officer One", response.json()
    assert response.json().get("username") == "officer1", response.json()

def test_record_creation_and_audited_cleanup():
    """B-004: exercise record creation and cleanup only in the isolated DB."""
    token = create_officer_token(OFFICER_1_ID)
    officer_auth = {"Authorization": f"Bearer {token}"}
    admin_auth = {"X-Admin-Key": POLICE_ADMIN_KEY}

    body = {
        "facts": "Fictional test facts for automated regression testing.",
        "suggested_sections": [78],
        "final_sections": [78],
        "case_ref": f"B004-{os.urandom(4).hex()}",
        "note": "Automated test record; no real case.",
        "reviewed_confirmed": False,
    }

    refused = client.post("/api/police/record", json=body, headers=officer_auth)
    assert refused.status_code == 422, (
        f"Expected missing confirmation to return 422, got {refused.status_code}: {refused.text}"
    )

    body["reviewed_confirmed"] = True
    created = client.post("/api/police/record", json=body, headers=officer_auth)
    assert created.status_code == 200, (
        f"Record creation failed: {created.status_code}: {created.text}"
    )
    record_id = created.json()["record_id"]

    # Confirm the officer can read their own record and decrypted facts.
    officer_records = client.get("/api/police/records", headers=officer_auth)
    assert officer_records.status_code == 200
    own_record = next(
        (item for item in officer_records.json() if item["record_id"] == record_id),
        None,
    )
    assert own_record is not None, "Created record missing from officer collection."
    assert own_record["facts"] == body["facts"]

    # Confirm Police Admin sees metadata but never the officer's facts.
    admin_records = client.get("/api/admin/police-records", headers=admin_auth)
    assert admin_records.status_code == 200
    admin_record = next(
        (item for item in admin_records.json() if item["record_id"] == record_id),
        None,
    )
    assert admin_record is not None, "Created record missing from Police Admin collection."
    assert "facts" not in admin_record

    # Use the official officer-request -> admin-approval -> confirmation workflow.
    requested = client.post(
        f"/api/police/records/{record_id}/request-deletion",
        json={"request_reason": "Automated test cleanup of fictional record."},
        headers=officer_auth,
    )
    assert requested.status_code == 200, (
        f"Deletion request failed: {requested.status_code}: {requested.text}"
    )
    request_id = requested.json()["request_id"]

    reviewed = client.post(
        f"/api/admin/police/deletion-requests/{request_id}/review",
        json={"approve": True, "admin_reason": "Approved automated test cleanup."},
        headers=admin_auth,
    )
    assert reviewed.status_code == 200, (
        f"Admin review failed: {reviewed.status_code}: {reviewed.text}"
    )

    confirmed = client.post(
        f"/api/admin/police/deletion-requests/{request_id}/confirm-deletion",
        json={
            "confirm": True,
            "confirmation_reason": "Confirm deletion of fictional automated test record.",
        },
        headers=admin_auth,
    )
    assert confirmed.status_code == 200, (
        f"Final deletion failed: {confirmed.status_code}: {confirmed.text}"
    )

    # Verify record is gone but its metadata-only audit trail remains.
    with isolated_test_session() as session:
        record = session.exec(
            select(AdviceRecord).where(AdviceRecord.record_id == record_id)
        ).first()
        assert record is None, "Test record still exists after confirmed deletion."

        audits = session.exec(
            select(PoliceRecordAudit).where(
                PoliceRecordAudit.record_id == record_id
            )
        ).all()
        assert any(a.action_type == "record_deleted" for a in audits), (
            "Final deletion audit was not retained."
        )
        assert all(body["facts"] not in (a.reason or "") for a in audits), (
            "Sensitive facts appeared in the audit trail."
        )

def test_legal_hold_blocks_all_deletion_paths():
    admin_auth = {"X-Admin-Key": POLICE_ADMIN_KEY}
    token = create_officer_token(OFFICER_1_ID)
    off_auth = {"Authorization": f"Bearer {token}"}

    # Scenario A: Hold blocks officer request
    rec_a = seed_advice_record(OFFICER_1_ID)
    client.post(f"/api/admin/police/records/{rec_a}/legal-hold", json={"hold_reason": "Hold on record A"}, headers=admin_auth)
    r_off = client.post(f"/api/police/records/{rec_a}/request-deletion", json={"request_reason": "Reason for deletion A"}, headers=off_auth)
    assert r_off.status_code == 409, f"Expected 409, got {r_off.status_code}"

    # Scenario B: Hold blocks direct admin initiation
    rec_b = seed_advice_record(OFFICER_1_ID)
    client.post(f"/api/admin/police/records/{rec_b}/legal-hold", json={"hold_reason": "Hold on record B"}, headers=admin_auth)
    r_init = client.post(f"/api/admin/police/records/{rec_b}/initiate-deletion", json={"admin_reason": "Admin deletion B"}, headers=admin_auth)
    assert r_init.status_code == 409, f"Expected 409, got {r_init.status_code}"

    # Scenario C: Hold blocks admin review approval
    rec_c = seed_advice_record(OFFICER_1_ID)
    r_req_c = client.post(f"/api/police/records/{rec_c}/request-deletion", json={"request_reason": "Reason for deletion C"}, headers=off_auth)
    req_c_id = r_req_c.json()["request_id"]
    # Hold placed after request created
    client.post(f"/api/admin/police/records/{rec_c}/legal-hold", json={"hold_reason": "Intervening hold C"}, headers=admin_auth)
    r_app = client.post(f"/api/admin/police/deletion-requests/{req_c_id}/review", json={"approve": True, "admin_reason": "Attempted approval"}, headers=admin_auth)
    assert r_app.status_code == 409, f"Expected 409, got {r_app.status_code}"

    # Scenario D: Hold placed after approval blocks final confirmation
    rec_d = seed_advice_record(OFFICER_1_ID)
    r_req_d = client.post(f"/api/police/records/{rec_d}/request-deletion", json={"request_reason": "Reason for deletion D"}, headers=off_auth)
    req_d_id = r_req_d.json()["request_id"]
    r_app_d = client.post(f"/api/admin/police/deletion-requests/{req_d_id}/review", json={"approve": True, "admin_reason": "Approved deletion D"}, headers=admin_auth)
    assert r_app_d.status_code == 200
    # Hold placed after approval
    client.post(f"/api/admin/police/records/{rec_d}/legal-hold", json={"hold_reason": "Late intervening hold D"}, headers=admin_auth)
    # Confirmation must fail
    r_conf = client.post(
        f"/api/admin/police/deletion-requests/{req_d_id}/confirm-deletion",
        json={"confirm": True, "confirmation_reason": "Final confirm attempt D"},
        headers=admin_auth
    )
    assert r_conf.status_code == 409, f"Expected 409, got {r_conf.status_code}"

    # Record must still exist
    with isolated_test_session() as s:
        rec_d_check = s.exec(select(AdviceRecord).where(AdviceRecord.record_id == rec_d)).first()
        assert rec_d_check is not None, "Record D was deleted despite active legal hold!"

def test_concurrency_competing_confirmations():
    rec_id = seed_advice_record(OFFICER_1_ID)
    admin_auth = {"X-Admin-Key": POLICE_ADMIN_KEY}

    # Direct initiation puts request into approved status
    r_init = client.post(
        f"/api/admin/police/records/{rec_id}/initiate-deletion",
        json={"admin_reason": "Initiate deletion for concurrent test"},
        headers=admin_auth
    )
    assert r_init.status_code == 200
    req_id = r_init.json()["request_id"]

    results = []
    barrier = threading.Barrier(2)

    def send_confirm():
        c = TestClient(app)
        barrier.wait()
        res = c.post(
            f"/api/admin/police/deletion-requests/{req_id}/confirm-deletion",
            json={"confirm": True, "confirmation_reason": "Concurrent confirm attempt"},
            headers=admin_auth
        )
        results.append(res.status_code)

    t1 = threading.Thread(target=send_confirm)
    t2 = threading.Thread(target=send_confirm)
    t1.start(); t2.start()
    t1.join(); t2.join()

    assert sorted(results) == [200, 409], f"Expected [200, 409], got {results}"

    # Verify record deleted exactly once, and exactly one record_deleted audit
    with isolated_test_session() as s:
        rec = s.exec(select(AdviceRecord).where(AdviceRecord.record_id == rec_id)).first()
        assert rec is None, "Record was not deleted!"
        audits = s.exec(
            select(PoliceRecordAudit)
            .where(PoliceRecordAudit.record_id == rec_id, PoliceRecordAudit.action_type == "record_deleted")
        ).all()
        assert len(audits) == 1, f"Expected exactly 1 record_deleted audit, got {len(audits)}"

def test_repeated_confirmation_returns_409_not_404():
    rec_id = seed_advice_record(OFFICER_1_ID)
    admin_auth = {"X-Admin-Key": POLICE_ADMIN_KEY}

    r_init = client.post(
        f"/api/admin/police/records/{rec_id}/initiate-deletion",
        json={"admin_reason": "Initiate deletion for repeated confirm test"},
        headers=admin_auth
    )
    req_id = r_init.json()["request_id"]

    # 1. First confirmation succeeds
    r_conf1 = client.post(
        f"/api/admin/police/deletion-requests/{req_id}/confirm-deletion",
        json={"confirm": True, "confirmation_reason": "First confirmation success"},
        headers=admin_auth
    )
    assert r_conf1.status_code == 200

    # 2. Second confirmation call: MUST return 409 Conflict, NOT 404!
    r_conf2 = client.post(
        f"/api/admin/police/deletion-requests/{req_id}/confirm-deletion",
        json={"confirm": True, "confirmation_reason": "Repeated confirmation attempt"},
        headers=admin_auth
    )
    assert r_conf2.status_code == 409, f"Expected 409 on repeated confirmation, got {r_conf2.status_code}"

    # 3. Verify no extra audit record created
    with isolated_test_session() as s:
        audits = s.exec(
            select(PoliceRecordAudit)
            .where(PoliceRecordAudit.record_id == rec_id, PoliceRecordAudit.action_type == "record_deleted")
        ).all()
        assert len(audits) == 1, f"Expected exactly 1 record_deleted audit, got {len(audits)}"

def test_post_deletion_records_collection_and_audit_persistence():
    rec_id = seed_advice_record(OFFICER_1_ID)
    token = create_officer_token(OFFICER_1_ID)
    off_auth = {"Authorization": f"Bearer {token}"}
    admin_auth = {"X-Admin-Key": POLICE_ADMIN_KEY}

    # Before deletion: officer collection contains record
    r_pre = client.get("/api/police/records", headers=off_auth)
    assert r_pre.status_code == 200
    assert any(x["record_id"] == rec_id for x in r_pre.json())

    # Full deletion workflow
    r_req = client.post(f"/api/police/records/{rec_id}/request-deletion", json={"request_reason": "Officer request reason text"}, headers=off_auth)
    req_id = r_req.json()["request_id"]
    client.post(f"/api/admin/police/deletion-requests/{req_id}/review", json={"approve": True, "admin_reason": "Admin approval reason text"}, headers=admin_auth)
    client.post(f"/api/admin/police/deletion-requests/{req_id}/confirm-deletion", json={"confirm": True, "confirmation_reason": "Confirmation reason text"}, headers=admin_auth)

    # After deletion: record is ABSENT from officer collection
    r_post = client.get("/api/police/records", headers=off_auth)
    assert r_post.status_code == 200
    assert not any(x["record_id"] == rec_id for x in r_post.json()), "Deleted record still present in officer collection!"

    # Audit history survives deletion and contains metadata only (zero facts/notes)
    r_aud = client.get(f"/api/admin/police/records/{rec_id}/audits", headers=admin_auth)
    assert r_aud.status_code == 200
    audits = r_aud.json()
    assert len(audits) == 3
    action_types = [a["action_type"] for a in audits]
    assert action_types == ["deletion_requested", "deletion_request_approved", "record_deleted"]

    for a in audits:
        assert "facts" not in a
        assert "facts_enc" not in a
        assert "note" not in a
        assert "officer_note" not in a
        assert "officer_note_enc" not in a
        assert "password" not in a
        assert "token" not in a

def test_separate_preservation_of_all_three_reasons():
    rec_id = seed_advice_record(OFFICER_1_ID)
    token = create_officer_token(OFFICER_1_ID)
    off_auth = {"Authorization": f"Bearer {token}"}
    admin_auth = {"X-Admin-Key": POLICE_ADMIN_KEY}

    reason_1 = "Original officer reason text 1111"
    reason_2 = "Original admin review reason 2222"
    reason_3 = "Original confirmation reason 3333"

    r_req = client.post(f"/api/police/records/{rec_id}/request-deletion", json={"request_reason": reason_1}, headers=off_auth)
    req_id = r_req.json()["request_id"]

    client.post(f"/api/admin/police/deletion-requests/{req_id}/review", json={"approve": True, "admin_reason": reason_2}, headers=admin_auth)

    client.post(f"/api/admin/police/deletion-requests/{req_id}/confirm-deletion", json={"confirm": True, "confirmation_reason": reason_3}, headers=admin_auth)

    # Verify request record in DB has unchanged reasons
    with isolated_test_session() as s:
        del_req = s.exec(select(RecordDeletionRequest).where(RecordDeletionRequest.request_id == req_id)).first()
        assert del_req.request_reason == reason_1, f"Expected '{reason_1}', got '{del_req.request_reason}'"
        assert del_req.admin_reason == reason_2, f"Expected '{reason_2}', got '{del_req.admin_reason}'"
        assert reason_3 not in (del_req.admin_reason or ""), "Confirmation reason was incorrectly appended to admin_reason!"

        # Verify confirmation reason is stored in the final audit entry
        del_audit = s.exec(
            select(PoliceRecordAudit)
            .where(PoliceRecordAudit.record_id == rec_id, PoliceRecordAudit.action_type == "record_deleted")
        ).first()
        assert del_audit.reason == reason_3, f"Expected '{reason_3}', got '{del_audit.reason}'"

def test_concurrency_competing_direct_admin_initiations():
    rec_id = seed_advice_record(OFFICER_1_ID)
    admin_auth = {"X-Admin-Key": POLICE_ADMIN_KEY}
    results = []
    barrier = threading.Barrier(2)

    def send_initiation():
        c = TestClient(app)
        barrier.wait()
        res = c.post(
            f"/api/admin/police/records/{rec_id}/initiate-deletion",
            json={"admin_reason": "Concurrent direct initiation reason"},
            headers=admin_auth,
        )
        results.append(res.status_code)

    threads = [threading.Thread(target=send_initiation) for _ in range(2)]
    for thread in threads:
        thread.start()
    for thread in threads:
        thread.join()

    assert sorted(results) == [200, 409], f"Expected [200, 409], got {results}"
    with isolated_test_session() as session:
        active = session.exec(
            select(RecordDeletionRequest).where(
                RecordDeletionRequest.record_id == rec_id,
                RecordDeletionRequest.status.in_(["pending", "approved"]),
            )
        ).all()
        audits = session.exec(
            select(PoliceRecordAudit).where(
                PoliceRecordAudit.record_id == rec_id,
                PoliceRecordAudit.action_type == "direct_deletion_initiated",
            )
        ).all()
        assert len(active) == 1, f"Expected one active request, got {len(active)}"
        assert len(audits) == 1, f"Expected one initiation audit, got {len(audits)}"


def test_busy_commit_rolls_back_final_deletion_atomically():
    global FAIL_NEXT_COMMIT
    rec_id = seed_advice_record(OFFICER_1_ID)
    admin_auth = {"X-Admin-Key": POLICE_ADMIN_KEY}
    initiated = client.post(
        f"/api/admin/police/records/{rec_id}/initiate-deletion",
        json={"admin_reason": "Direct initiation for rollback test"},
        headers=admin_auth,
    )
    assert initiated.status_code == 200
    request_id = initiated.json()["request_id"]

    FAIL_NEXT_COMMIT = True
    response = client.post(
        f"/api/admin/police/deletion-requests/{request_id}/confirm-deletion",
        json={"confirm": True, "confirmation_reason": "Confirmation rollback test"},
        headers=admin_auth,
    )
    assert response.status_code == 409, f"Expected busy commit 409, got {response.status_code}"

    with isolated_test_session() as session:
        record = session.exec(select(AdviceRecord).where(AdviceRecord.record_id == rec_id)).first()
        deletion_request = session.exec(
            select(RecordDeletionRequest).where(RecordDeletionRequest.request_id == request_id)
        ).first()
        deleted_audits = session.exec(
            select(PoliceRecordAudit).where(
                PoliceRecordAudit.record_id == rec_id,
                PoliceRecordAudit.action_type == "record_deleted",
            )
        ).all()
        assert record is not None, "AdviceRecord was deleted despite failed commit"
        assert deletion_request.status == "approved", "Request status was not rolled back"
        assert deletion_request.completed_at is None, "completed_at was not rolled back"
        assert not deleted_audits, "Final deletion audit survived failed commit"


def test_status_and_audit_pagination_validation():
    admin_auth = {"X-Admin-Key": POLICE_ADMIN_KEY}
    invalid_status = client.get("/api/admin/police/deletion-requests?status=unknown", headers=admin_auth)
    assert invalid_status.status_code == 422

    for query in ("limit=0", "limit=501", "offset=-1", "offset=1000001"):
        response = client.get(f"/api/admin/police/audits?{query}", headers=admin_auth)
        assert response.status_code == 422, f"Expected 422 for {query}, got {response.status_code}"

    valid = client.get("/api/admin/police/audits?limit=500&offset=0", headers=admin_auth)
    assert valid.status_code == 200


# ---------------------------------------------------------------- Runner

if __name__ == "__main__":
    print(f"Running Phase 2 Deletion Workflow Tests against isolated DB: {test_db_path}")
    tests = [
        ("B-003: Officer profile uses actual database name", test_officer_profile_uses_actual_database_name),
        ("B-004: Record creation and audited cleanup", test_record_creation_and_audited_cleanup),
        ("Security: General Admin rejected by all police admin endpoints", test_security_general_admin_rejected),
        ("Security: Officer auth, expired token, and cross-officer 403", test_security_officer_auth_and_ownership),
        ("Validation: Reason bounds (length and whitespace checks)", test_validation_bounds),
        ("Concurrency: Competing officer deletion requests (synchronized)", test_concurrency_competing_officer_requests),
        ("Lifecycle: Rejected request followed by new request", test_request_lifecycle_rejected_followed_by_new_request),
        ("Legal Hold: Placement, release, and reactivation on single row", test_legal_hold_lifecycle_release_and_reactivation),
        ("Legal Hold: Blocks all deletion paths (request, init, review, confirm)", test_legal_hold_blocks_all_deletion_paths),
        ("Concurrency: Competing direct Police Admin initiations", test_concurrency_competing_direct_admin_initiations),
        ("Transaction: Busy commit rolls back final deletion atomically", test_busy_commit_rolls_back_final_deletion_atomically),
        ("Validation: Status filter and audit pagination bounds", test_status_and_audit_pagination_validation),
        ("Concurrency: Competing final confirmations (synchronized)", test_concurrency_competing_confirmations),
        ("Confirmation: Repeated confirmation returns 409 (not 404), zero duplicate audits", test_repeated_confirmation_returns_409_not_404),
        ("Post-Deletion: Record absent from officer collection & audit persists", test_post_deletion_records_collection_and_audit_persistence),
        ("Reasons: Strict separate preservation of request, admin, and confirmation reasons", test_separate_preservation_of_all_three_reasons),
    ]
    for name, fn in tests:
        run_test(name, fn)

    print(f"\nTest Summary: {passed_count}/{total_count} passed.")
    if passed_count != total_count:
        sys.exit(1)
