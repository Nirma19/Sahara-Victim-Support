import uuid
from sqlmodel import select
from database import init_db, get_session, Helper

def seed():
    init_db()
    with get_session() as session:
        # Check if verified helpers already exist
        helpers = session.exec(select(Helper).where(Helper.status == "verified")).all()
        if len(helpers) >= 4:
            print(f"Already have {len(helpers)} verified helpers in DB.")
            return

        sample_helpers = [
            {
                "helper_id": str(uuid.uuid4()),
                "name": "Counselor Alpha",
                "credential_type": "BAR_LICENSE",
                "credential_number": "BAR-IND-90821",
                "specialty": "Legal Aid & Cyber Law Attorney",
                "languages": "English, Hindi",
                "status": "verified"
            },
            {
                "helper_id": str(uuid.uuid4()),
                "name": "Counselor Beta",
                "credential_type": "PSYCH_LICENSE",
                "credential_number": "RCI-PSY-44012",
                "specialty": "Psychological & Trauma Counselor",
                "languages": "Hindi, Marathi, English",
                "status": "verified"
            },
            {
                "helper_id": str(uuid.uuid4()),
                "name": "Counselor Gamma",
                "credential_type": "CERT_CYBER",
                "credential_number": "CERT-CYB-8819",
                "specialty": "Cyber Crime & Financial Fraud Specialist",
                "languages": "English, Tamil",
                "status": "verified"
            },
            {
                "helper_id": str(uuid.uuid4()),
                "name": "Counselor Delta",
                "credential_type": "NGO_CRISIS",
                "credential_number": "NGO-SHEL-1029",
                "specialty": "Emergency Shelter & Victim Advocate",
                "languages": "Hindi, Telugu, English",
                "status": "verified"
            }
        ]

        for h in sample_helpers:
            helper_obj = Helper(**h)
            session.add(helper_obj)
        
        session.commit()
        print("Successfully seeded 4 diverse verified helpers into sahara.db")

if __name__ == "__main__":
    seed()
