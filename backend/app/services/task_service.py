from datetime import date, timedelta

from sqlalchemy.orm import Session

from app import models
from app.schemas import PlanningResult


def replace_task_phases(db: Session, task: models.Task, plan: PlanningResult) -> None:
    if not plan.phases:
        return

    for phase in list(task.phases):
        db.delete(phase)
    db.flush()

    rolling_date = date.today()
    for index, phase in enumerate(plan.phases):
        due_date = phase.due_date
        if due_date is None and phase.estimated_days:
            rolling_date = rolling_date + timedelta(days=phase.estimated_days)
            due_date = rolling_date.isoformat()

        task.phases.append(
            models.TaskPhase(
                name=phase.name,
                description=phase.description,
                status=phase.status,
                due_date=due_date,
                estimated_days=max(0, phase.estimated_days),
                sort_order=index,
            )
        )


def serialize_task(task: models.Task) -> models.Task:
    return task
