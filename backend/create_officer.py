"""Creates a police officer account. Run this on the server machine only.

    python create_officer.py            (asks for the details)
    python create_officer.py --demo     (creates demo_officer for testing)

If the password shows while you type it, that is a Git Bash limitation.
Use:   winpty python create_officer.py
"""
import getpass
import re
import sys
import uuid

from sqlmodel import select

from database import init_db, get_session, Officer
from security import hash_password

init_db()

if "--demo" in sys.argv:
    username, name, station, rank = "demo_officer", "Demo Officer", "Demo Police Station", "Sub-Inspector"
    password = "***REMOVED***"
else:
    username = input("Username (4 to 30 letters, digits, _ or .): ").strip().lower()
    if not re.fullmatch(r"[a-z0-9_.]{4,30}", username):
        sys.exit("Invalid username.")
    name = input("Officer name: ").strip()
    station = input("Police station (optional): ").strip()
    rank = input("Rank (optional): ").strip()
    password = getpass.getpass("Password (10 to 100 characters): ")
    if not (10 <= len(password) <= 100):
        sys.exit("Password must be 10 to 100 characters.")
    if getpass.getpass("Repeat password: ") != password:
        sys.exit("Passwords do not match.")

with get_session() as session:
    if session.exec(select(Officer).where(Officer.username == username)).first():
        print(f"The username {username} already exists. Nothing changed.")
        sys.exit()
    session.add(Officer(
        officer_id=uuid.uuid4().hex,
        username=username,
        password_hash=hash_password(password),
        name=name or username,
        station=station,
        officer_rank=rank,
    ))
    session.commit()

if "--demo" in sys.argv:
    print("Demo officer created.  Username: demo_officer   Password: ***REMOVED***")
else:
    print(f"Officer account created for {username}.")
