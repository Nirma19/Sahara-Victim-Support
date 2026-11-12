"""Adds the police tables to database.py and connects police.py to main.py.

Run from the backend folder:   python apply_police_patch.py
It changes nothing at all if any part does not match.
"""
import os
import sys

for name in ("database.py", "main.py", "police.py"):
    if not os.path.exists(name):
        sys.exit(f"{name} not found. Run this from the backend folder (police.py must be there too).")

files = {name: open(name).read() for name in ("database.py", "main.py")}
edits = []

edits.append(("database.py",
'engine = create_engine("sqlite:///sahara.db"',
'''class Officer(SQLModel, table=True):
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

engine = create_engine("sqlite:///sahara.db"'''))

edits.append(("main.py",
"from security import hash_password, verify_password, new_token, hash_token, encrypt_text, decrypt_text",
"from security import hash_password, verify_password, new_token, hash_token, encrypt_text, decrypt_text\nfrom police import router as police_router"))

edits.append(("main.py",
"app = FastAPI()",
"app = FastAPI()\napp.include_router(police_router)"))

problems = [(f, old[:60]) for f, old, new in edits if files[f].count(old) != 1]
if problems:
    print("WARNING: these parts were not found exactly once. Nothing was changed:")
    for f, a in problems:
        print("  ", f, "->", a)
    sys.exit(1)

for f, old, new in edits:
    files[f] = files[f].replace(old, new)
for f, text in files.items():
    open(f, "w").write(text)
print("All edits applied")
