# AGENT.md

## Purpose

This repository is reserved for a future webchat project that will use:

- React for the frontend
- .NET for the primary backend service
- Python when a later requirement clearly benefits from it
- OpenAI API for chat and agent capabilities

Do not scaffold or start the project until the user provides detailed guidance.

## Current Rule

The workspace must remain in a planning state until explicit build instructions are provided.

Allowed now:

- Create and refine guidance documents
- Define architecture options
- Propose folder structure
- Prepare implementation notes

Not allowed now:

- Scaffold frontend or backend code
- Install packages
- Generate project templates
- Create build pipelines
- Add runtime configuration files unless the user asks

## Default Technical Direction

When implementation begins, prefer this baseline unless the user redirects it:

- Frontend: React with a modern toolchain
- Backend: ASP.NET Core Web API
- Python: optional for utilities, AI workflows, or background processing
- OpenAI integration: server-side only; never expose the API key in the browser

## Architecture Principles

- Keep the OpenAI API key on the backend only
- Separate UI concerns from API orchestration
- Keep chat session state explicit and easy to swap between in-memory and persistent storage
- Favor simple, production-credible structure over premature abstractions
- Make model name, API base URL, and system prompt configurable

## Expected Future Deliverables

When the user gives the build guidance, work should likely produce:

- A frontend chat interface
- A backend chat endpoint that calls OpenAI
- Environment-based configuration
- Local development instructions
- A minimal error-handling and loading-state UX
- Documentation for setup and extension

## Suggested Repository Layout

If the user approves implementation later, this layout is a reasonable default:

```text
/
  AGENT.md
  README.md
  frontend/
  backend/
  docs/
```

## Collaboration Rules For Future Work

- Confirm the requested stack before generating code if the user changes direction
- Keep changes narrow and traceable
- Prefer backend-mediated OpenAI calls over direct browser calls
- Document assumptions when user guidance is incomplete
- Verify builds when tooling is available
- Do not add features that were not requested

## OpenAI Integration Rules

- Use the latest official OpenAI guidance available at implementation time
- Prefer current API patterns over legacy ones when starting fresh
- Keep prompts, model selection, and response parsing isolated from UI code
- Make it easy to switch models through configuration

## Waiting State

No project files other than this guidance document should be created until the user provides the next instruction set.
