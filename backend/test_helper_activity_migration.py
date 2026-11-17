from sqlalchemy import create_engine, inspect
from database import migrate_helper_activity_columns


def test_migration_preserves_data_and_is_idempotent(tmp_path):
    db_path = tmp_path / "isolated_helper_test.db"
    test_engine = create_engine(f"sqlite:///{db_path}")

    try:
        with test_engine.begin() as connection:
            connection.exec_driver_sql("""
                CREATE TABLE helper (
                    id INTEGER PRIMARY KEY,
                    helper_id VARCHAR NOT NULL,
                    name VARCHAR NOT NULL,
                    credential_type VARCHAR NOT NULL,
                    credential_number VARCHAR NOT NULL,
                    specialty VARCHAR NOT NULL,
                    languages VARCHAR NOT NULL,
                    status VARCHAR,
                    city VARCHAR,
                    state VARCHAR,
                    apply_ip VARCHAR
                )
            """)
            connection.exec_driver_sql("""
                INSERT INTO helper VALUES (
                    1, 'helper_test_001', 'Test Helper', 'ID',
                    'TEST-123', 'Support', 'English', 'verified',
                    'Test City', 'Test State', '127.0.0.1'
                )
            """)

        migrate_helper_activity_columns(test_engine)

        expected = {
            "last_login_ip", "last_login_at",
            "last_chat_ip", "last_chat_at",
        }
        columns = {
            item["name"] for item in inspect(test_engine).get_columns("helper")
        }
        assert expected.issubset(columns)

        with test_engine.connect() as connection:
            original = connection.exec_driver_sql("""
                SELECT helper_id, name, status, apply_ip FROM helper WHERE id = 1
            """).fetchone()
            activity = connection.exec_driver_sql("""
                SELECT last_login_ip, last_login_at, last_chat_ip, last_chat_at
                FROM helper WHERE id = 1
            """).fetchone()

        assert original == (
            "helper_test_001", "Test Helper", "verified", "127.0.0.1"
        )
        assert activity == (None, None, None, None)

        migrate_helper_activity_columns(test_engine)
        columns_after = {
            item["name"] for item in inspect(test_engine).get_columns("helper")
        }
        assert columns_after == columns

    finally:
        test_engine.dispose()


def test_migration_refuses_missing_helper_table(tmp_path):
    test_engine = create_engine(
        f"sqlite:///{tmp_path / 'isolated_missing_helper.db'}"
    )
    try:
        try:
            migrate_helper_activity_columns(test_engine)
        except RuntimeError as exc:
            assert "Helper table does not exist" in str(exc)
        else:
            raise AssertionError("Expected migration to refuse missing table.")
    finally:
        test_engine.dispose()
