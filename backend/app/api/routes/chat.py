import json

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session, selectinload

from app import models, schemas
from app.db import SessionLocal, get_db
from app.services.openai_service import planning_service
from app.services.task_service import replace_task_phases


router = APIRouter(tags=["chat"])


def _load_task(db: Session, task_id: int) -> models.Task | None:
    return (
        db.query(models.Task)
        .options(
            selectinload(models.Task.phases).selectinload(models.TaskPhase.updates),
            selectinload(models.Task.messages),
            selectinload(models.Task.reminders),
        )
        .filter(models.Task.id == task_id)
        .first()
    )


def _save_chat_result(
    db: Session,
    *,
    task: models.Task | None,
    request: schemas.ChatRequest,
    assistant_message: str,
    plan: schemas.PlanningResult,
) -> tuple[models.Task, bool]:
    created_task = task is None
    if task is None:
        task = models.Task(
            title=plan.title,
            summary=plan.summary,
            goal=plan.goal,
            owner_name=request.user_name,
            manager_name=request.manager_name,
            status=plan.status,
        )
        db.add(task)
        db.flush()
    else:
        task.title = plan.title
        task.summary = plan.summary
        task.goal = plan.goal
        task.owner_name = request.user_name or task.owner_name
        task.manager_name = request.manager_name or task.manager_name
        task.status = plan.status

    replace_task_phases(db, task, plan)
    db.add(models.ChatMessage(task_id=task.id, role="user", content=request.message))
    db.add(
        models.ChatMessage(
            task_id=task.id,
            role="assistant",
            content=assistant_message,
        )
    )
    db.commit()

    hydrated_task = _load_task(db, task.id)
    if hydrated_task is None:
        raise HTTPException(status_code=500, detail="Task could not be reloaded.")

    return hydrated_task, created_task


def _sse_event(payload: dict) -> str:
    return f"data: {json.dumps(payload, ensure_ascii=False)}\n\n"


@router.post("/chat", response_model=schemas.ChatResponse)
def chat(request: schemas.ChatRequest, db: Session = Depends(get_db)) -> schemas.ChatResponse:
    task = _load_task(db, request.task_id) if request.task_id else None
    if request.task_id and task is None:
        raise HTTPException(status_code=404, detail="Task not found.")

    try:
        plan = planning_service.create_plan(
            task=task,
            user_message=request.message,
            user_name=request.user_name,
            manager_name=request.manager_name,
        )
    except Exception as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc

    hydrated_task, created_task = _save_chat_result(
        db,
        task=task,
        request=request,
        assistant_message=plan.assistant_message,
        plan=plan,
    )

    return schemas.ChatResponse(
        assistant_message=plan.assistant_message,
        task=schemas.TaskRead.model_validate(hydrated_task),
        created_task=created_task,
    )


@router.post("/chat/stream")
def stream_chat(request: schemas.ChatRequest) -> StreamingResponse:
    initial_db = SessionLocal()
    try:
        task = _load_task(initial_db, request.task_id) if request.task_id else None
        if request.task_id and task is None:
            raise HTTPException(status_code=404, detail="Task not found.")
    finally:
        initial_db.close()

    def event_generator():
        assistant_parts: list[str] = []
        yield _sse_event({"type": "start"})

        try:
            initial_task = None
            if request.task_id:
                db_for_load = SessionLocal()
                try:
                    initial_task = _load_task(db_for_load, request.task_id)
                finally:
                    db_for_load.close()

            for chunk in planning_service.stream_chat(
                task=initial_task,
                user_message=request.message,
                user_name=request.user_name,
                manager_name=request.manager_name,
            ):
                assistant_parts.append(chunk)
                yield _sse_event({"type": "delta", "delta": chunk})

            assistant_text = "".join(assistant_parts).strip()
            db_for_save = SessionLocal()
            try:
                db_task = _load_task(db_for_save, request.task_id) if request.task_id else None
                plan = planning_service.create_plan_from_assistant_text(
                    task=db_task,
                    user_message=request.message,
                    assistant_message=assistant_text,
                    user_name=request.user_name,
                    manager_name=request.manager_name,
                )
                hydrated_task, created_task = _save_chat_result(
                    db_for_save,
                    task=db_task,
                    request=request,
                    assistant_message=assistant_text or plan.assistant_message,
                    plan=plan,
                )
                done_payload = {
                    "type": "done",
                    "assistant_message": assistant_text or plan.assistant_message,
                    "created_task": created_task,
                    "task": schemas.TaskRead.model_validate(hydrated_task).model_dump(mode="json"),
                }
                yield _sse_event(done_payload)
            finally:
                db_for_save.close()
        except Exception as exc:
            yield _sse_event({"type": "error", "detail": str(exc)})

    return StreamingResponse(event_generator(), media_type="text/event-stream")
