# WebChat Demo

Quick demo project for a session-based schedule chat assistant with:

- React frontend
- FastAPI backend
- SQLite storage
- OpenAI API on the server side

## What It Does

The app is a pure chat assistant. The visible conversation is temporary and can be cleared at any time.

The assistant can:

- answer normal schedule questions in chat
- look up relevant saved schedules
- help create lightweight booking records when the user asks to schedule or reserve something
- keep provider secrets on the backend only

The backend stores schedules in SQLite. Chat history is not treated as the product record.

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
cp .env.example .env
docker compose up --build
```

Frontend: `http://localhost:3000`

Backend API: `http://localhost:8000`

## Notes

- The app expects the OpenAI API key only on the backend.
- If `ALLOW_MOCK_OPENAI=true`, the backend returns deterministic mock behavior without calling OpenAI.
- SQLite database file is created under `backend/data/app.db`.
- Legacy task and phase endpoints still exist in the backend, but the current frontend uses schedules instead.
