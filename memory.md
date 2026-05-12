# Memory

## Project Summary

This project is a quick demo webchat application for schedule lookup and lightweight booking assistance.

Current stack:

- Frontend: React + Vite
- Backend: FastAPI
- Storage: SQLite
- AI: OpenAI Responses API
- Runtime packaging: Docker Compose

## Current Product Direction

The app should behave like a pure chat assistant, not a task planner bound to one selected task.

The assistant should:

- reply in Traditional Chinese
- keep chat history as temporary session context
- allow the user to clear the visible conversation at any time
- only create or query schedules when the user asks for booking, scheduling, reminders, or availability
- summarize relevant schedule results when the user asks about schedules

## Key Files

### Backend

- `backend/app/main.py`: FastAPI app entry
- `backend/app/api/routes/chat.py`: session-based chat endpoint and streaming endpoint
- `backend/app/api/routes/schedules.py`: schedule list/create API
- `backend/app/prompts.py`: OpenAI chat and schedule extraction prompts
- `backend/app/services/openai_service.py`: OpenAI streaming and schedule intent extraction
- `backend/app/models.py`: SQLite ORM models

### Frontend

- `frontend/src/App.tsx`: main session chat UI
- `frontend/src/api.ts`: API and streaming client
- `frontend/src/styles.css`: app styling

## Data Storage

SQLite database location:

- `backend/data/app.db`

Important tables:

- `schedules`
- legacy tables still present: `tasks`, `task_phases`, `task_updates`, `chat_messages`, `reminders`

Current chat history is kept in frontend state only. It is not loaded from `chat_messages`.

## Streaming Behavior

Current chat flow:

1. Frontend keeps a temporary transcript in local React state.
2. Frontend sends the latest user message plus recent session history to `/api/chat/stream`.
3. Backend detects whether the message should create/query a schedule.
4. Backend streams assistant text progressively.
5. Backend returns relevant schedules in the final SSE `done` event.

## Frontend Behavior

Current conversation behavior:

- conversation area has fixed height
- conversation auto-scrolls to bottom on new messages
- user can clear the visible conversation with the clear button
- page reload naturally starts a new transcript
- `Enter` sends the message
- `Shift+Enter` inserts a newline
- Markdown replies are rendered with `react-markdown` and `remark-gfm`

## Language Rules

The assistant is currently instructed to:

- always reply in Traditional Chinese
- format user-facing responses as readable Markdown
- avoid exposing internal JSON or database fields

## Known Important Notes

- The old task/phase API remains in the backend for compatibility, but the frontend no longer uses it.
- The frontend no longer binds chat to a selected task.
- The backend uses OpenAI on the server side only.
- If no OpenAI key is configured and `ALLOW_MOCK_OPENAI=true`, the backend returns mock chat/schedule behavior.

## Local Commands

### Frontend

From `frontend/`:

```powershell
npm.cmd install
npm.cmd run build
```

### Backend

From `backend/`:

```powershell
python -m uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

If local Python is difficult on Windows, use Docker instead.

### Docker

From repo root:

```powershell
Copy-Item .env.example .env
docker compose up --build
```

## Suggested Next Steps

- verify the backend with a working Python runtime or Docker after copying `.env.example` to `.env`
- improve schedule extraction to parse exact dates and times more reliably
- decide whether old task/phase code should be deleted or migrated later
