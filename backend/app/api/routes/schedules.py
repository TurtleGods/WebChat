from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy.orm import Session

from app import models, schemas
from app.db import get_db


router = APIRouter(tags=["schedules"])


@router.get("/schedules", response_model=list[schemas.ScheduleRead])
def list_schedules(db: Session = Depends(get_db)) -> list[schemas.ScheduleRead]:
    schedules = (
        db.query(models.Schedule)
        .order_by(models.Schedule.starts_at.asc(), models.Schedule.updated_at.desc())
        .all()
    )
    return [schemas.ScheduleRead.model_validate(schedule) for schedule in schedules]


@router.post("/schedules", response_model=schemas.ScheduleRead)
def create_schedule(
    request: schemas.ScheduleCreate,
    db: Session = Depends(get_db),
) -> schemas.ScheduleRead:
    schedule = models.Schedule(**request.model_dump())
    db.add(schedule)
    db.commit()
    db.refresh(schedule)
    return schemas.ScheduleRead.model_validate(schedule)


@router.delete("/schedules/{schedule_id}", status_code=204)
def delete_schedule(schedule_id: int, db: Session = Depends(get_db)) -> Response:
    schedule = db.query(models.Schedule).filter(models.Schedule.id == schedule_id).first()
    if schedule is None:
        raise HTTPException(status_code=404, detail="Schedule not found.")

    db.delete(schedule)
    db.commit()
    return Response(status_code=204)
