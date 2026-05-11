# Memory

## Project Summary

This project is a quick demo webchat application for task planning and reminders.

Current stack:

- Frontend: React + Vite
- Backend: FastAPI
- Storage: SQLite
- AI: OpenAI Responses API
- Runtime packaging: Docker Compose

## Current Product Direction

The chat experience is intentionally constrained.

The assistant should:

- greet the user
- ask what task or reminder they want help with
- stay focused on that task
- reply in Traditional Chinese
- format user-facing responses as readable Markdown

The UI is currently conversation-first. The old phase side panel was removed from the frontend.

## Key Files

### Backend

- `backend/app/main.py`: FastAPI app entry
- `backend/app/api/routes/chat.py`: chat endpoints, including streaming
- `backend/app/api/routes/tasks.py`: task retrieval and update routes
- `backend/app/prompts.py`: OpenAI system prompts
- `backend/app/services/openai_service.py`: OpenAI streaming and planning logic
- `backend/app/models.py`: SQLite ORM models

### Frontend

- `frontend/src/App.tsx`: main conversation UI
- `frontend/src/api.ts`: API and streaming client
- `frontend/src/styles.css`: app styling

## Data Storage

SQLite database location:

- `backend/data/app.db`

Main tables:

- `tasks`
- `task_phases`
- `task_updates`
- `chat_messages`
- `reminders`

Chat history is stored in `chat_messages`.

## Streaming Behavior

Current chat flow:

1. Frontend sends the user message to `/api/chat/stream`
2. Backend streams assistant text progressively
3. Frontend renders assistant output incrementally
4. After stream completion, backend converts that turn into structured task data and stores it

This means the user sees natural conversation first, while SQLite still receives structured task information afterward.

## Frontend Behavior

Current conversation behavior:

- conversation area has fixed height
- conversation auto-scrolls to bottom on new messages
- user can scroll upward to inspect older messages
- `Enter` sends the message
- `Shift+Enter` inserts a newline
- Markdown replies are rendered with `react-markdown` and `remark-gfm`

## Language Rules

The assistant is currently instructed to:

- always reply in Traditional Chinese
- avoid English or Simplified Chinese unless explicitly requested
- present plans as readable Markdown
- avoid exposing raw internal fields like `status=pending`

## Known Important Notes

- Backend prompt and OpenAI service files had encoding/garbling issues before; they were rewritten cleanly.
- The frontend no longer shows the phase side panel, but the backend still stores task phases.
- The backend uses OpenAI on the server side only.
- If no OpenAI key is configured and `ALLOW_MOCK_OPENAI=true`, the backend returns mock planning behavior.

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
docker compose up --build
```

## Suggested Next Steps

- restart backend after prompt or OpenAI service changes
- verify new chat turns after prompt changes instead of relying on old stored messages
- improve prompt output consistency further if plan formatting still drifts
- decide later whether to expose structured phases again in a better UI
