from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session, selectinload

from app import models, schemas
from app.db import get_db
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
            content=plan.assistant_message,
        )
    )
    db.commit()
    db.refresh(task)

    hydrated_task = _load_task(db, task.id)
    if hydrated_task is None:
        raise HTTPException(status_code=500, detail="Task could not be reloaded.")

    return schemas.ChatResponse(
        assistant_message=plan.assistant_message,
        task=schemas.TaskRead.model_validate(hydrated_task),
        created_task=created_task,
    )
