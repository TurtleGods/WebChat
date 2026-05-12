from datetime import datetime

from pydantic import BaseModel, Field


class PhaseBase(BaseModel):
    name: str
    description: str = ""
    status: str = "pending"
    due_date: str | None = None
    estimated_days: int = 0
    sort_order: int = 0


class PhaseRead(PhaseBase):
    id: int

    model_config = {"from_attributes": True}


class TaskUpdateRead(BaseModel):
    id: int
    status: str
    note: str
    reported_by: str
    created_at: datetime

    model_config = {"from_attributes": True}


class PhaseDetail(PhaseRead):
    updates: list[TaskUpdateRead] = Field(default_factory=list)


class MessageRead(BaseModel):
    id: int
    role: str
    content: str
    created_at: datetime

    model_config = {"from_attributes": True}


class ReminderRead(BaseModel):
    id: int
    phase_name: str
    channel: str
    recipient: str
    scheduled_for: str
    status: str
    last_error: str

    model_config = {"from_attributes": True}


class TaskSummary(BaseModel):
    id: int
    title: str
    summary: str
    status: str
    owner_name: str
    manager_name: str
    updated_at: datetime

    model_config = {"from_attributes": True}


class TaskRead(TaskSummary):
    goal: str
    phases: list[PhaseDetail] = Field(default_factory=list)
    messages: list[MessageRead] = Field(default_factory=list)
    reminders: list[ReminderRead] = Field(default_factory=list)


class PhaseUpdateRequest(BaseModel):
    name: str | None = None
    description: str | None = None
    status: str | None = None
    due_date: str | None = None
    estimated_days: int | None = Field(default=None, ge=0)


class PhaseReportRequest(BaseModel):
    status: str
    note: str = ""
    reported_by: str = "User"


class ChatTurn(BaseModel):
    role: str
    content: str = Field(min_length=1, max_length=4000)


class ChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=4000)
    task_id: int | None = None
    user_name: str = "User"
    manager_name: str = "Manager"
    history: list[ChatTurn] = Field(default_factory=list)


class PlanningPhase(BaseModel):
    name: str
    description: str
    estimated_days: int = 0
    due_date: str | None = None
    status: str = "pending"


class PlanningResult(BaseModel):
    assistant_message: str
    title: str
    summary: str
    goal: str
    status: str = "planning"
    phases: list[PlanningPhase] = Field(default_factory=list)


class ScheduleBase(BaseModel):
    title: str
    description: str = ""
    starts_at: str = ""
    ends_at: str = ""
    location: str = ""
    participant_name: str = ""
    status: str = "scheduled"


class ScheduleCreate(ScheduleBase):
    pass


class ScheduleRead(ScheduleBase):
    id: int
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class ChatResponse(BaseModel):
    assistant_message: str
    schedules: list[ScheduleRead] = Field(default_factory=list)
    created_schedule: bool = False


class ScheduleAction(BaseModel):
    action: str = "none"
    title: str = ""
    description: str = ""
    starts_at: str = ""
    ends_at: str = ""
    location: str = ""
    participant_name: str = ""
