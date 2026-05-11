# Project Flow

## 1. Project Goal

Build a Dockerized webchat system with:

- React frontend
- Python backend for the demo version
- OpenAI API integration on the backend only

The product is not a general chatbot. It is a guided project/task management assistant where the AI helps users and managers:

- define a task
- break the task into phases
- estimate deadlines for each phase
- adjust phases when requirements change
- collect progress updates after each phase
- remind the user and manager through external channels

## 2. Main Roles

### User

- Creates or receives tasks
- Talks to the AI through the webchat UI
- Reviews phase plans
- Reports progress or completion for each phase
- Requests changes to task phases and deadlines

### Manager

- Reviews task plan created with AI support
- Confirms or adjusts deadlines
- Receives reminders and status updates
- Tracks whether a phase is completed or postponed

### AI Assistant

- Guides task creation
- Suggests phases and durations
- Suggests what should be done in each phase
- Updates plans when the user asks for changes
- Summarizes progress for the user and manager

## 3. Product Scope

### In Scope

- Webchat interface for user and manager interactions
- Backend service that calls OpenAI
- Prompt constraints so the AI stays within task-planning behavior
- Task creation and phase generation
- Phase editing by natural language
- Progress reporting after each phase
- Reminder notifications by email or chat channel
- Docker-based local deployment

### Out of Scope For First Version

- Fully autonomous agent actions outside approved workflows
- Complex enterprise workflow engines
- Direct browser-to-OpenAI calls
- Multi-tenant enterprise permission model unless later requested

## 4. Core User Flow

### Flow A: Create a New Task

1. User opens the webchat UI.
2. User describes a project or task goal.
3. Backend sends the request to OpenAI with a constrained system prompt.
4. AI returns:
   - task summary
   - recommended phases
   - expected duration for each phase
   - suggested deliverables for each phase
5. User reviews and edits the result through chat.
6. Manager reviews and confirms or changes the plan.
7. Final task plan is saved.

### Flow B: Modify an Existing Task

1. User asks the AI to change a phase, deadline, or deliverable.
2. Backend loads the current task context.
3. AI proposes the updated phase plan.
4. User or manager confirms the change.
5. Updated task plan is saved and reminders are recalculated.

### Flow C: Report Phase Progress

1. Reminder is sent when a phase deadline approaches or arrives.
2. User replies in the webchat UI.
3. User marks the phase:
   - completed
   - delayed
   - blocked
4. AI summarizes the update for the manager.
5. If delayed, AI suggests a new timeline or next action.
6. Manager receives the result through the selected notification channel.

### Flow D: Ongoing Reminder Cycle

1. Scheduler checks upcoming deadlines.
2. System identifies tasks requiring reminders.
3. Notification service sends reminders to user and manager.
4. Reminder response is captured in the app or external channel integration.
5. Task status is updated.

## 5. System Flow

### Frontend Flow

1. User logs in or enters the app.
2. User opens a task or starts a new one.
3. Chat UI sends user messages to backend.
4. Frontend renders:
   - chat transcript
   - task summary
   - phase list
   - deadlines
   - status history
5. Frontend provides controls for:
   - approve task plan
   - edit phase
   - mark phase result
   - view reminders and notifications

### Backend Flow

1. Receive frontend request.
2. Validate request and user role.
3. Load task context and existing phase data.
4. Build constrained OpenAI prompt.
5. Call OpenAI API.
6. Parse structured AI output.
7. Save task updates and chat history.
8. Return normalized response to frontend.

### Notification Flow

1. Scheduler runs at fixed intervals.
2. Backend checks phase deadlines.
3. Backend creates pending reminders.
4. Notification provider sends messages by:
   - email
   - Telegram
   - LINE
5. Delivery result is logged.

## 6. Main Functional Modules

### Module 1: Chat Interface

- Chat window
- Task-oriented prompt experience
- Phase update actions
- Transcript and status rendering

### Module 2: OpenAI Orchestration

- System prompt and behavior constraints
- Structured output for tasks and phases
- Task update and summarization logic

### Module 3: Task Management

- Task entity
- Phase entity
- Status tracking
- Deadline updates
- Manager approval flow

### Module 4: Reminder Service

- Deadline scheduler
- Notification queue
- Provider integrations
- Delivery logs

### Module 5: Persistence

- Users
- Managers
- Tasks
- Task phases
- Chat history
- Reminder logs

## 7. Suggested MVP Flow

Build the first version in this order:

1. React frontend with a basic webchat UI
2. Backend chat endpoint connected to OpenAI
3. Fixed system prompt that limits AI behavior to task planning
4. Structured task and phase generation
5. Save tasks and phases to a database
6. Allow phase editing through chat
7. Add progress reporting and phase status updates
8. Add reminder scheduler
9. Add one notification channel first
10. Package frontend and backend with Docker

## 8. Recommended Initial Technical Direction

### Frontend

- React
- TypeScript
- Simple component-based architecture

### Backend

Preferred default:

- Python FastAPI

Alternative if the project later shifts toward a longer-lived enterprise service:

- ASP.NET Core Web API

### Data

- Start with a relational database
- SQLite is the recommended storage for the demo version
- Use SQLite to store tasks, phases, chat history, status updates, and reminder records
- JSON files should be limited to config, seed data, or prompt templates if needed
- PostgreSQL is a good target if the app grows

### AI Integration

- OpenAI API from backend only
- Configurable model selection
- Structured response parsing for phases, durations, and summaries

### Notifications

Start with one channel first:

- email

Then expand to:

- Telegram
- LINE

## 9. Key Product Constraints

- The AI must follow a restricted product-specific prompt
- Users should not use it as an unrestricted general-purpose assistant
- Phase updates must remain editable by users and managers
- Reminder behavior must support postponement and re-planning
- The system should keep a clear history of task changes

## 10. Important Open Decisions

These still need explicit guidance before implementation:

1. Decide whether authentication is needed in the first version
2. Decide whether manager and user are separate accounts or just separate roles
3. Choose the first notification channel
4. Decide whether OpenAI output must be strict JSON
5. Decide whether chat history is stored fully or summarized

## 11. Delivery Plan

### Phase 1: Foundation

- Finalize FastAPI-based backend structure
- Finalize SQLite data model
- Finalize AI prompt boundaries
- Finalize MVP scope

### Phase 2: Core Chat Product

- Build frontend chat UI
- Build backend OpenAI endpoint
- Support task and phase generation

### Phase 3: Task Lifecycle

- Save tasks
- Edit phases
- Update deadlines
- Record progress and postponements

### Phase 4: Notification Layer

- Add scheduler
- Add reminder flow
- Add first notification provider

### Phase 5: Packaging

- Add Dockerfiles
- Add docker-compose
- Validate local end-to-end startup

## 12. Implementation Rule

Do not start coding from this file alone.

Use this file as the source document for the next step:

- convert open decisions into explicit requirements
- choose the stack
- define database entities
- define API contracts
- then start scaffolding
