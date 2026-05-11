import json
from datetime import date, timedelta

from openai import OpenAI

from app.core.config import settings
from app.models import Task
from app.prompts import SYSTEM_PROMPT, render_task_context
from app.schemas import PlanningPhase, PlanningResult


def _extract_json(text: str) -> dict:
    text = text.strip()
    if text.startswith("```"):
        lines = text.splitlines()
        if len(lines) >= 3:
            text = "\n".join(lines[1:-1]).strip()
    return json.loads(text)


def _mock_plan(message: str, task: Task | None, user_name: str, manager_name: str) -> PlanningResult:
    base = date.today()
    title = task.title if task else "Demo Project Plan"
    goal = task.goal if task else message.strip()
    phases = [
        PlanningPhase(
            name="Clarify scope",
            description="Confirm the task goal, audience, constraints, and success criteria.",
            estimated_days=2,
            due_date=(base + timedelta(days=2)).isoformat(),
        ),
        PlanningPhase(
            name="Build first draft",
            description="Create the first workable version and review the main gaps.",
            estimated_days=4,
            due_date=(base + timedelta(days=6)).isoformat(),
        ),
        PlanningPhase(
            name="Review and adjust",
            description="Collect manager feedback, fix issues, and confirm next actions.",
            estimated_days=2,
            due_date=(base + timedelta(days=8)).isoformat(),
        ),
    ]
    return PlanningResult(
        assistant_message=(
            f"Prepared a demo plan for {user_name} and {manager_name}. "
            "You can now refine any phase, deadline, or deliverable."
        ),
        title=title,
        summary="Quick demo task plan generated without a live OpenAI call.",
        goal=goal,
        status="planning",
        phases=phases,
    )


class OpenAIPlanningService:
    def __init__(self) -> None:
        self._client = None
        if settings.openai_api_key:
            self._client = OpenAI(
                api_key=settings.openai_api_key,
                base_url=settings.openai_base_url,
            )

    def create_plan(
        self,
        *,
        task: Task | None,
        user_message: str,
        user_name: str,
        manager_name: str,
    ) -> PlanningResult:
        if self._client is None:
            if settings.allow_mock_openai:
                return _mock_plan(user_message, task, user_name, manager_name)
            raise RuntimeError("OPENAI_API_KEY is not configured.")

        prompt = (
            f"User name: {user_name}\n"
            f"Manager name: {manager_name}\n"
            f"Existing task context:\n{render_task_context(task)}\n\n"
            f"User request:\n{user_message}"
        )

        response = self._client.responses.create(
            model=settings.openai_model,
            input=[
                {
                    "role": "system",
                    "content": [{"type": "input_text", "text": SYSTEM_PROMPT}],
                },
                {
                    "role": "user",
                    "content": [{"type": "input_text", "text": prompt}],
                },
            ],
            max_output_tokens=settings.openai_max_output_tokens,
        )

        parsed = _extract_json(response.output_text)
        return PlanningResult.model_validate(parsed)


planning_service = OpenAIPlanningService()
