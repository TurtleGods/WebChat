import json
from collections.abc import Iterator
from datetime import date, timedelta

from openai import OpenAI

from app.core.config import settings
from app.models import Task
from app.prompts import CHAT_SYSTEM_PROMPT, PLANNING_SYSTEM_PROMPT, render_task_context
from app.schemas import PlanningPhase, PlanningResult


def _extract_json(text: str) -> dict:
    text = text.strip()
    if text.startswith("```"):
        lines = text.splitlines()
        if len(lines) >= 3:
            text = "\n".join(lines[1:-1]).strip()
    return json.loads(text)


def _normalize_plan_payload(parsed: dict, task: Task | None, user_message: str) -> dict:
    fallback_title = task.title if task and task.title else "新任務"
    fallback_goal = task.goal if task and task.goal else user_message.strip()
    fallback_summary = task.summary if task and task.summary else "任務討論進行中。"

    parsed["assistant_message"] = (
        parsed.get("assistant_message")
        or "你好，請告訴我你想處理的任務或提醒事項，我會幫你整理成可執行的安排。"
    )
    parsed["title"] = parsed.get("title") or fallback_title
    parsed["summary"] = parsed.get("summary") or fallback_summary
    parsed["goal"] = parsed.get("goal") or fallback_goal
    parsed["status"] = parsed.get("status") or (task.status if task else "planning")

    phases = parsed.get("phases")
    if not isinstance(phases, list):
        parsed["phases"] = []

    for phase in parsed["phases"]:
        phase["name"] = phase.get("name") or "未命名階段"
        phase["description"] = phase.get("description") or "細節待確認。"
        phase["estimated_days"] = max(0, int(phase.get("estimated_days") or 0))
        phase["status"] = phase.get("status") or "pending"
        phase["due_date"] = phase.get("due_date") or None

    return parsed


def _mock_plan(message: str, task: Task | None, user_name: str, manager_name: str) -> PlanningResult:
    base = date.today()
    title = task.title if task else "示範任務規劃"
    goal = task.goal if task else message.strip()
    phases = [
        PlanningPhase(
            name="確認範圍",
            description="確認任務目標、對象、限制條件與完成標準。",
            estimated_days=2,
            due_date=(base + timedelta(days=2)).isoformat(),
        ),
        PlanningPhase(
            name="完成初稿",
            description="先做出可運作的初版，並檢查主要缺口。",
            estimated_days=4,
            due_date=(base + timedelta(days=6)).isoformat(),
        ),
        PlanningPhase(
            name="檢討與調整",
            description="收集管理者回饋、修正問題，並確認下一步。",
            estimated_days=2,
            due_date=(base + timedelta(days=8)).isoformat(),
        ),
    ]
    return PlanningResult(
        assistant_message=(
            f"已為 {user_name} 與 {manager_name} 建立示範規劃。"
            "你現在可以再調整任何階段、期限或交付項目。"
        ),
        title=title,
        summary="這是一份未連接即時 OpenAI 回覆時產生的示範任務規劃。",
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

        return self.create_plan_from_assistant_text(
            task=task,
            user_message=user_message,
            assistant_message="",
            user_name=user_name,
            manager_name=manager_name,
        )

    def stream_chat(
        self,
        *,
        task: Task | None,
        user_message: str,
        user_name: str,
        manager_name: str,
    ) -> Iterator[str]:
        if self._client is None:
            if settings.allow_mock_openai:
                mock_text = (
                    "你好，我可以協助你處理任務或提醒事項。\n\n"
                    f"我會先聚焦在「{user_message.strip()}」，"
                    "並幫你整理成實際可執行的下一步。"
                )
                for char in mock_text:
                    yield char
                return
            raise RuntimeError("OPENAI_API_KEY is not configured.")

        prompt = (
            f"User name: {user_name}\n"
            f"Manager name: {manager_name}\n"
            f"Existing task context:\n{render_task_context(task)}\n\n"
            f"User request:\n{user_message}"
        )

        stream = self._client.responses.create(
            model=settings.openai_model,
            input=[
                {
                    "role": "developer",
                    "content": [{"type": "input_text", "text": CHAT_SYSTEM_PROMPT}],
                },
                {
                    "role": "user",
                    "content": [{"type": "input_text", "text": prompt}],
                },
            ],
            max_output_tokens=settings.openai_max_output_tokens,
            stream=True,
        )

        for event in stream:
            if event.type == "response.output_text.delta":
                yield event.delta

    def create_plan_from_assistant_text(
        self,
        *,
        task: Task | None,
        user_message: str,
        assistant_message: str,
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
            f"User request:\n{user_message}\n\n"
            f"Assistant reply to user:\n{assistant_message}"
        )

        response = self._client.responses.create(
            model=settings.openai_model,
            input=[
                {
                    "role": "developer",
                    "content": [{"type": "input_text", "text": PLANNING_SYSTEM_PROMPT}],
                },
                {
                    "role": "user",
                    "content": [{"type": "input_text", "text": prompt}],
                },
            ],
            max_output_tokens=settings.openai_max_output_tokens,
        )

        parsed = _extract_json(response.output_text)
        parsed = _normalize_plan_payload(parsed, task, user_message)
        if not parsed.get("assistant_message") and assistant_message.strip():
            parsed["assistant_message"] = assistant_message.strip()
        return PlanningResult.model_validate(parsed)


planning_service = OpenAIPlanningService()
