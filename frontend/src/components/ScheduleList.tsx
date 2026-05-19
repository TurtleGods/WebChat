import type { Schedule } from "../types";
import { ScheduleCard } from "./ScheduleCard";

interface Props {
  schedules: Schedule[];
  deletingId: number | null;
  onDelete: (id: number) => void;
  onClearChat: () => void;
}

export function ScheduleList({ schedules, deletingId, onDelete, onClearChat }: Props) {
  return (
    <aside className="sidebar">
      <div className="sidebar-header">
        <p className="eyebrow">Schedule Assistant</p>
        <h1>WebChat</h1>
        <p className="muted">聊天是暫時的；schedule 會獨立儲存。你可以先規劃，再決定是否建立預約。</p>
      </div>

      <button className="secondary-button" type="button" onClick={onClearChat}>
        清空聊天
      </button>

      <div className="schedule-list" aria-label="Schedules">
        <div className="panel-header compact">
          <h3>Schedules</h3>
          <p>{schedules.length ? `${schedules.length} 筆資料` : "目前沒有資料"}</p>
        </div>

        {schedules.map((schedule) => (
          <ScheduleCard
            key={schedule.id}
            schedule={schedule}
            isDeleting={deletingId === schedule.id}
            onDelete={onDelete}
          />
        ))}
      </div>
    </aside>
  );
}
