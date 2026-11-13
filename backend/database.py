from typing import Optional
from datetime import datetime, timezone
from sqlmodel import SQLModel, Field, create_engine, Session
from pathlib import Path
from sqlalchemy.engine import URL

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

class FlaggedMessage(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    helper_id: str
    session_id: str
    message: str
    explanation: str
    reviewed: bool = False
    created_at: datetime = Field(default_factory=utc_now)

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

DATABASE_PATH = Path(__file__).resolve().with_name("sahara.db")
DATABASE_URL = URL.create("sqlite", database=str(DATABASE_PATH))

engine = create_engine(
    DATABASE_URL,
    connect_args={"check_same_thread": False},
)

def init_db():
    SQLModel.metadata.create_all(engine)

def get_session():
    return Session(engine)
