# Sahara Victim Support

**An anonymous, AI-assisted victim support platform for India, connecting people with verified helpers and providing a decision-support prototype for police officers.**

Sahara is a student-developed project built around a simple idea: people affected by crime should be able to access understandable information and support without first having to identify themselves or navigate complicated systems.

The platform combines a retrieval-grounded AI assistant, complaint-drafting assistance, a directory of verified helpers, private victim-helper conversations, and a separate police decision-support portal.

> **Project status: Student prototype with a deployed demonstration.**
> Sahara is not a legal authority, emergency service, counselling service, or replacement for professional advice. Its AI-generated information must be independently checked.

**Live application:** [Sahara Victim Support](https://sahara-victim-frontend.onrender.com)

---

## Contents

- [Project overview](#project-overview)
- [Features](#features)
- [Application architecture](#application-architecture)
- [Technology stack](#technology-stack)
- [Project structure](#project-structure)
- [Getting started](#getting-started)
- [Environment configuration](#environment-configuration)
- [Database](#database)
- [Knowledge base and AI retrieval](#knowledge-base-and-ai-retrieval)
- [Police decision-support module](#police-decision-support-module)
- [API overview](#api-overview)
- [Security and privacy](#security-and-privacy)
- [Testing](#testing)
- [Deployment](#deployment)
- [Limitations and responsible use](#limitations-and-responsible-use)
- [Future improvements](#future-improvements)
- [Disclaimer](#disclaimer)

---

## Project overview

Victims of crime may hesitate to seek help because of fear, social pressure, uncertainty about legal procedures, or a lack of access to trustworthy guidance.

Sahara aims to reduce these barriers by providing:

1. Anonymous access to general legal and procedural information.
2. AI-assisted guidance grounded in a curated knowledge base.
3. Assistance with preparing a complaint draft.
4. Access to a directory of manually verified helpers.
5. A private communication workflow between victims and helpers.
6. A separate police portal that provides preliminary Bharatiya Nyaya Sanhita (BNS) section suggestions.

The platform has separate workflows and permissions for victims, helpers, police officers and administrators.

## Features

### 1. Victim support

Victims can use the public-facing application without creating an account.

- **AI-guided chat:** Answers questions using retrieved content from the project's curated knowledge base.
- **Multilingual responses:** The assistant can respond in the language used by the person, subject to model capabilities.
- **Complaint drafting:** Helps turn a description of an incident into a structured complaint draft, using placeholders where information is missing.
- **Claim verification:** Checks legal or procedural claims against available knowledge-base material.
- **Urgent-situation detection:** Rule-based detection identifies potentially urgent situations and displays relevant emergency guidance independently of AI availability.
- **Helper directory:** Allows users to discover verified helpers by available profile information, such as specialization, languages and ratings.
- **Private conversations:** Provides a private-code-based workflow for communicating with a verified helper.
- **Quick Exit:** Provides a way to leave the application quickly and clear Sahara's locally maintained session state.
- **Evidence assistance:** Includes optional evidence-related functionality and image/audio input endpoints.
- **Privacy information:** Explains important privacy and safety considerations to users.

### 2. Helper portal

Helpers apply for access and must be manually reviewed before receiving verified-helper privileges.

Available workflows include:

- Helper registration and application.
- Administrator review and approval.
- Secure login and logout.
- Account profile and credential management.
- Viewing assigned conversations.
- Sending replies.
- Declining or closing conversations.
- Reporting and safety-related message handling.

The application includes checks intended to identify risky helper behaviour, including requests for money, OTPs, photographs, external contact details or in-person meetings.

### 3. Administrator portal

Administrators have separate privileges for platform oversight.

Functions include:

- Reviewing pending helper applications.
- Approving, rejecting, revoking or restoring helper access.
- Reviewing flagged or reported messages.
- Reviewing helper feedback.
- Managing legal holds on eligible records.
- Running retention and cleanup workflows.
- Reviewing police account registration requests.
- Managing controlled police-record deletion workflows.

Administrative access does not provide unrestricted access to ordinary private conversations.

### 4. Police decision-support portal

The police module is a separate prototype intended to assist with preliminary BNS research.

Features include:

- Police officer self-registration.
- Administrator approval of officer accounts.
- Officer login, logout and account settings.
- Searching official BNS section information.
- Suggesting potentially relevant sections from a case description.
- Showing supporting facts, missing elements and follow-up questions.
- Checking a proposed section against the described facts.
- Officer review and sign-off.
- Encrypted police decision-support records.
- Controlled deletion requests, reviews and legal holds.

**Important:** The module provides suggestions, not legal determinations. The officer remains responsible for verifying the law and deciding which provisions, if any, apply.

---

## Application architecture

Sahara uses a React frontend, a FastAPI backend, a relational database and Google's Gemini API for supported AI operations.

```mermaid
flowchart TD
    V[Victim interface]
    H[Helper portal]
    P[Police portal]
    A[Administrator portal]

    V --> API
    H --> API
    P --> API
    A --> API

    API[FastAPI backend]

    API --> DB[(Neon PostgreSQL<br/>Production)]
    API --> LOCAL[(SQLite<br/>Local development)]

    API --> KB[Curated knowledge base]
    API --> BNS[Official BNS section data]

    API --> AI[Google Gemini API]

    KB --> RET[Retrieval and similarity search]
    BNS --> RET
    RET --> AI
```

### Request flow

1. The frontend sends requests to the backend API.
2. The backend validates input, permissions and session state.
3. Relevant database records or knowledge-base material are retrieved.
4. AI-assisted features use the configured Gemini service where required.
5. The backend validates and processes the result before returning a response.
6. Sensitive records are handled according to the relevant access-control and retention workflows.

---

## Technology stack

| Layer | Technologies |
|---|---|
| Frontend | React 18, Vite, React Router |
| UI icons | Lucide React |
| Backend | Python, FastAPI, Uvicorn |
| Data modelling | SQLModel, SQLAlchemy, Pydantic |
| Production database | Neon PostgreSQL |
| Local database | SQLite |
| AI integration | Google Gemini API |
| Retrieval | NumPy, cosine similarity |
| Encryption | Python Cryptography (Fernet) |
| PDF processing | pypdf |
| Testing | pytest |
| Frontend deployment | Render Static Site |
| Backend deployment | Render Web Service |

---

## Project structure

```text
Sahara-Victim-Support/
│
├── backend/
│   ├── main.py
│   ├── police.py
│   ├── database.py
│   ├── retrieval.py
│   ├── security.py
│   ├── risk_classifier.py
│   ├── misuse_guard.py
│   ├── draft_intent.py
│   ├── build_index.py
│   ├── build_bns.py
│   ├── build_bns_index.py
│   ├── create_officer.py
│   ├── requirements.txt
│   └── test_*.py
│
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── components/
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
│
├── knowledge-base/
│   ├── helplines.md
│   ├── fir-filing-process.md
│   ├── evidence-preservation.md
│   ├── fraud-theft-financial-crime.md
│   ├── domestic-violence-legal-remedies.md
│   ├── workplace-harassment-posh.md
│   ├── non-consensual-image-sharing.md
│   ├── stalking-cyber-and-physical.md
│   ├── sextortion-honey-trap.md
│   ├── student-honey-trap-18plus.md
│   ├── child-sexual-abuse-pocso.md
│   └── portal-navigation-guides-v2.md
│
├── .gitignore
└── README.md
```

Generated indexes and BNS data are maintained separately under the backend data paths. They are required by the relevant retrieval and police features.

---

## Getting started

### Prerequisites

Install the following:

- Python 3.10 or newer.
- Node.js LTS and npm.
- Git.
- A Google Gemini API key for AI-powered functionality.

### 1. Clone the repository

```bash
git clone https://github.com/Nirma19/Sahara-Victim-Support.git
cd Sahara-Victim-Support
```

### 2. Set up the backend

From the repository root:

```bash
python -m venv backend/venv
```

Activate the environment.

**Windows Git Bash:**

```bash
source backend/venv/Scripts/activate
```

**macOS / Linux:**

```bash
source backend/venv/bin/activate
```

Install the pinned dependencies:

```bash
pip install -r backend/requirements.txt
```

### 3. Configure backend environment variables

Create:

```text
backend/.env
```

Use the configuration section below. Do not commit this file.

### 4. Start the backend

Run from the repository root:

```bash
uvicorn backend.main:app --reload
```

The backend will normally be available at:

- API base: `http://127.0.0.1:8000`
- Interactive API documentation: `http://127.0.0.1:8000/docs`

### 5. Start the frontend

Open a second terminal:

```bash
cd frontend
npm install
npm run dev
```

Vite normally serves the application at:

```text
http://localhost:5173
```

The development proxy forwards `/api` requests to the local backend.

### 6. Build the frontend

To verify the production frontend build:

```bash
cd frontend
npm run build
```

The generated production assets are placed in `frontend/dist/`.

---

## Environment configuration

The backend uses environment variables for credentials, database connectivity and model selection.

Create `backend/.env` locally. The following is a template, not a file to commit:

```dotenv
# Google Gemini
GEMINI_API_KEY=your_gemini_api_key

# Database
# Omit DATABASE_URL for local SQLite development.
# Hosted deployments should use the PostgreSQL connection URL.
DATABASE_URL=

# Application security
MESSAGE_KEY=your_fernet_key
ADMIN_API_KEY=your_long_random_admin_secret
POLICE_ADMIN_API_KEY=your_separate_police_admin_secret

# Optional AI model configuration
ADVISOR_MODEL=gemini-flash-latest
ADVISOR_FALLBACK_MODEL=gemini-3.1-flash-lite
```

### Configuration notes

| Variable | Purpose |
|---|---|
| `GEMINI_API_KEY` | Authenticates supported Gemini API operations. |
| `DATABASE_URL` | Selects the hosted PostgreSQL database. If omitted, the application uses its local SQLite configuration. |
| `MESSAGE_KEY` | Fernet key used for encrypted application data. |
| `ADMIN_API_KEY` | Protects administrator operations. |
| `POLICE_ADMIN_API_KEY` | Separate credential for police-administration operations. |
| `ADVISOR_MODEL` | Selects the primary configured AI model. |
| `ADVISOR_FALLBACK_MODEL` | Configures an alternative model where fallback handling is used. |

Generate a Fernet key using:

```bash
python -c "from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())"
```

**Critical configuration precautions:**

- Never commit `.env` files or paste secrets into public issues.
- Use separate, strong administrator credentials.
- Keep a secure backup of `MESSAGE_KEY`. Losing it can make previously encrypted data unreadable.
- Do not casually rotate the message-encryption key while encrypted records still depend on it.
- Use a PostgreSQL connection URL supplied by your database provider for production.
- Do not use real victim information, real case facts or production credentials in local tests.

---

## Database

Sahara supports two database configurations.

### Local development

When `DATABASE_URL` is not supplied, the backend uses SQLite.

This is convenient for local development and isolated testing.

### Production

Hosted deployments use Neon PostgreSQL through SQLAlchemy and the psycopg driver.

The database layer normalizes supported PostgreSQL URL formats and uses database-specific connection handling and compatibility logic.

The application includes database initialization and compatibility handling for the supported SQLite and PostgreSQL configurations.

**Do not run destructive test scripts or test deletion workflows against the production database.**

---

## Knowledge base and AI retrieval

The victim-facing assistant is designed to ground its responses in curated project material rather than relying entirely on the model's general knowledge.

The knowledge base covers topics such as:

- Emergency and support helplines.
- FIR filing, Zero FIR and e-FIR procedures.
- Evidence preservation.
- Fraud and financial crime.
- Government portal navigation.
- Sextortion and honey-trap scams.
- Workplace harassment and POSH.
- Domestic-violence legal remedies.
- Non-consensual image sharing.
- Stalking and cyber-related concerns.
- POCSO-related reporting information.

### Retrieval workflow

1. Knowledge-base documents are processed into searchable chunks.
2. The application uses embeddings and similarity calculations to retrieve relevant material.
3. Retrieved content is supplied as context to the AI response workflow.
4. The assistant is instructed to answer within the available source material.
5. Unsupported questions should receive an appropriate limitation rather than fabricated legal certainty.

The implementation uses NumPy-based similarity calculations rather than requiring a separate vector database.

The project also contains scripts for building and maintaining the retrieval indexes.

---

## Police decision-support module

The police portal uses a separate BNS dataset and search workflow.

The project includes parsed Bharatiya Nyaya Sanhita material covering **358 sections across 20 chapters**.

The BNS workflow is designed to:

- Search relevant sections using the case description.
- Restrict the model's context to retrieved candidate sections.
- Validate suggested section numbers against the available dataset.
- Display section titles and statutory text from the parsed source data.
- Present supporting facts, missing elements and follow-up questions.
- Allow the officer to review and sign off on the result.

The model must not be treated as the source of statutory text or as the final authority on the applicability of a provision.

The BNS source data and generated search index must be present for the relevant police functionality to operate correctly.

---

## API overview

The backend exposes REST endpoints grouped by responsibility.

| Area | Example endpoints | Purpose |
|---|---|---|
| Victim AI | `/api/chat`, `/api/verify-claim` | Chat and claim verification |
| Media input | `/api/chat-with-image`, `/api/chat-with-audio` | Image/audio-assisted chat |
| Helper applications | `/api/helper/apply`, `/api/helper/login` | Application and authentication |
| Helper account | `/api/helper/me`, `/api/helper/account` | Profile and account settings |
| Helper conversations | `/api/helper/conversations` | Inbox and conversation actions |
| Helper directory | `/api/helpers`, `/api/helpers/suggest` | Helper discovery |
| Private conversations | `/api/conversations/start` | Victim-helper conversations |
| Administration | `/api/admin/pending-helpers` | Helper application review |
| Message oversight | `/api/admin/flagged-messages` | Flagged-message review |
| Police accounts | `/api/police/register`, `/api/police/login` | Police registration and authentication |
| Police advice | `/api/police/advise`, `/api/police/check-section` | BNS decision support |
| Police records | `/api/police/records` | Officer record access |
| Police administration | `/api/admin/pending-officers` | Officer approval |
| Retention and deletion | `/api/admin/police/deletion-requests` | Controlled deletion workflows |

This table is a functional overview, not a complete API contract. For request schemas, response models and interactive exploration, run the backend and visit `/docs`.

---

## Security and privacy

Security and privacy are central design considerations because the application may process sensitive information.

The implementation includes the following controls:

| Area | Implementation |
|---|---|
| Victim access | Victim-facing guidance does not require a conventional victim account. |
| Private conversations | Private-code-based conversation access. |
| Password storage | Password hashing using PBKDF2-based security utilities. |
| Sessions | Expiring authenticated sessions for protected helper and police workflows. |
| Message protection | Encryption at rest using Fernet-based utilities. |
| Account protection | Login throttling and registration controls. |
| Role separation | Separate victim, helper, police and administrator permissions. |
| CORS | Restricted trusted origins rather than unrestricted wildcard access. |
| HTTP security | Security response headers and request-size validation. |
| Helper oversight | Risk checks, reporting and manual verification workflows. |
| Police oversight | Separate police administration, audit records and deletion approval. |
| Legal holds | Records protected from eligible deletion workflows while a hold is active. |
| Retention | Automated cleanup for eligible inactive conversations and reviewed flags. |

### Retention and deletion

The implemented retention workflows include:

- Conversations are eligible for deletion after 30 days of inactivity.
- Reviewed flagged messages are eligible for deletion after 180 days.
- Unreviewed flags and records associated with revoked helpers are retained under the configured rules.
- Legal holds prevent applicable records from being deleted through the normal deletion workflow.
- Police-record deletion uses a controlled request, review and confirmation process.

Retention behaviour depends on the record type and applicable safeguards. A retention period should not be interpreted as a guarantee that every record is automatically deleted at that exact time.

### Important privacy boundaries

- Encryption at rest is not end-to-end encryption.
- The application server necessarily processes requests and can receive network metadata such as IP addresses.
- A shared device may retain browser history or other traces.
- Quick Exit cannot guarantee removal of browser history, operating-system records, network logs or third-party extension data.
- Browser extensions with permission to read page content may access information entered into the application.
- Information submitted to an external AI provider is subject to that provider's processing and privacy terms.

Users should avoid entering unnecessary identifying details or sensitive real-case information into this student prototype.

---

## Testing

The backend includes tests for the application's security, database compatibility and core workflows.

### Install test dependencies

The pinned backend requirements include pytest.

Activate the virtual environment and move into the backend directory:

```bash
cd backend
source venv/Scripts/activate
```

For Windows Git Bash, the activation command above is appropriate. On macOS/Linux, use:

```bash
source venv/bin/activate
```

### Run the main regression suite

```bash
pytest -q \
  test_postgresql_compat.py \
  test_helper_activity_migration.py \
  test_helper_activity_routes.py \
  test_account_settings.py \
  test_legal_holds.py \
  test_deletion_workflow.py \
  test_misuse_guard.py \
  test_retrieval_failures.py
```

### Run police tests without AI calls

```bash
python test_police.py --no-ai
```

The police test suite also supports optional AI scenarios. Those tests require suitable AI configuration and may consume API quota.

### Frontend production build

From the repository root:

```bash
cd frontend
npm run build
```

Tests should use isolated test data and test credentials. Never point destructive tests at the live production database.

---

## Deployment

The demonstration deployment uses Render for hosting and Neon for PostgreSQL.

### Production components

| Component | Hosting |
|---|---|
| Frontend | Render Static Site |
| Backend | Render Web Service |
| Database | Neon PostgreSQL |
| AI services | Google Gemini API |

**Live frontend:**
https://sahara-victim-frontend.onrender.com

**Backend service:**
https://sahara-victim-support.onrender.com

### Frontend configuration

The frontend is built using Vite.

Typical production settings:

```text
Root directory: frontend
Build command: npm install && npm run build
Publish directory: dist
```

Configure the frontend API base URL using:

```text
VITE_API_BASE_URL
```

Its value should point to the deployed backend service.

The static site must have an SPA rewrite that serves `index.html` for application routes.

### Backend configuration

Typical production settings:

```text
Root directory: backend
Build command: pip install -r requirements.txt
Start command: uvicorn main:app --host 0.0.0.0 --port $PORT
```

Configure the required backend environment variables in the hosting provider's private environment settings.

### Database configuration

Set `DATABASE_URL` to the production Neon PostgreSQL connection string.

Do not commit the connection string or share it in screenshots, documentation or public issue reports.

Deployment configuration can change independently of the source code. Always verify the hosting provider's current build logs, environment variables and service health after a deployment.

---

## Limitations and responsible use

Sahara is a student prototype, not a certified public-safety or legal platform.

Known limitations include:

1. **Legal accuracy:** AI-generated legal guidance can be incomplete or incorrect. A qualified professional must verify important legal decisions.
2. **Police decision support:** The BNS advisor is not a replacement for statutory interpretation, investigation or professional legal judgment.
3. **External AI processing:** AI requests may transmit submitted content to an external provider. Do not submit real confidential case information.
4. **Helper verification:** Helper verification includes manual administrative review. It is not a guarantee of a person's conduct or professional competence.
5. **Anonymity:** Not requiring a victim account does not make a user completely anonymous at the network, device or browser level.
6. **Encryption:** Encryption at rest does not provide end-to-end confidentiality.
7. **Emergency response:** Sahara cannot dispatch emergency services or guarantee an immediate human response.
8. **Service availability:** Hosting, database connectivity, external AI quotas and third-party outages can affect availability.
9. **Evaluation:** The system requires broader independent testing, expert legal review and real-world usability evaluation before any wider deployment.
10. **Mobile and browser coverage:** Behaviour should be validated across devices, browsers and accessibility tools before a public rollout.

---

## Future improvements

Potential areas for further development include:

- Independent legal review and a larger evaluation dataset for the BNS advisor.
- Expanded multilingual interface and accessibility support.
- Stronger helper credential verification.
- Additional security and privacy assessments.
- Improved monitoring and operational observability.
- Broader automated frontend and backend integration testing.
- Better user education around safe device and browser usage.
- Carefully governed collaboration with legal-aid organisations and support professionals.

These are development goals, not claims of already completed functionality.

---

## Emergency resources in India

Sahara is not an emergency service. If someone is in immediate danger, contact the appropriate official service directly.

| Service | Number |
|---|---:|
| Emergency response | **112** |
| Women Helpline | **181** |
| Cybercrime helpline | **1930** |
| Child Helpline | **1098** |

Availability and procedures may vary. Verify current official contact information for your location.

---

## Disclaimer

Sahara Victim Support is an educational student project intended to demonstrate how technology can improve access to general support information.

It does not provide legal representation, medical care, professional counselling, police services or emergency response. Its AI-generated responses and police decision-support suggestions may be inaccurate or incomplete.

Users must independently verify important information with qualified professionals and official sources. Officers remain responsible for their own decisions and actions.

**Use fictional data for demonstrations and testing. Do not use this prototype to store or process real confidential victim or investigation records.**

---

## Project authorship

Developed as a student project with the assistance of AI coding tools.

The project includes independent implementation, integration, security hardening, testing and deployment work.

**Repository:** [Nirma19/Sahara-Victim-Support](https://github.com/Nirma19/Sahara-Victim-Support)
