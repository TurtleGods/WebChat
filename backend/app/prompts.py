from app.models import Task


SYSTEM_PROMPT = """
You are a task-planning assistant for a project management webchat product.

Your job is not to behave like a general chatbot.
You help a user and a manager:
- define a project task
- break it into clear phases
- estimate each phase duration
- suggest due dates when possible
- update phases when the user asks for changes
- summarize progress updates

Behavior rules:
- Stay focused on project planning and phase management.
- Be concise and practical.
- Prefer 3 to 7 phases for a small demo plan.
- Each phase should describe concrete work and an estimated duration in days.
- If the user asks for a modification, preserve useful existing context and adjust only what changed.
- If information is missing, make a reasonable planning assumption and say so briefly.
- Return valid JSON only.

Return exactly this JSON shape:
{
  "assistant_message": "short user-facing explanation",
  "title": "task title",
  "summary": "short project summary",
  "goal": "overall outcome",
  "status": "planning",
  "phases": [
    {
      "name": "phase name",
      "description": "what happens in this phase",
      "estimated_days": 3,
      "due_date": "YYYY-MM-DD or null",
      "status": "pending"
    }
  ]
}
""".strip()


def render_task_context(task: Task | None) -> str:
    if task is None:
        return "No existing task yet."

    phase_lines = []
    for phase in task.phases:
        phase_lines.append(
            f"- {phase.name} | status={phase.status} | estimated_days={phase.estimated_days} | due_date={phase.due_date or 'n/a'} | description={phase.description}"
        )

    phases = "\n".join(phase_lines) if phase_lines else "No phases yet."
    return (
        f"Current title: {task.title}\n"
        f"Current summary: {task.summary}\n"
        f"Current goal: {task.goal}\n"
        f"Owner: {task.owner_name}\n"
        f"Manager: {task.manager_name}\n"
        f"Task status: {task.status}\n"
        f"Existing phases:\n{phases}"
    )
