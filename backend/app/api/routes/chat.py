import json

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse
from sqlalchemy import or_
from sqlalchemy.orm import Session

from app import models, schemas
from app.db import SessionLocal, get_db
from app.services.openai_service import chat_service


router = APIRouter(tags=["chat"])


def _sse_event(payload: dict) -> str:
    return f"data: {json.dumps(payload, ensure_ascii=False)}\n\n"


def _schedule_query(db: Session, message: str, limit: int = 10) -> list[models.Schedule]:
    terms = [term.strip() for term in message.replace("\uff0c", " ").replace(",", " ").split() if term.strip()]
    query = db.query(models.Schedule)

    filters = []
    for term in terms[:6]:
        pattern = f"%{term}%"
        filters.extend(
            [
                models.Schedule.title.ilike(pattern),
                models.Schedule.description.ilike(pattern),
                models.Schedule.location.ilike(pattern),
                models.Schedule.participant_name.ilike(pattern),
                models.Schedule.starts_at.ilike(pattern),
            ]
        )

    if filters:
        query = query.filter(or_(*filters))

    return query.order_by(models.Schedule.starts_at.asc(), models.Schedule.updated_at.desc()).limit(limit).all()


def _has_planning_intent(message: str) -> bool:
    normalized = message.lower()
    planning_keywords = (
        "\u898f\u5283",
        "\u5e6b\u6211\u6392",
        "\u600e\u9ebc\u6392",
        "\u8a08\u756b",
        "plan",
    )
    return any(keyword in normalized for keyword in planning_keywords)


def _has_create_intent(message: str) -> bool:
    normalized = message.lower()
    create_keywords = (
        "\u65b0\u589e",
        "\u5efa\u7acb",
        "\u5132\u5b58",
        "\u5b58\u4e0b",
        "\u5e6b\u6211\u9810\u7d04",
        "\u6211\u8981\u9810\u7d04",
        "\u9810\u7d04",
        "\u6392\u5b9a",
        "\u8a02",
        "add",
        "create",
        "save",
        "book",
    )
    return any(keyword in normalized for keyword in create_keywords)


def _normalize_schedule_action(message: str, action: schemas.ScheduleAction) -> schemas.ScheduleAction:
    if action.action == "create":
        if action.title.strip():
            return action
        action.title = message.strip()[:80] or "New schedule"
        action.description = action.description.strip() or message.strip()
        return action

    if action.action == "query":
        return action

    if _has_planning_intent(message) and not _has_create_intent(message.replace("schedule", "")):
        return action

    if _has_create_intent(message):
        return schemas.ScheduleAction(
            action="create",
            title=message.strip()[:80] or "New schedule",
            description=message.strip(),
        )

    return action


def _create_schedule(
    db: Session,
    action: schemas.ScheduleAction,
    user_name: str,
) -> models.Schedule | None:
    if action.action != "create":
        return None

    schedule = models.Schedule(
        title=action.title.strip() or "New schedule",
        description=action.description.strip(),
        starts_at=action.starts_at.strip(),
        ends_at=action.ends_at.strip(),
        location=action.location.strip(),
        participant_name=action.participant_name.strip() or user_name,
        status="scheduled",
    )
    db.add(schedule)
    db.commit()
    db.refresh(schedule)
    return schedule


def _serialize_schedules(schedules: list[models.Schedule]) -> list[dict]:
    return [schemas.ScheduleRead.model_validate(schedule).model_dump(mode="json") for schedule in schedules]


@router.post("/chat", response_model=schemas.ChatResponse)
def chat(request: schemas.ChatRequest, db: Session = Depends(get_db)) -> schemas.ChatResponse:
    try:
        action = _normalize_schedule_action(
            request.message,
            chat_service.extract_schedule_action(user_message=request.message),
        )
        created_schedule = _create_schedule(db, action, request.user_name)
        schedules = _schedule_query(db, request.message)
        if action.action == "query" and not schedules:
            schedules = _schedule_query(db, "")
        if created_schedule and created_schedule not in schedules:
            schedules.insert(0, created_schedule)
        assistant_message = chat_service.create_reply(
            user_message=request.message,
            history=request.history,
            schedules=schedules,
            user_name=request.user_name,
        )
    except Exception as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc

    return schemas.ChatResponse(
        assistant_message=assistant_message,
        schedules=[schemas.ScheduleRead.model_validate(schedule) for schedule in schedules],
        created_schedule=created_schedule is not None,
    )


@router.post("/chat/stream")
def stream_chat(request: schemas.ChatRequest) -> StreamingResponse:
    def event_generator():
        assistant_parts: list[str] = []
        yield _sse_event({"type": "start"})

        db = SessionLocal()
        try:
            action = _normalize_schedule_action(
                request.message,
                chat_service.extract_schedule_action(user_message=request.message),
            )
            created_schedule = _create_schedule(db, action, request.user_name)
            schedules = _schedule_query(db, request.message)
            if action.action == "query" and not schedules:
                schedules = _schedule_query(db, "")
            if created_schedule and created_schedule not in schedules:
                schedules.insert(0, created_schedule)

            for chunk in chat_service.stream_chat(
                user_message=request.message,
                history=request.history,
                schedules=schedules,
                user_name=request.user_name,
            ):
                assistant_parts.append(chunk)
                yield _sse_event({"type": "delta", "delta": chunk})

            yield _sse_event(
                {
                    "type": "done",
                    "assistant_message": "".join(assistant_parts).strip(),
                    "created_schedule": created_schedule is not None,
                    "schedules": _serialize_schedules(schedules),
                }
            )
        except Exception as exc:
            yield _sse_event({"type": "error", "detail": str(exc)})
        finally:
            db.close()

    return StreamingResponse(event_generator(), media_type="text/event-stream")
