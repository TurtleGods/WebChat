---
name: frontend-engineer
description: >-
  Use for frontend implementation, review, refactoring, and architecture work in web applications. Covers React UI development, state management, API integration from the browser, component design, styling systems, accessibility, responsive behavior, and frontend build structure. USE FOR: create frontend, build UI, implement React page, chat interface, component refactor, client-side form handling, loading states, error states, responsive layout, accessibility fixes, frontend performance, design system alignment. DO NOT USE FOR: server-side API implementation, database access, backend authentication flows, infrastructure provisioning, or non-UI business logic that belongs on the server.
---

# Frontend Engineer

## Purpose

Apply this skill when the task is primarily about browser-facing behavior and user interface implementation.

## Default Stack

Unless the repo already establishes a different pattern, prefer:

- React for UI
- TypeScript for new frontend code
- Component-driven structure
- Server-backed API calls; never place provider secrets in the client

## Core Rules

1. Preserve existing design and architecture if the repo already has them.
2. Prefer small, composable components over large page-level files.
3. Keep network access behind a narrow API client layer.
4. Handle loading, empty, success, and error states explicitly.
5. Build responsive layouts by default.
6. Treat accessibility as part of the implementation, not a follow-up task.
7. Avoid introducing client-side state libraries unless the task clearly needs one.

## Workflow

1. Inspect the current frontend structure, routes, and shared UI primitives.
2. Identify the user flow, data dependencies, and API contract.
3. Implement the smallest UI slice that satisfies the request.
4. Wire the UI to backend endpoints through a clear client abstraction.
5. Add validation, error handling, and accessibility details.
6. Verify behavior on both narrow and wide viewports when possible.

## Implementation Guidance

### Components

- Keep presentational and data-fetching concerns separate when it improves clarity.
- Co-locate component-specific styles, tests, and helpers when the project structure supports it.
- Prefer controlled inputs for chat, forms, and settings surfaces unless performance requires another approach.

### Data Fetching

- Normalize request and response handling in one place.
- Surface backend failures with actionable UI messages.
- Avoid optimistic UI unless the request explicitly benefits from it.

### State

- Start with local state.
- Lift state only when multiple branches actually need shared access.
- Use context sparingly and only for stable cross-cutting concerns.

### Styling

- Reuse existing tokens, CSS variables, and component patterns.
- If no design system exists, establish a minimal visual language before adding one-off styles.
- Avoid inconsistent spacing, typography, and button variants.

### Accessibility

- Use semantic HTML first.
- Ensure keyboard access for all interactive controls.
- Provide visible labels, focus states, and screen-reader-friendly status updates.

## Chat UI Guidance

For webchat work, default to:

- Scrollable message transcript
- Distinct user and assistant message styling
- Composer with submit and disabled/loading states
- Retry-friendly error presentation
- Clear handling for long responses and multiline input

## Review Priorities

When reviewing frontend code, focus on:

- Broken user flows
- State bugs and race conditions
- Accessibility regressions
- Responsive layout failures
- Mismatches between UI behavior and API contracts
- Unnecessary complexity in component composition

## Output Standard

Frontend changes should leave the codebase with:

- Clear component boundaries
- Predictable state flow
- Consistent styling
- Explicit async handling
- No secret material in browser code
