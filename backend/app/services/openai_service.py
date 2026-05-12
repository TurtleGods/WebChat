import json
from collections.abc import Iterator

from openai import OpenAI

from app.core.config import settings
from app.models import Schedule
from app.prompts import CHAT_SYSTEM_PROMPT, SCHEDULE_EXTRACTION_PROMPT, render_schedule_context
from app.schemas import ChatTurn, ScheduleAction


def _extract_json(text: str) -> dict:
    text = text.strip()
    if text.startswith("```"):
        lines = text.splitlines()
        if len(lines) >= 3:
            text = "\n".join(lines[1:-1]).strip()
    return json.loads(text)


def _mock_schedule_action(message: str) -> ScheduleAction:
    normalized = message.strip()
    planning_keywords = (
        "\u898f\u5283",
        "\u5b89\u6392\u4e00\u4e0b",
        "\u5e6b\u6211\u6392",
        "\u600e\u9ebc\u6392",
        "\u8a08\u756b",
        "plan",
    )
    create_keywords = (
        "\u5e6b\u6211\u9810\u7d04",
        "\u6211\u8981\u9810\u7d04",
        "\u5b89\u6392",
        "\u6392\u5b9a",
        "\u65b0\u589e",
        "\u5efa\u7acb",
        "\u8a02",
    )
    query_keywords = (
        "schedule",
        "\u884c\u7a0b",
        "\u9810\u7d04",
        "\u67e5",
        "\u770b\u770b",
        "\u6709\u54ea\u4e9b",
        "\u63d0\u9192",
    )

    if any(keyword in normalized.lower() for keyword in planning_keywords):
        return ScheduleAction(action="none")

    if any(keyword in normalized.lower() for keyword in query_keywords) and any(
        keyword in normalized for keyword in ("\u67e5", "\u770b\u770b", "\u6709\u54ea\u4e9b")
    ):
        return ScheduleAction(action="query")

    if any(keyword in normalized for keyword in create_keywords):
        return ScheduleAction(
            action="create",
            title=normalized[:80],
            description=normalized,
        )

    if any(keyword in normalized.lower() for keyword in query_keywords):
        return ScheduleAction(action="query")

    return ScheduleAction(action="none")


def _mock_reply(message: str, schedules: list[Schedule]) -> str:
    planning_keywords = ("\u898f\u5283", "\u5e6b\u6211\u6392", "\u600e\u9ebc\u6392", "\u8a08\u756b", "plan")
    if any(keyword in message.lower() for keyword in planning_keywords):
        return "\n".join(
            [
                "\u53ef\u4ee5\uff0c\u6211\u5148\u5e6b\u4f60\u505a\u4e00\u500b\u53ef\u8abf\u6574\u7684 schedule \u8349\u6848\uff1a",
                "",
                "1. **\u78ba\u8a8d\u76ee\u6a19\u8207\u7d04\u675f**",
                "   - \u5148\u91d0\u6e05\u8981\u5b8c\u6210\u7684\u4e8b\u3001\u622a\u6b62\u6642\u9593\u3001\u5fc5\u8981\u53c3\u8207\u8005\u3002",
                "2. **\u5207\u6210\u6642\u6bb5**",
                "   - \u628a\u4efb\u52d9\u5206\u6210\u6e96\u5099\u3001\u57f7\u884c\u3001\u6aa2\u67e5\u3001\u7de9\u885d\u56db\u6bb5\u3002",
                "3. **\u5b89\u6392\u512a\u5148\u9806\u5e8f**",
                "   - \u5148\u6392\u6709\u4f9d\u8cf4\u95dc\u4fc2\u6216\u96e3\u4ee5\u91cd\u6392\u7684\u6642\u6bb5\u3002",
                "4. **\u9810\u7559\u7de9\u885d**",
                "   - \u6bcf\u500b\u91cd\u8981\u7bc0\u9ede\u524d\u9810\u7559 15-30% \u7684\u7de9\u885d\u6642\u9593\u3002",
                "",
                "\u4f60\u53ef\u4ee5\u88dc\u4e0a\u65e5\u671f\u3001\u7e3d\u6642\u9577\u3001\u8981\u898f\u5283\u7684\u4e8b\u60c5\uff0c\u6211\u5c31\u80fd\u5e6b\u4f60\u6392\u6210\u66f4\u5177\u9ad4\u7684\u6642\u9593\u8868\u3002",
            ]
        )

    if schedules:
        lines = ["\u6211\u627e\u5230\u9019\u4e9b\u76f8\u95dc\u884c\u7a0b\uff1a"]
        for schedule in schedules[:5]:
            time_text = schedule.starts_at or "\u6642\u9593\u672a\u6307\u5b9a"
            location_text = f"\uff0c\u5730\u9ede\uff1a{schedule.location}" if schedule.location else ""
            lines.append(f"- **{schedule.title}**: {time_text}{location_text}")
        lines.append(
            "\n\u9084\u8981\u6211\u5e6b\u4f60\u7e2e\u5c0f\u689d\u4ef6\u6216\u65b0\u589e\u4e00\u7b46\u9810\u7d04\u55ce\uff1f"
        )
        return "\n".join(lines)

    if any(keyword in message for keyword in ("\u9810\u7d04", "\u5b89\u6392", "\u6392\u5b9a")):
        return (
            "\u53ef\u4ee5\uff0c\u6211\u53ef\u4ee5\u5e6b\u4f60\u5efa\u7acb\u9810\u7d04\u3002"
            "\u8acb\u88dc\u4e0a\u65e5\u671f\u3001\u6642\u9593\u3001\u5c0d\u8c61\u6216\u5730\u9ede\uff0c"
            "\u9019\u6a23\u884c\u7a0b\u6703\u6bd4\u8f03\u5b8c\u6574\u3002"
        )

    return (
        "\u53ef\u4ee5\uff0c\u8acb\u544a\u8a34\u6211\u4f60\u60f3\u67e5\u54ea\u4e00\u5929\u3001"
        "\u54ea\u500b\u4eba\uff0c\u6216\u54ea\u7a2e\u985e\u578b\u7684 schedule\u3002"
    )


class OpenAIChatService:
    def __init__(self) -> None:
        self._client = None
        if settings.openai_api_key:
            self._client = OpenAI(
                api_key=settings.openai_api_key,
                base_url=settings.openai_base_url,
            )

    def extract_schedule_action(self, *, user_message: str) -> ScheduleAction:
        if self._client is None:
            if settings.allow_mock_openai:
                return _mock_schedule_action(user_message)
            raise RuntimeError("OPENAI_API_KEY is not configured.")

        response = self._client.responses.create(
            model=settings.openai_model,
            input=[
                {
                    "role": "developer",
                    "content": [{"type": "input_text", "text": SCHEDULE_EXTRACTION_PROMPT}],
                },
                {
                    "role": "user",
                    "content": [{"type": "input_text", "text": user_message}],
                },
            ],
            max_output_tokens=500,
        )

        return ScheduleAction.model_validate(_extract_json(response.output_text))

    def create_reply(
        self,
        *,
        user_message: str,
        history: list[ChatTurn],
        schedules: list[Schedule],
        user_name: str,
    ) -> str:
        return "".join(
            self.stream_chat(
                user_message=user_message,
                history=history,
                schedules=schedules,
                user_name=user_name,
            )
        )

    def stream_chat(
        self,
        *,
        user_message: str,
        history: list[ChatTurn],
        schedules: list[Schedule],
        user_name: str,
    ) -> Iterator[str]:
        if self._client is None:
            if settings.allow_mock_openai:
                for char in _mock_reply(user_message, schedules):
                    yield char
                return
            raise RuntimeError("OPENAI_API_KEY is not configured.")

        trimmed_history = history[-12:]
        conversation_lines = [
            f"{turn.role}: {turn.content}" for turn in trimmed_history if turn.role in {"user", "assistant"}
        ]
        prompt = (
            f"User name: {user_name}\n\n"
            f"Recent session transcript:\n{chr(10).join(conversation_lines) or 'No prior session messages.'}\n\n"
            f"Matching schedule records:\n{render_schedule_context(schedules)}\n\n"
            f"Latest user message:\n{user_message}"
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


chat_service = OpenAIChatService()
