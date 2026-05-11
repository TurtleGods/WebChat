# WebChat Demo

Quick demo project for task planning and phase tracking with:

- React frontend
- FastAPI backend
- SQLite storage
- OpenAI API on the server side

## What It Does

The app is a constrained project-planning chat experience. A user can:

- describe a project or task in chat
- receive a suggested phase plan
- review and modify phases
- track phase status and due dates

The backend stores tasks, phases, chat messages, and reminder records in SQLite.

## Repository Layout

```text
frontend/   React app
backend/    FastAPI app
```

## Local Setup

### Backend

1. Create a Python virtual environment.
2. Install dependencies from `backend/requirements.txt`.
3. Copy `backend/.env.example` to `backend/.env` and set `OPENAI_API_KEY`.
4. Run:

```bash
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

From the `backend/` directory.

### Frontend

1. Install dependencies in `frontend/`.
2. Start the dev server:

```bash
npm run dev
```

## Docker

Build and run both services:

```bash
docker compose up --build
```

Frontend: `http://localhost:3000`

Backend API: `http://localhost:8000`

## Notes

- The app expects the OpenAI API key only on the backend.
- If `ALLOW_MOCK_OPENAI=true`, the backend returns deterministic demo plans without calling OpenAI.
- SQLite database file is created under `backend/data/app.db`.
