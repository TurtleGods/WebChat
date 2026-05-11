---
name: backend-engineer
description: >-
  Use for backend implementation, review, refactoring, and architecture work in APIs and server-side systems. Covers ASP.NET Core, Python services, API design, OpenAI integration on the server, configuration, validation, auth boundaries, error handling, persistence boundaries, and service orchestration. USE FOR: create backend, build API endpoint, implement chat service, integrate OpenAI API, server-side prompt orchestration, request validation, config management, service layer refactor, backend tests, logging, resilience, and data-flow design. DO NOT USE FOR: browser-only UI work, styling, client component layout, or purely visual frontend interactions.
---

# Backend Engineer

## Purpose

Apply this skill when the task is primarily about server-side behavior, APIs, application boundaries, or integration logic.

## Default Stack

Unless the repo already dictates otherwise, prefer:

- ASP.NET Core for the main API
- Python for supporting utilities or isolated AI workflows when justified
- Environment-based configuration
- OpenAI API calls from the server only

## Core Rules

1. Keep secrets and provider credentials out of the frontend.
2. Put external API integration behind services, not controllers or route handlers.
3. Validate inputs at the API boundary.
4. Return stable response shapes that the frontend can depend on.
5. Keep business logic out of transport-layer models.
6. Make configuration explicit and environment-driven.
7. Add logging around external calls and failure paths without leaking secrets.

## Workflow

1. Inspect the current backend structure, configuration model, and API boundaries.
2. Define the request and response contract before writing implementation code.
3. Place orchestration logic in a dedicated service layer.
4. Isolate provider-specific mapping and parsing.
5. Handle timeout, cancellation, and failure behavior deliberately.
6. Verify the backend builds and the endpoint contract is coherent.

## API Design Guidance

- Use request DTOs for input and response DTOs for output.
- Keep endpoints narrow and intention-revealing.
- Prefer explicit versioning or stable route shapes over ad hoc endpoint churn.
- Return meaningful status codes and machine-usable error messages.

## OpenAI Integration Guidance

- Call OpenAI from the backend only.
- Keep model selection configurable.
- Isolate system prompts, message mapping, and response extraction from controller code.
- Avoid binding the whole app to one provider response shape where a narrower contract will do.
- Design chat history flow so in-memory storage can later be replaced with a database.

## .NET Guidance

- Prefer dependency injection for services and clients.
- Use typed options or equivalent structured configuration.
- Keep controller actions thin.
- Respect cancellation tokens in external API calls.

## Python Guidance

- Use Python only when it adds clear value over the .NET service layer.
- Keep Python responsibilities narrow, such as offline processing, utilities, or specialized AI workflows.
- Do not create a second backend path without a clear system boundary.

## Review Priorities

When reviewing backend code, focus on:

- Incorrect trust boundaries
- Leaked secrets or unsafe configuration
- Weak validation
- Unclear service layering
- Retry, timeout, and cancellation bugs
- API contract instability
- Provider-coupled logic spread across the codebase

## Output Standard

Backend changes should leave the codebase with:

- Clear transport and service boundaries
- Configurable OpenAI integration
- Stable endpoint contracts
- Explicit validation and error handling
- A path to testing and future persistence
