import time

import pytest
from fastapi.testclient import TestClient
from sqlmodel import SQLModel, Session, create_engine, select

import main
from database import Helper, HelperAccount, HelperSession, Conversation
from security import hash_password


@pytest.fixture
def isolated_app(monkeypatch, tmp_path):
    """Run API tests against a temporary database, never sahara.db."""
    test_engine = create_engine(
        f"sqlite:///{tmp_path / 'helper_activity_routes.db'}",
        connect_args={"check_same_thread": False},
    )
    SQLModel.metadata.create_all(test_engine)

    def isolated_get_session():
        return Session(test_engine)

    monkeypatch.setattr(main, "get_session", isolated_get_session)
    monkeypatch.setattr(main, "init_db", lambda: None)
    monkeypatch.setattr(main, "purge_old_flagged", lambda: 0)
    monkeypatch.setattr(main, "purge_old_conversations", lambda: 0)

    main.RATE_EVENTS.clear()
    main.FAILED_LOGINS.clear()

    with TestClient(main.app) as client:
        yield client, test_engine

    test_engine.dispose()


def seed_helper(engine, helper_id="test-helper", status="verified"):
    username = helper_id
    password = "TestPassword#2026"

    with Session(engine) as session:
        helper = Helper(
            helper_id=helper_id,
            name="Test Helper",
            credential_type="test",
            credential_number="TEST-001",
            specialty="General Support",
            languages="English",
            status=status,
        )
        session.add(helper)
        session.add(
            HelperAccount(
                helper_id=helper_id,
                username=username,
                password_hash=hash_password(password),
            )
        )
        session.commit()

    return username, password


def seed_conversation(engine, helper_id="test-helper"):
    secret = "TEST-CODE-123"
    conversation_id = "test-conversation"

    with Session(engine) as session:
        session.add(
            Conversation(
                conversation_id=conversation_id,
                helper_id=helper_id,
                secret_hash=main.code_hash(secret),
                status="active",
                created_at=time.time(),
                last_activity=time.time(),
            )
        )
        session.commit()

    return conversation_id, secret


def seed_helper_session(engine, helper_id="test-helper"):
    token = main.new_token()

    with Session(engine) as session:
        session.add(
            HelperSession(
                token_hash=main.hash_token(token),
                helper_id=helper_id,
                expires_at=time.time() + 3600,
            )
        )
        session.commit()

    return token


def get_helper(engine, helper_id="test-helper"):
    with Session(engine) as session:
        return session.exec(
            select(Helper).where(Helper.helper_id == helper_id)
        ).one()


def test_successful_login_records_login_activity(isolated_app):
    client, engine = isolated_app
    username, password = seed_helper(engine)

    response = client.post(
        "/api/helper/login",
        json={"username": username, "password": password},
    )

    assert response.status_code == 200
    assert response.json().get("token")

    helper = get_helper(engine)
    assert helper.last_login_ip == "testclient"
    assert helper.last_login_at is not None
    assert helper.last_login_at > 0


def test_failed_and_unverified_logins_do_not_record_activity(isolated_app):
    client, engine = isolated_app

    username, password = seed_helper(engine, "verified-helper")
    wrong_password_response = client.post(
        "/api/helper/login",
        json={"username": username, "password": "WrongPassword#2026"},
    )
    assert wrong_password_response.status_code == 401

    pending_username, pending_password = seed_helper(
        engine, "pending-helper", status="pending"
    )
    pending_response = client.post(
        "/api/helper/login",
        json={"username": pending_username, "password": pending_password},
    )
    assert pending_response.status_code == 403

    verified = get_helper(engine, "verified-helper")
    pending = get_helper(engine, "pending-helper")

    assert verified.last_login_ip is None
    assert verified.last_login_at is None
    assert pending.last_login_ip is None
    assert pending.last_login_at is None


def test_successful_helper_message_records_chat_activity(isolated_app):
    client, engine = isolated_app
    seed_helper(engine)
    conversation_id, _ = seed_conversation(engine)
    token = seed_helper_session(engine)

    response = client.post(
        f"/api/helper/conversations/{conversation_id}/send",
        headers={"Authorization": f"Bearer {token}"},
        json={"message": "I am here to listen."},
    )

    assert response.status_code == 200
    assert response.json()["status"] == "sent"

    helper = get_helper(engine)
    assert helper.last_chat_ip == "testclient"
    assert helper.last_chat_at is not None
    assert helper.last_chat_at > 0


def test_victim_message_does_not_update_helper_chat_activity(isolated_app):
    client, engine = isolated_app
    seed_helper(engine)
    conversation_id, secret = seed_conversation(engine)

    response = client.post(
        f"/api/conversations/{conversation_id}/send",
        json={"secret": secret, "message": "I need some support."},
    )

    assert response.status_code == 200
    assert response.json()["status"] == "sent"

    helper = get_helper(engine)
    assert helper.last_chat_ip is None
    assert helper.last_chat_at is None
