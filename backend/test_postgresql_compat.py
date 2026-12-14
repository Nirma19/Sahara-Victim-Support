from types import SimpleNamespace

import pytest
from fastapi import HTTPException
from sqlalchemy.exc import OperationalError

import police
from database import migrate_officer_approval_column
from sqlalchemy import create_engine, inspect


class FakePostgresSession:
    def __init__(self):
        self.bind = SimpleNamespace(
            dialect=SimpleNamespace(name="postgresql")
        )
        self.statements = []
        self.committed = False
        self.rollback_count = 0

    def get_bind(self):
        return self.bind

    def execute(self, statement):
        self.statements.append(str(statement))

    def commit(self):
        self.committed = True

    def rollback(self):
        self.rollback_count += 1


def test_postgres_transaction_acquires_advisory_lock():
    session = FakePostgresSession()

    police.begin_immediate(session)

    assert session.statements == [
        "SET LOCAL lock_timeout = '5s'",
        "SELECT pg_advisory_xact_lock(741852963)",
    ]


def test_postgres_immediate_transaction_commits():
    session = FakePostgresSession()

    with police.immediate_transaction(session):
        pass

    assert session.committed is True
    assert session.rollback_count == 0


@pytest.mark.parametrize("sqlstate", ["55P03", "40P01", "40001"])
def test_postgres_contention_sqlstates_are_recognized(sqlstate):
    original = SimpleNamespace(sqlstate=sqlstate)
    error = OperationalError("statement", {}, original)

    assert police._is_busy_or_locked(error) is True


def test_unrelated_postgres_error_is_not_classified_as_contention():
    original = SimpleNamespace(sqlstate="42P01")
    error = OperationalError("statement", {}, original)

    assert police._is_busy_or_locked(error) is False


def test_officer_approval_migration_preserves_existing_officer(tmp_path):
    engine = create_engine(
        f"sqlite:///{tmp_path / 'officer_migration_test.db'}"
    )

    try:
        with engine.begin() as connection:
            connection.exec_driver_sql("""
                CREATE TABLE officer (
                    id INTEGER PRIMARY KEY,
                    officer_id VARCHAR NOT NULL,
                    username VARCHAR NOT NULL
                )
            """)
            connection.exec_driver_sql("""
                INSERT INTO officer (id, officer_id, username)
                VALUES (1, 'officer-test-001', 'existing_officer')
            """)

        migrate_officer_approval_column(engine)

        columns = {
            item["name"] for item in inspect(engine).get_columns("officer")
        }
        assert "approval_status" in columns

        with engine.connect() as connection:
            status = connection.exec_driver_sql(
                "SELECT approval_status FROM officer WHERE id = 1"
            ).scalar_one()

        assert status == "approved"

        # Re-running the migration must be safe.
        migrate_officer_approval_column(engine)

    finally:
        engine.dispose()
