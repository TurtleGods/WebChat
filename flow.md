# Project Flow

## 1. Product Goal

Build a Dockerized webchat system where the first screen is a pure chat assistant.

The assistant is not bound to one task, one plan, or one saved conversation. A user can start fresh each time, clear the visible chat, and still ask the assistant to find or create schedule records when needed.

## 2. Main Behavior

### Chat Session

1. User opens the webchat UI.
2. Frontend starts with a short assistant greeting.
3. Chat messages are kept in frontend state for the current browser session.
4. User can clear the chat at any time.
5. Backend receives the latest message plus recent session history only for context.

### Schedule Query

1. User asks about schedule, availability, reminders, or bookings.
2. Backend searches saved `schedules`.
3. Backend passes relevant records to OpenAI as context.
4. Assistant replies in Traditional Chinese with the matching results or asks for a narrower query.

### Booking Creation

1. User asks to book, reserve, arrange, or schedule something.
2. Backend extracts a lightweight schedule action.
3. If the request is clear enough, backend creates a `schedules` row.
4. Assistant confirms what was captured and asks for missing details when needed.

## 3. Current Architecture

### Frontend

- `frontend/src/App.tsx`: session chat UI and schedule sidebar
- `frontend/src/api.ts`: chat streaming and schedule API client
- `frontend/src/styles.css`: app styling

### Backend

- `backend/app/api/routes/chat.py`: session chat and streaming endpoints
- `backend/app/api/routes/schedules.py`: schedule list/create endpoints
- `backend/app/services/openai_service.py`: OpenAI chat streaming and schedule intent extraction
- `backend/app/prompts.py`: chat and extraction prompts
- `backend/app/models.py`: SQLAlchemy models

## 4. Persistence

Current primary table:

- `schedules`

Legacy tables still exist for compatibility:

- `tasks`
- `task_phases`
- `task_updates`
- `chat_messages`
- `reminders`

The current frontend no longer uses the legacy task flow.

## 5. Open Decisions

1. Whether to delete legacy task/phase code or keep it as a separate module.
2. Whether schedule extraction should require user confirmation before saving.
3. Which notification channel should be added first if reminders become active.
4. Whether to add authentication and per-user schedule ownership.
