import type { Schedule } from "../types";

function formatScheduleTime(schedule: Schedule) {
  if (!schedule.starts_at) return "時間未指定";
  return schedule.ends_at ? `${schedule.starts_at} - ${schedule.ends_at}` : schedule.starts_at;
}

interface Props {
  schedule: Schedule;
  isDeleting: boolean;
  onDelete: (id: number) => void;
}

export function ScheduleCard({ schedule, isDeleting, onDelete }: Props) {
  return (
    <article className="schedule-card">
      <div className="schedule-card-header">
        <span className="schedule-title">{schedule.title}</span>
        <button
          aria-label={`刪除 ${schedule.title}`}
          className="icon-button danger-button"
          disabled={isDeleting}
          onClick={() => onDelete(schedule.id)}
          title="刪除 schedule"
          type="button"
        >
          ×
        </button>
      </div>
      <span className="schedule-time">{formatScheduleTime(schedule)}</span>
      {schedule.location && <span className="schedule-meta">地點：{schedule.location}</span>}
      {schedule.participant_name && (
        <span className="schedule-meta">對象：{schedule.participant_name}</span>
      )}
    </article>
  );
}
