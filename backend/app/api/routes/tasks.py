from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session, selectinload

from app import models, schemas
from app.db import get_db


router = APIRouter(tags=["tasks"])


def _task_query(db: Session):
    return db.query(models.Task).options(
        selectinload(models.Task.phases).selectinload(models.TaskPhase.updates),
        selectinload(models.Task.messages),
        selectinload(models.Task.reminders),
    )


@router.get("/tasks", response_model=list[schemas.TaskSummary])
def list_tasks(db: Session = Depends(get_db)) -> list[schemas.TaskSummary]:
    tasks = _task_query(db).order_by(models.Task.updated_at.desc()).all()
    return [schemas.TaskSummary.model_validate(task) for task in tasks]


@router.get("/tasks/{task_id}", response_model=schemas.TaskRead)
def get_task(task_id: int, db: Session = Depends(get_db)) -> schemas.TaskRead:
    task = _task_query(db).filter(models.Task.id == task_id).first()
    if task is None:
        raise HTTPException(status_code=404, detail="Task not found.")
    return schemas.TaskRead.model_validate(task)


@router.patch("/tasks/{task_id}/phases/{phase_id}", response_model=schemas.TaskRead)
def update_phase(
    task_id: int,
    phase_id: int,
    request: schemas.PhaseUpdateRequest,
    db: Session = Depends(get_db),
) -> schemas.TaskRead:
    task = _task_query(db).filter(models.Task.id == task_id).first()
    if task is None:
        raise HTTPException(status_code=404, detail="Task not found.")

    phase = next((item for item in task.phases if item.id == phase_id), None)
    if phase is None:
        raise HTTPException(status_code=404, detail="Phase not found.")

    updates = request.model_dump(exclude_unset=True)
    for field, value in updates.items():
        setattr(phase, field, value)

    db.commit()
    db.refresh(task)
    return schemas.TaskRead.model_validate(task)


@router.post("/tasks/{task_id}/phases/{phase_id}/report", response_model=schemas.TaskRead)
def report_phase(
    task_id: int,
    phase_id: int,
    request: schemas.PhaseReportRequest,
    db: Session = Depends(get_db),
) -> schemas.TaskRead:
    task = _task_query(db).filter(models.Task.id == task_id).first()
    if task is None:
        raise HTTPException(status_code=404, detail="Task not found.")

    phase = next((item for item in task.phases if item.id == phase_id), None)
    if phase is None:
        raise HTTPException(status_code=404, detail="Phase not found.")

    phase.status = request.status
    db.add(
        models.TaskUpdate(
            phase_id=phase.id,
            status=request.status,
            note=request.note,
            reported_by=request.reported_by,
        )
    )
    if request.note:
        db.add(
            models.ChatMessage(
                task_id=task.id,
                role="assistant",
                content=f"Phase '{phase.name}' reported as {request.status}: {request.note}",
            )
        )

    db.commit()
    db.refresh(task)
    return schemas.TaskRead.model_validate(task)
