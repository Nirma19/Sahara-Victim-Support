import time
import uuid
from typing import Optional
from datetime import datetime, timezone
from sqlmodel import SQLModel, Field, create_engine, Session
from pathlib import Path
import os
from sqlalchemy import inspect
from sqlalchemy.engine import URL
from dotenv import load_dotenv

load_dotenv()

def utc_now():
    return datetime.now(timezone.utc)

class Helper(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    helper_id: str = Field(unique=True, index=True)
    name: str
    credential_type: str
    credential_number: str
    specialty: str
    languages: str
    status: str = "pending"
    city: Optional[str] = None
    state: Optional[str] = None
    apply_ip: Optional[str] = None
    last_login_ip: Optional[str] = None
    last_login_at: Optional[float] = None
    last_chat_ip: Optional[str] = None
    last_chat_at: Optional[float] = None

class FlaggedMessage(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    helper_id: str
    session_id: str
    message: str
    explanation: str
    reviewed: bool = False
    created_at: datetime = Field(default_factory=utc_now)

class FlaggedMessageLegalHold(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    flagged_message_id: int = Field(unique=True, index=True)
    active: bool = Field(default=True, index=True)
    hold_reason: str
    placed_at: float = Field(default_factory=time.time)
    released_at: Optional[float] = None
    release_reason: Optional[str] = None


class AdminActionAudit(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    flagged_message_id: int = Field(index=True)
    action_type: str = Field(index=True)
    reason: str
    actor_role: str = Field(default="general_admin", index=True)
    timestamp: float = Field(default_factory=time.time, index=True)


class Feedback(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    helper_id: str
    session_id: str
    rating: int
    comment: Optional[str] = None
    created_at: datetime = Field(default_factory=utc_now)

class HelperAccount(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    helper_id: str = Field(unique=True, index=True)
    username: str = Field(unique=True, index=True)
    password_hash: str
    terms_accepted_at: float = 0.0

class HelperSession(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    token_hash: str = Field(unique=True, index=True)
    helper_id: str = Field(index=True)
    expires_at: float

class Conversation(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    conversation_id: str = Field(unique=True, index=True)
    helper_id: str = Field(index=True)
    secret_hash: str
    status: str = "pending"
    urgent: bool = False
    rated: bool = False
    created_at: float = 0.0
    last_activity: float = 0.0

class Message(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    conversation_id: str = Field(index=True)
    sender: str
    body_enc: str
    caution: str = ""
    created_at: float = 0.0

class Officer(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    officer_id: str = Field(unique=True, index=True)
    username: str = Field(unique=True, index=True)
    password_hash: str
    name: str
    station: str = ""
    officer_rank: str = ""
    active: bool = True
    approval_status: str = "approved"

class OfficerSession(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    token_hash: str = Field(unique=True, index=True)
    officer_id: str = Field(index=True)
    expires_at: float

class AdviceRecord(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    record_id: str = Field(unique=True, index=True)
    officer_id: str = Field(index=True)
    created_at: float = 0.0
    case_ref: str = ""
    facts_enc: str
    suggested: str = ""
    final_sections: str = ""
    officer_note_enc: str = ""

class RecordDeletionRequest(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    request_id: str = Field(default_factory=lambda: str(uuid.uuid4()), unique=True, index=True)
    record_id: str = Field(index=True)
    officer_id: Optional[str] = Field(default=None, index=True)
    initiated_by: str = Field(default="officer", index=True)
    status: str = Field(default="pending", index=True)
    request_reason: Optional[str] = Field(default=None)
    admin_reason: Optional[str] = Field(default=None)
    created_at: float = Field(default_factory=time.time)
    decided_at: Optional[float] = Field(default=None)
    completed_at: Optional[float] = Field(default=None)

class PoliceRecordAudit(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    record_id: str = Field(index=True)
    action_type: str = Field(index=True)
    reason: Optional[str] = Field(default=None)
    actor_role: str = Field(index=True)
    timestamp: float = Field(default_factory=time.time, index=True)

class PoliceRecordLegalHold(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    record_id: str = Field(unique=True, index=True)
    active: bool = Field(default=True, index=True)
    hold_reason: str = Field(default="")
    placed_at: float = Field(default_factory=time.time)
    released_at: Optional[float] = Field(default=None)
    release_reason: Optional[str] = Field(default=None)

DATABASE_PATH = Path(__file__).resolve().with_name("sahara.db")

# Local development defaults to SQLite. Hosted environments can supply DATABASE_URL.
_raw_database_url = os.getenv("DATABASE_URL", "").strip()

if _raw_database_url.startswith("postgres://"):
    _raw_database_url = _raw_database_url.replace(
        "postgres://", "postgresql+psycopg://", 1
    )
elif _raw_database_url.startswith("postgresql://"):
    _raw_database_url = _raw_database_url.replace(
        "postgresql://", "postgresql+psycopg://", 1
    )

DATABASE_URL = (
    _raw_database_url
    if _raw_database_url
    else URL.create("sqlite", database=str(DATABASE_PATH))
)

if str(DATABASE_URL).startswith("sqlite"):
    engine = create_engine(
        DATABASE_URL,
        connect_args={"check_same_thread": False},
    )
else:
    engine = create_engine(
        DATABASE_URL,
        pool_pre_ping=True,
        pool_recycle=300,
    )


def _add_missing_columns(target_engine, table_name, new_columns):
    """Add missing columns using SQLAlchemy inspection, for SQLite or PostgreSQL."""
    inspector = inspect(target_engine)

    if not inspector.has_table(table_name):
        raise RuntimeError(
            f"{table_name.capitalize()} table does not exist; refusing migration."
        )

    existing = {
        column["name"] for column in inspector.get_columns(table_name)
    }

    with target_engine.begin() as connection:
        for column, column_type in new_columns.items():
            if column not in existing:
                connection.exec_driver_sql(
                    f"ALTER TABLE {table_name} ADD COLUMN {column} {column_type}"
                )


def migrate_helper_activity_columns(target_engine):
    """Safely add helper activity columns without changing existing data."""
    _add_missing_columns(
        target_engine,
        "helper",
        {
            "last_login_ip": "VARCHAR",
            "last_login_at": "FLOAT",
            "last_chat_ip": "VARCHAR",
            "last_chat_at": "FLOAT",
        },
    )


def migrate_officer_approval_column(target_engine):
    """Add approval status while preserving existing officers as approved."""
    _add_missing_columns(
        target_engine,
        "officer",
        {
            "approval_status": "VARCHAR NOT NULL DEFAULT 'approved'",
        },
    )


def init_db():
    SQLModel.metadata.create_all(engine)
    migrate_helper_activity_columns(engine)
    migrate_officer_approval_column(engine)


def get_session():
    return Session(engine)
