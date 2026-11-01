# Sahara

**An anonymous, AI-guided support platform for victims of crime in India, with a verified helper network and a decision-support prototype for police.**

Many victims stay silent because of fear, shame, or not knowing where to go. Sahara gives immediate, judgment-free guidance grounded in verified sources, helps people draft a complaint, and, when they are ready, connects them privately to a vetted counselor, lawyer or NGO worker. Victims never need an account.

> **Status: student prototype.** Not legal advice and not an emergency service. If you are in danger, call **112** (women's helpline: **181** or **14490**, cybercrime: **1930**, child helpline: **1098**).

## Contents

- [What it does](#what-it-does)
- [Screenshots](#screenshots)
- [How it works](#how-it-works)
- [Safety and privacy design](#safety-and-privacy-design)
- [Tech stack](#tech-stack)
- [Project structure](#project-structure)
- [Getting started](#getting-started)
- [Tests](#tests)
- [Limitations](#limitations)
- [Roadmap](#roadmap)
- [Development notes](#development-notes)
- [Disclaimer](#disclaimer)

## What it does

### For victims (no login)

- **Grounded AI chat.** Answers come only from a curated knowledge base of 12 documents: helplines, FIR filing (standard, zero and e-FIR), evidence preservation, fraud and financial crime, portal walk-throughs, sextortion and honey-trap scams, workplace harassment (POSH), domestic-violence legal remedies, non-consensual image sharing, stalking, and child sexual abuse reporting (POCSO). If the sources do not cover a question, the assistant says so instead of guessing. Replies follow the language the person writes in. Image and voice input are supported (backend tested; browser testing pending).
- **Urgent-situation detection.** A keyword classifier (English, Hindi and Hinglish) shows only the relevant emergency numbers. It works even when the AI service is down.
- **Complaint draft generator.** Turns a short description into a formal complaint with `[BRACKETS]` where personal details are missing.
- **Chat guard.** Off-topic or manipulative messages get a polite redirect, then up to three warnings. Warnings fade slowly after a run of genuine messages. Emergency numbers stay visible even when a chat is paused.
- **Claim check.** The complaint screen can check a legal or procedural claim against the knowledge base (supported, contradicted, not covered, or "check failed" when the AI is unavailable).
- **Private conversations with verified helpers.** Text only, 18+ confirmation, a private code instead of an account (see below).
- **Quick Exit.** One click leaves the site, steps back through Sahara's own history entries, and clears what Sahara stored on the device and the clipboard.
- **Light and dark mode, emergency call popups for computers, opt-in "save a copy to your device" for evidence.**

### For helpers (`/helper`)

Apply with credentials and a Code of Conduct, wait for manual verification, then log in to an inbox. Reply, decline or close conversations. Messages are checked for risky behavior (asking for money, sharing phone numbers or links, arranging to meet, asking for OTPs or photos).

### For administrators (`/admin`)

Review helper applications (approve, reject, revoke, restore), see flagged and reported messages, read ratings, and run retention clean-up. Admins cannot open conversations. They see only the copies that are flagged or reported.

### Police section advisor, prototype (`/police`)

For an officer describing the facts of a case: suggests Bharatiya Nyaya Sanhita (BNS) sections with the facts that support each one, the elements still missing, and questions to ask the complainant. It can also check a section the officer plans to use. The officer signs off, and an encrypted audit record is saved. Decision support only. See [Limitations](#limitations).

## Screenshots

Add your own captures to `docs/screenshots/`.

| | |
|---|---|
| ![Home](docs/screenshots/home.png) | ![AI chat](docs/screenshots/chat.png) |
| ![Complaint draft](docs/screenshots/draft.png) | ![Helper directory](docs/screenshots/directory.png) |
| ![Private code](docs/screenshots/private-code.png) | ![Private chat](docs/screenshots/private-chat.png) |
| ![Helper portal](docs/screenshots/helper-portal.png) | ![Admin dashboard](docs/screenshots/admin.png) |
| ![Police advisor](docs/screenshots/police.png) | |

## How it works

```mermaid
flowchart LR
  V[Victim site] --> API
  H[Helper portal] --> API
  P[Police portal] --> API
  A[Admin dashboard] --> API
  API[FastAPI backend] --> DB[(SQLite)]
  API --> KB[Knowledge base: 12 documents, embedded]
  API --> BNS[Official BNS text: 358 sections, embedded]
  API --> G[Gemini API: embeddings and answers]
```

**Retrieval-grounded answers.** Each document is split by heading and embedded. For a question, the backend finds the closest chunks by cosine similarity and asks the model to answer only from them. One model call classifies intent (genuine, off-topic, adversarial) and writes the reply, which saves quota.

**Police advisor.** The official English text of the BNS is parsed from the official PDF by a script that checks its own result (358 sections, 20 chapters). For a case, the advisor searches those sections by meaning, shows the model only the closest ten, and **discards any section number the model returns that it was not shown**. Titles and official text always come from the parsed file, never from the model.

## Safety and privacy design

| Decision | Why |
|---|---|
| No accounts for victims. A private code opens a conversation, and only a hash of it is stored. | Nothing identifies the victim, and a database leak does not reveal the code. |
| The code and the chat live only in the browser's memory. | A shared device keeps nothing. Quick Exit and a page refresh forget everything. |
| Messages are encrypted at rest and auto-deleted after 30 days of inactivity. | Limits what a stolen database file exposes and how long data exists. |
| Admins cannot open conversations. A report copies only the last 6 messages. | Protects victims from the platform's own staff while still allowing abuse review. |
| Rule-based checks on helper messages, plus a background AI fact-check. | Works without quota. Warns victims about payment requests, contact details, meetings and OTP or photo requests. |
| Helpers: hashed passwords (PBKDF2), expiring session tokens, login throttling, Code of Conduct, manual verification. | The main risk to this kind of platform is a bad actor posing as a helper. |
| 18+ gate for messaging. Child-abuse reporting points to Childline (1098) and a trusted adult. | A minor's protection needs adult involvement, so the anonymous flow is not copied for them. |
| Police advisor: guard against invented section numbers, officer sign-off, facts stored encrypted and hidden from admins. | The cost of a wrong legal suggestion is high, so a human stays responsible. |
| Risk banner, emergency numbers and claim-check fail-safes work when the AI is unavailable. | Safety information must not depend on a third-party service. |
| Sensitive text boxes (AI chat, private chat, helper replies, complaint details, police facts) opt out of browser grammar and writing tools. | Those tools can send what you type to their own servers. The attributes are Grammarly's own opt-out signal. Other tools may ignore them, and no website can block an extension a user has installed, so the app advises a private window. |
| The helper directory shows only specialty, languages and rating. Helper names, location and the IP used to apply are visible to admins only, and applicants are told so on the form. | Protects privacy while keeping helpers accountable. |
| Conversations are deleted 30 days after the last activity. Reviewed flags are deleted after 180 days. Unreviewed flags and flags about revoked helpers are kept. | Data minimisation without losing evidence of wrongdoing. |

## Tech stack

- **Backend:** Python, FastAPI, SQLModel with SQLite, NumPy (cosine similarity, no vector database), `cryptography` (Fernet), `pypdf`.
- **AI:** Google Gemini API (embeddings and answers). The answer model is configurable (`ADVISOR_MODEL`).
- **Frontend:** React and Vite, `react-router-dom`, `lucide-react`.

## Project structure

```
backend/
  main.py                 victim chat, helpers, conversations, admin endpoints
  police.py               police section advisor
  database.py             SQLModel tables
  retrieval.py            embedding search over the knowledge base
  security.py             password hashing, tokens, message encryption
  risk_classifier.py      urgent-situation keywords (English, Hindi, Hinglish)
  misuse_guard.py         off-topic and adversarial chat handling
  draft_intent.py         detects "write this as a complaint"
  build_index.py          builds the knowledge-base index
  build_bns.py            parses the official BNS PDF (with a self-check)
  build_bns_index.py      builds the BNS search index (resumable)
  create_officer.py       creates police officer accounts
  reset_test_data.py      wipes data and adds demo helpers (asks you to type DELETE)
  test_conversations.py   end-to-end test of private conversations
  test_police.py          end-to-end test of the police advisor
  diagnose_police.py      times each stage of the advisor (finds slow or failing parts)
  list_models.py          lists the AI models your key can use
knowledge-base/           12 verified documents (with review dates)
frontend/src/components/  screens: Entry, Chat, DraftGenerator, HelperDirectory,
                          PrivateChat, HelperApplication, HelperPortal,
                          PolicePortal, AdminDashboard
```

## Getting started

Requirements: Python 3.10+, Node.js (LTS), a Gemini API key from [aistudio.google.com](https://aistudio.google.com).

### Backend

```bash
cd backend
python -m venv venv
source venv/Scripts/activate          # Windows Git Bash. macOS/Linux: source venv/bin/activate
pip install fastapi uvicorn google-genai python-dotenv sqlmodel numpy python-multipart cryptography pypdf httpx
```

Create `backend/.env`:

```
GEMINI_API_KEY=your_key
ADMIN_API_KEY=choose-a-long-random-secret
MESSAGE_KEY=<run the command below>
```

```bash
python -c "from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())"
```

Keep a private backup of `MESSAGE_KEY`. If it is lost, saved messages cannot be read.

Optional settings: `ADVISOR_MODEL` (the AI model the police advisor uses, default `gemini-flash-latest`) and `ADVISOR_TIMEOUT_SECONDS` (default 60). The frontend dev server proxies `/api` requests to `http://127.0.0.1:8000`.

```bash
python build_index.py                 # embeds the knowledge base
python reset_test_data.py             # demo helpers (type DELETE when asked)
uvicorn main:app --reload             # http://127.0.0.1:8000/docs
```

### Frontend

```bash
cd frontend
npm install
npm run dev                           # http://localhost:5173
```

Pages: `/` (victims), `/become-helper`, `/helper`, `/admin`, `/police`.

### Police advisor data (optional)

1. Download the **English** Bharatiya Nyaya Sanhita, 2023 PDF from an official site in your browser (indiacode.nic.in or mha.gov.in). Save it as `backend/data/bns.pdf`.
2. ```bash
   python build_bns.py          # prints a self-check; expect 358 sections
   python build_bns_index.py    # resumable; takes several minutes on the free tier
   python create_officer.py --demo
   ```

### Demo accounts (local demo data only)

| Role | Login |
|---|---|
| Helper | `demo_legal` / `DemoHelper#2026` |
| Officer | `demo_officer` / `***REMOVED***` |
| Admin | the `ADMIN_API_KEY` from your `.env` |

## Tests

With the backend running:

```bash
python test_conversations.py          # private conversations, safety flags, deletion, ratings
python test_police.py --no-ai         # login, official-text lookup, sign-off, audit record, admin view
python test_police.py --quick         # adds one AI scenario and two section checks
python test_police.py                 # adds three more fictional scenarios
```

The AI tests use real model calls. The free Gemini plan allows only a small number of requests a day. The police tests also need the optional BNS data and `python create_officer.py --demo` (run it again after any `reset_test_data.py`).

## Limitations

- **Prototype.** Not reviewed by a lawyer. The police advisor was tried on only a few fictional cases, and the BNS parse was spot-checked against the PDF for a handful of sections. It needs expert review and a larger evaluation set before anyone relies on it.
- **Police advisor scope.** BNS only (offences on or after 1 July 2024). It does not decide cognizable or bailable status, and it does not cover IPC cases.
- **Real case data must not be used.** Facts typed into the advisor are sent to an outside AI service.
- **Anonymity has limits.** The server sees IP addresses at the network level. Messages are encrypted at rest but are not end-to-end encrypted. A shared device can still keep browser history. Quick Exit cannot delete history entries, so private browsing is advised.
- **Free-tier AI limits.** Quotas, slow responses and 503 or 504 errors affect every AI feature. Turn on billing before showing it to others.
- **Image and voice chat.** Tested through the API, not yet through the browser UI.
- **English-only interface.** Chat replies follow the language the person writes in, but the buttons, labels and notices are English.
- **Phones.** The screens were built to be mobile-friendly but have not been tested on real phones yet.
- **Browser extensions.** Sensitive text boxes carry Grammarly's opt-out attributes. Other tools may ignore them. No website can block an extension a user has installed: one with page access can read what is typed, including a private chat and a private code that was copied to the clipboard. Browsers turn extensions off in private windows by default, so use one on a trusted device. Police officers should use a managed browser profile with no extensions.
- **Not deployment-ready.** Needs HTTPS, restricted CORS, no-access-log, proxy-aware IP handling, rate limiting on public endpoints, a legal review of how helper and officer data is kept, and a database beyond SQLite.
- **Helper verification is manual** (an admin checks the credential number). There is no document upload.

## Roadmap

- Legal review and a 20-case evaluation set for the police advisor
- Admin view of police audit records
- Deployment hardening, then a small pilot with friends and a counselor
- Real-time messaging instead of polling
- Document upload and stronger verification for helpers
- Analytics for NGOs and researchers (anonymized, aggregated)

## Development notes

- Any new text box that may hold sensitive text (a victim's words, case facts, helper replies) should carry the same three opt-out attributes used elsewhere: `data-gramm="false" data-gramm_editor="false" data-enable-grammarly="false"`.
- Use fictional data only in demos and tests.
- Large changes are written as patch scripts with a built-in self-check, so a mismatch changes nothing.

## Disclaimer

Sahara provides general information and does not replace a lawyer, counselor, police officer or emergency service. The police advisor is decision support only. The officer remains responsible for every section chosen.

Developed as a student project with the help of AI coding assistants. Design decisions, testing and review are my own.
