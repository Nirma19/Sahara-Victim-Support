from datetime import datetime, timedelta, timezone

import pytest
from fastapi.testclient import TestClient
from sqlmodel import SQLModel, Session, create_engine, select

import main

REAL_PURGE_OLD_FLAGGED = main.purge_old_flagged
from database import FlaggedMessage, FlaggedMessageLegalHold, AdminActionAudit


ADMIN_KEY = "test-general-admin-key"
ADMIN_HEADERS = {"x-admin-key": ADMIN_KEY}


@pytest.fixture
def legal_hold_app(monkeypatch, tmp_path):
    engine = create_engine(
        f"sqlite:///{tmp_path / 'legal_holds.db'}",
        connect_args={"check_same_thread": False},
    )
    SQLModel.metadata.create_all(engine)

    def isolated_get_session():
        return Session(engine)

    monkeypatch.setattr(main, "get_session", isolated_get_session)
    monkeypatch.setattr(main, "init_db", lambda: None)
    monkeypatch.setattr(main, "purge_old_flagged", lambda: 0)
    monkeypatch.setattr(main, "purge_old_conversations", lambda: 0)
    monkeypatch.setattr(main, "ADMIN_API_KEY", ADMIN_KEY)

    with Session(engine) as session:
        session.add(FlaggedMessage(
            helper_id="test-helper",
            session_id="test-session",
            message="Test flagged message",
            explanation="Test explanation",
            reviewed=True,
            created_at=datetime.now(timezone.utc) - timedelta(days=200),
        ))
        session.commit()
        flagged_id = session.exec(
            select(FlaggedMessage.id)
        ).first()

    with TestClient(main.app) as client:
        yield client, engine, flagged_id

    engine.dispose()


def test_legal_hold_requires_general_admin(legal_hold_app):
    client, _engine, flagged_id = legal_hold_app

    response = client.get("/api/admin/flagged-message-holds")
    assert response.status_code == 401

    response = client.post(
        f"/api/admin/flagged-messages/{flagged_id}/legal-hold",
        json={"reason": "Test legal requirement"},
    )
    assert response.status_code == 401


def test_place_and_release_legal_hold(legal_hold_app):
    client, engine, flagged_id = legal_hold_app

    response = client.post(
        f"/api/admin/flagged-messages/{flagged_id}/legal-hold",
        headers=ADMIN_HEADERS,
        json={"reason": "Preserve for legal review"},
    )
    assert response.status_code == 200
    assert response.json()["active"] is True

    response = client.get(
        "/api/admin/flagged-message-holds",
        headers=ADMIN_HEADERS,
    )
    assert response.status_code == 200
    assert len(response.json()) == 1
    assert response.json()[0]["flagged_message_id"] == flagged_id

    duplicate = client.post(
        f"/api/admin/flagged-messages/{flagged_id}/legal-hold",
        headers=ADMIN_HEADERS,
        json={"reason": "Duplicate hold"},
    )
    assert duplicate.status_code == 409

    response = client.post(
        f"/api/admin/flagged-messages/{flagged_id}/legal-hold/release",
        headers=ADMIN_HEADERS,
        json={"reason": "Legal review completed"},
    )
    assert response.status_code == 200
    assert response.json()["active"] is False

    with Session(engine) as session:
        hold = session.exec(
            select(FlaggedMessageLegalHold).where(
                FlaggedMessageLegalHold.flagged_message_id == flagged_id
            )
        ).first()
        audits = session.exec(select(AdminActionAudit)).all()

        assert hold is not None
        assert hold.active is False
        assert hold.release_reason == "Legal review completed"
        assert {a.action_type for a in audits} == {
            "legal_hold_placed",
            "legal_hold_released",
        }


def test_legal_hold_reason_and_message_validation(legal_hold_app):
    client, _engine, flagged_id = legal_hold_app

    for reason in ("", "   ", "x" * 501):
        response = client.post(
            f"/api/admin/flagged-messages/{flagged_id}/legal-hold",
            headers=ADMIN_HEADERS,
            json={"reason": reason},
        )
        assert response.status_code == 400

    response = client.post(
        "/api/admin/flagged-messages/999999/legal-hold",
        headers=ADMIN_HEADERS,
        json={"reason": "Valid reason"},
    )
    assert response.status_code == 404


def test_active_hold_protects_flagged_message_from_purge(legal_hold_app):
    client, engine, flagged_id = legal_hold_app

    response = client.post(
        f"/api/admin/flagged-messages/{flagged_id}/legal-hold",
        headers=ADMIN_HEADERS,
        json={"reason": "Preserve evidence"},
    )
    assert response.status_code == 200

    deleted = REAL_PURGE_OLD_FLAGGED()
    assert deleted == 0

    with Session(engine) as session:
        assert session.get(FlaggedMessage, flagged_id) is not None

    response = client.post(
        f"/api/admin/flagged-messages/{flagged_id}/legal-hold/release",
        headers=ADMIN_HEADERS,
        json={"reason": "Hold no longer required"},
    )
    assert response.status_code == 200

    with Session(engine) as session:
        message = session.get(FlaggedMessage, flagged_id)
        holds = session.exec(select(FlaggedMessageLegalHold)).all()
        cutoff = datetime.now(timezone.utc) - timedelta(days=main.RETENTION_DAYS)

    deleted = REAL_PURGE_OLD_FLAGGED()
    assert deleted == 1

    with Session(engine) as session:
        assert session.get(FlaggedMessage, flagged_id) is None
