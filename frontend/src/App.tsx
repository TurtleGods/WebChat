import { FormEvent, useEffect, useState } from "react";

import { getTask, getTasks, reportPhase, sendChatMessage, updatePhase } from "./api";
import type { Phase, Task, TaskSummary } from "./types";

function formatDate(value: string | null): string {
  if (!value) {
    return "No due date";
  }

  return new Date(value).toLocaleDateString();
}

function App() {
  const [tasks, setTasks] = useState<TaskSummary[]>([]);
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [message, setMessage] = useState("");
  const [userName, setUserName] = useState("User");
  const [managerName, setManagerName] = useState("Manager");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [reportNotes, setReportNotes] = useState<Record<number, string>>({});

  async function loadTasks(selectTaskId?: number) {
    const items = await getTasks();
    setTasks(items);

    const targetId = selectTaskId ?? selectedTask?.id ?? items[0]?.id;
    if (targetId) {
      const detail = await getTask(targetId);
      setSelectedTask(detail);
    } else {
      setSelectedTask(null);
    }
  }

  useEffect(() => {
    loadTasks().catch((loadError: Error) => {
      setError(loadError.message);
    });
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!message.trim()) {
      return;
    }

    setLoading(true);
    setError("");
    try {
      const response = await sendChatMessage({
        message,
        task_id: selectedTask?.id,
        user_name: userName,
        manager_name: managerName
      });
      setMessage("");
      setSelectedTask(response.task);
      await loadTasks(response.task.id);
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Unable to send message.");
    } finally {
      setLoading(false);
    }
  }

  async function handleSelectTask(taskId: number) {
    setError("");
    try {
      const task = await getTask(taskId);
      setSelectedTask(task);
    } catch (selectError) {
      setError(selectError instanceof Error ? selectError.message : "Unable to load task.");
    }
  }

  async function handlePhasePatch(phase: Phase, field: "status" | "due_date", value: string) {
    if (!selectedTask) {
      return;
    }

    try {
      const updatedTask = await updatePhase(selectedTask.id, phase.id, {
        [field]: value || null
      });
      setSelectedTask(updatedTask);
      setTasks((current) =>
        current.map((item) =>
          item.id === updatedTask.id
            ? {
                ...item,
                title: updatedTask.title,
                summary: updatedTask.summary,
                status: updatedTask.status,
                owner_name: updatedTask.owner_name,
                manager_name: updatedTask.manager_name,
                updated_at: updatedTask.updated_at
              }
            : item
        )
      );
    } catch (patchError) {
      setError(patchError instanceof Error ? patchError.message : "Unable to update phase.");
    }
  }

  async function handlePhaseReport(phase: Phase, status: string) {
    if (!selectedTask) {
      return;
    }

    try {
      const updatedTask = await reportPhase(selectedTask.id, phase.id, {
        status,
        note: reportNotes[phase.id] ?? "",
        reported_by: userName
      });
      setSelectedTask(updatedTask);
      setReportNotes((current) => ({ ...current, [phase.id]: "" }));
    } catch (reportError) {
      setError(reportError instanceof Error ? reportError.message : "Unable to report phase.");
    }
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="sidebar-header">
          <p className="eyebrow">Task Planner</p>
          <h1>WebChat Demo</h1>
          <p className="muted">
            Plan a task, revise phases, and report progress through a constrained AI workflow.
          </p>
        </div>

        <button
          className="secondary-button"
          type="button"
          onClick={() => {
            setSelectedTask(null);
            setMessage("");
            setError("");
          }}
        >
          New task
        </button>

        <div className="task-list">
          {tasks.map((task) => (
            <button
              key={task.id}
              type="button"
              className={`task-card ${selectedTask?.id === task.id ? "active" : ""}`}
              onClick={() => handleSelectTask(task.id)}
            >
              <span className="task-card-title">{task.title}</span>
              <span className="task-card-summary">{task.summary}</span>
              <span className="task-card-meta">
                {task.status} · {new Date(task.updated_at).toLocaleString()}
              </span>
            </button>
          ))}
          {!tasks.length && <p className="empty-state">No tasks yet. Start a new conversation.</p>}
        </div>
      </aside>

      <main className="main-content">
        <section className="hero-panel">
          <div className="identity-grid">
            <label>
              <span>User</span>
              <input value={userName} onChange={(event) => setUserName(event.target.value)} />
            </label>
            <label>
              <span>Manager</span>
              <input
                value={managerName}
                onChange={(event) => setManagerName(event.target.value)}
              />
            </label>
          </div>

          <div className="task-overview">
            <div>
              <p className="eyebrow">Current Plan</p>
              <h2>{selectedTask?.title ?? "Start a new task plan"}</h2>
              <p>{selectedTask?.summary ?? "Describe the task goal and the AI will suggest phases."}</p>
            </div>
            {selectedTask && (
              <div className="overview-meta">
                <span>Status: {selectedTask.status}</span>
                <span>Owner: {selectedTask.owner_name}</span>
                <span>Manager: {selectedTask.manager_name}</span>
              </div>
            )}
          </div>
        </section>

        <section className="workspace-grid">
          <div className="panel transcript-panel">
            <div className="panel-header">
              <h3>Conversation</h3>
              <p>Use chat to create or revise the task phases.</p>
            </div>

            <div className="transcript">
              {selectedTask?.messages.length ? (
                selectedTask.messages.map((entry) => (
                  <article key={entry.id} className={`bubble bubble-${entry.role}`}>
                    <div className="bubble-role">{entry.role}</div>
                    <p>{entry.content}</p>
                  </article>
                ))
              ) : (
                <div className="empty-transcript">
                  Ask the assistant to draft a project plan, estimate durations, or revise deadlines.
                </div>
              )}
            </div>

            <form className="composer" onSubmit={handleSubmit}>
              <textarea
                value={message}
                onChange={(event) => setMessage(event.target.value)}
                placeholder="Example: Plan a 2-week website refresh with review milestones."
                rows={4}
              />
              <button className="primary-button" type="submit" disabled={loading}>
                {loading ? "Planning..." : "Send"}
              </button>
            </form>
            {error && <p className="error-text">{error}</p>}
          </div>

          <div className="panel phases-panel">
            <div className="panel-header">
              <h3>Phases</h3>
              <p>Review, adjust, and report each phase outcome.</p>
            </div>

            <div className="phase-list">
              {selectedTask?.phases.length ? (
                selectedTask.phases.map((phase) => (
                  <article key={phase.id} className="phase-card">
                    <div className="phase-card-header">
                      <div>
                        <p className="phase-index">Phase {phase.sort_order + 1}</p>
                        <h4>{phase.name}</h4>
                      </div>
                      <span className={`status-pill status-${phase.status}`}>{phase.status}</span>
                    </div>

                    <p className="phase-description">{phase.description}</p>

                    <div className="phase-meta">
                      <span>{phase.estimated_days} day(s)</span>
                      <span>{formatDate(phase.due_date)}</span>
                    </div>

                    <div className="phase-controls">
                      <label>
                        <span>Status</span>
                        <select
                          value={phase.status}
                          onChange={(event) => handlePhasePatch(phase, "status", event.target.value)}
                        >
                          <option value="pending">pending</option>
                          <option value="in_progress">in_progress</option>
                          <option value="completed">completed</option>
                          <option value="delayed">delayed</option>
                          <option value="blocked">blocked</option>
                        </select>
                      </label>

                      <label>
                        <span>Due date</span>
                        <input
                          type="date"
                          value={phase.due_date ?? ""}
                          onChange={(event) => handlePhasePatch(phase, "due_date", event.target.value)}
                        />
                      </label>
                    </div>

                    <label className="report-box">
                      <span>Progress note</span>
                      <textarea
                        rows={3}
                        value={reportNotes[phase.id] ?? ""}
                        onChange={(event) =>
                          setReportNotes((current) => ({
                            ...current,
                            [phase.id]: event.target.value
                          }))
                        }
                        placeholder="What was finished, delayed, or blocked?"
                      />
                    </label>

                    <div className="report-actions">
                      <button
                        className="secondary-button"
                        type="button"
                        onClick={() => handlePhaseReport(phase, "completed")}
                      >
                        Mark completed
                      </button>
                      <button
                        className="secondary-button"
                        type="button"
                        onClick={() => handlePhaseReport(phase, "delayed")}
                      >
                        Mark delayed
                      </button>
                    </div>

                    {!!phase.updates.length && (
                      <div className="update-log">
                        {phase.updates.map((update) => (
                          <div key={update.id} className="update-item">
                            <strong>{update.status}</strong>
                            <span>{update.note || "No note"}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </article>
                ))
              ) : (
                <div className="empty-state">
                  No phases yet. Use the chat panel to generate a task plan first.
                </div>
              )}
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}

export default App;
