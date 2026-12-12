import pytest
from fastapi.testclient import TestClient
from sqlmodel import SQLModel, Session, create_engine, select
from sqlalchemy.exc import IntegrityError

import main
import police
from database import (
    Helper, HelperAccount, HelperSession,
    Officer, OfficerSession,
)
from security import hash_password, new_token, hash_token


PASSWORD = "TestPassword#2026"


@pytest.fixture
def account_app(monkeypatch, tmp_path):
    engine = create_engine(
        f"sqlite:///{tmp_path / 'account_settings.db'}",
        connect_args={"check_same_thread": False},
    )
    SQLModel.metadata.create_all(engine)

    def isolated_get_session():
        return Session(engine)

    monkeypatch.setattr(main, "get_session", isolated_get_session)
    monkeypatch.setattr(police, "get_session", isolated_get_session)
    monkeypatch.setattr(main, "init_db", lambda: None)
    monkeypatch.setattr(main, "purge_old_flagged", lambda: 0)
    monkeypatch.setattr(main, "purge_old_conversations", lambda: 0)

    main.RATE_EVENTS.clear()
    main.FAILED_LOGINS.clear()

    with Session(engine) as session:
        session.add(Helper(
            helper_id="test-helper",
            name="Test Helper",
            credential_type="test",
            credential_number="TEST-001",
            specialty="General Support",
            languages="English",
            status="verified",
        ))
        session.add(HelperAccount(
            helper_id="test-helper",
            username="test-helper",
            password_hash=hash_password(PASSWORD),
        ))
        session.add(Officer(
            officer_id="test-officer-id",
            username="test-officer",
            password_hash=hash_password(PASSWORD),
            name="Test Officer",
            station="Test Station",
            officer_rank="Inspector",
            approval_status="approved",
        ))
        session.commit()

    with TestClient(main.app) as client:
        yield client, engine

    engine.dispose()


def login_and_headers(client, role):
    if role == "helper":
        response = client.post(
            "/api/helper/login",
            json={"username": "test-helper", "password": PASSWORD},
        )
    else:
        response = client.post(
            "/api/police/login",
            json={"username": "test-officer", "password": PASSWORD},
        )

    assert response.status_code == 200, response.text
    return {"Authorization": "Bearer " + response.json()["token"]}


def seed_session(engine, role):
    token = new_token()

    with Session(engine) as session:
        if role == "helper":
            session.add(HelperSession(
                token_hash=hash_token(token),
                helper_id="test-helper",
                expires_at=9999999999,
            ))
        else:
            session.add(OfficerSession(
                token_hash=hash_token(token),
                officer_id="test-officer-id",
                expires_at=9999999999,
            ))
        session.commit()

    return {"Authorization": "Bearer " + token}


@pytest.mark.parametrize("role", ["helper", "officer"])
def test_username_change_keeps_session_and_updates_profile(account_app, role):
    client, _engine = account_app
    headers = login_and_headers(client, role)

    endpoint = "/api/helper/account" if role == "helper" else "/api/police/account"
    profile_endpoint = "/api/helper/me" if role == "helper" else "/api/police/me"

    response = client.patch(
        endpoint,
        headers=headers,
        json={
            "current_password": PASSWORD,
            "username": f"changed_{role}",
        },
    )

    assert response.status_code == 200, response.text
    assert response.json()["username"] == f"changed_{role}"
    assert response.json()["sessions_invalidated"] is False

    profile = client.get(profile_endpoint, headers=headers)
    assert profile.status_code == 200, profile.text
    assert profile.json()["username"] == f"changed_{role}"


@pytest.mark.parametrize("role", ["helper", "officer"])
def test_password_change_invalidates_existing_sessions(account_app, role):
    client, engine = account_app
    headers = login_and_headers(client, role)
    old_session = seed_session(engine, role)

    response = client.patch(
        ("/api/helper/account" if role == "helper" else "/api/police/account"),
        headers=headers,
        json={
            "current_password": PASSWORD,
            "new_password": "NewTestPassword#2026",
        },
    )

    assert response.status_code == 200, response.text
    assert response.json()["sessions_invalidated"] is True

    profile_endpoint = "/api/helper/me" if role == "helper" else "/api/police/me"
    assert client.get(profile_endpoint, headers=headers).status_code == 401
    assert client.get(profile_endpoint, headers=old_session).status_code == 401

    login_endpoint = "/api/helper/login" if role == "helper" else "/api/police/login"
    new_login = client.post(
        login_endpoint,
        json={
            "username": f"test-{role}",
            "password": "NewTestPassword#2026",
        },
    )
    assert new_login.status_code == 200, new_login.text


@pytest.mark.parametrize("role", ["helper", "officer"])
def test_wrong_current_password_is_rejected(account_app, role):
    client, _engine = account_app
    headers = login_and_headers(client, role)

    response = client.patch(
        ("/api/helper/account" if role == "helper" else "/api/police/account"),
        headers=headers,
        json={
            "current_password": "WrongPassword#2026",
            "username": f"changed_{role}",
        },
    )

    assert response.status_code == 401

    profile_endpoint = "/api/helper/me" if role == "helper" else "/api/police/me"
    profile = client.get(profile_endpoint, headers=headers)
    assert profile.status_code == 200, "Wrong current password must not invalidate the active session."


@pytest.mark.parametrize("role", ["helper", "officer"])
def test_duplicate_username_is_rejected(account_app, role):
    client, engine = account_app
    headers = login_and_headers(client, role)

    with Session(engine) as session:
        if role == "helper":
            session.add(Helper(
                helper_id="another-helper",
                name="Another Helper",
                credential_type="test",
                credential_number="TEST-002",
                specialty="General Support",
                languages="English",
                status="verified",
            ))
            session.add(HelperAccount(
                helper_id="another-helper",
                username="taken_name",
                password_hash=hash_password(PASSWORD),
            ))
        else:
            session.add(Officer(
                officer_id="another-officer-id",
                username="taken_name",
                password_hash=hash_password(PASSWORD),
                name="Another Officer",
                approval_status="approved",
            ))
        session.commit()

    response = client.patch(
        ("/api/helper/account" if role == "helper" else "/api/police/account"),
        headers=headers,
        json={
            "current_password": PASSWORD,
            "username": "taken_name",
        },
    )

    assert response.status_code == 409


@pytest.mark.parametrize("role", ["helper", "officer"])
def test_empty_account_update_is_rejected(account_app, role):
    client, _engine = account_app
    headers = login_and_headers(client, role)

    response = client.patch(
        ("/api/helper/account" if role == "helper" else "/api/police/account"),
        headers=headers,
        json={"current_password": PASSWORD},
    )

    assert response.status_code == 422


def test_police_registration_existing_username_returns_conflict(account_app):
    client, engine = account_app
    police.OFFICER_REGISTRATION_EVENTS.clear()

    with Session(engine) as session:
        session.add(Officer(
            officer_id="duplicate-test-officer",
            username="duplicate.officer",
            password_hash=hash_password(PASSWORD),
            name="Duplicate Test Officer",
            station="Test Station",
            officer_rank="Inspector",
            approval_status="approved",
        ))
        session.commit()

    response = client.post(
        "/api/police/register",
        json={
            "username": "duplicate.officer",
            "password": PASSWORD,
            "name": "Another Test Officer",
            "station": "Test Station",
            "officer_rank": "Inspector",
        },
    )

    assert response.status_code == 409
    assert response.json()["detail"] == "That username is already taken."


def test_police_registration_commit_integrity_error_returns_conflict(
    account_app, monkeypatch
):
    client, engine = account_app
    police.OFFICER_REGISTRATION_EVENTS.clear()
    rollback_called = []

    def fail_commit(_session):
        raise IntegrityError(
            "INSERT INTO officer",
            {},
            Exception("simulated concurrent duplicate username"),
        )

    original_rollback = Session.rollback

    def tracked_rollback(session):
        rollback_called.append(True)
        return original_rollback(session)

    monkeypatch.setattr(Session, "commit", fail_commit)
    monkeypatch.setattr(Session, "rollback", tracked_rollback)

    response = client.post(
        "/api/police/register",
        json={
            "username": "race_test_officer",
            "password": PASSWORD,
            "name": "Race Test Officer",
            "station": "Test Station",
            "officer_rank": "Inspector",
        },
    )

    assert response.status_code == 409, response.text
    assert response.json()["detail"] == "That username is already taken."
    assert rollback_called, "The failed database transaction must be rolled back."

    with Session(engine) as session:
        assert session.exec(
            select(Officer).where(Officer.username == "race_test_officer")
        ).first() is None


def test_helper_application_commit_integrity_error_rolls_back_helper(
    account_app, monkeypatch
):
    client, engine = account_app

    with Session(engine) as session:
        before = len(session.exec(select(Helper)).all())

    rollbacks = []

    def fail_commit(_session):
        raise IntegrityError(
            "INSERT INTO helper_account",
            {},
            Exception("simulated concurrent duplicate username"),
        )

    original_rollback = Session.rollback

    def tracked_rollback(session):
        rollbacks.append(True)
        return original_rollback(session)

    monkeypatch.setattr(Session, "commit", fail_commit)
    monkeypatch.setattr(Session, "rollback", tracked_rollback)

    response = client.post("/api/helper/apply", json={
        "name": "Race Test Helper",
        "credential_type": "Bar Council Enrolment",
        "credential_number": "BAR-12345",
        "specialty": "Legal Support",
        "languages": "English",
        "city": "Rajkot",
        "state": "Gujarat",
        "username": "race_helper",
        "password": PASSWORD,
        "accepted_terms": True,
    })

    assert response.status_code == 409, response.text
    assert response.json()["detail"] == (
        "That username is taken. Please choose another."
    )
    assert rollbacks, "Failed application transaction was not rolled back."

    with Session(engine) as session:
        after = len(session.exec(select(Helper)).all())

    assert after == before, "Failed application left an orphan Helper record."
