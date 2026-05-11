import { FormEvent, KeyboardEvent, useEffect, useMemo, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

import { getTask, getTasks, streamChatMessage } from "./api";
import type { Message, Task, TaskSummary } from "./types";

const initialAssistantGreeting =
  "你好，請告訴我你想處理的任務或提醒事項。我可以協助你拆解工作、估算期限、調整規劃，或整理後續進度。";

function MarkdownMessage({ content }: { content: string }) {
  return (
    <div className="markdown-content">
      <ReactMarkdown remarkPlugins={[remarkGfm]}>{content}</ReactMarkdown>
    </div>
  );
}

function App() {
  const [tasks, setTasks] = useState<TaskSummary[]>([]);
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [message, setMessage] = useState("");
  const [userName, setUserName] = useState("User");
  const [managerName, setManagerName] = useState("Manager");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [pendingUserMessage, setPendingUserMessage] = useState("");
  const [streamingAssistantMessage, setStreamingAssistantMessage] = useState("");
  const transcriptRef = useRef<HTMLDivElement | null>(null);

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
    const outgoingMessage = message.trim();
    try {
      setPendingUserMessage(outgoingMessage);
      setStreamingAssistantMessage("");
      setMessage("");

      await streamChatMessage(
        {
          message: outgoingMessage,
          task_id: selectedTask?.id,
          user_name: userName,
          manager_name: managerName
        },
        {
          onDelta: (delta) => {
            setStreamingAssistantMessage((current) => current + delta);
          },
          onDone: async (response) => {
            setSelectedTask(response.task);
            setPendingUserMessage("");
            setStreamingAssistantMessage("");
            await loadTasks(response.task.id);
          },
          onError: (detail) => {
            setError(detail);
          }
        }
      );
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "無法送出訊息。");
      setMessage(outgoingMessage);
      setPendingUserMessage("");
      setStreamingAssistantMessage("");
    } finally {
      setLoading(false);
    }
  }

  function handleComposerKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key !== "Enter" || event.shiftKey) {
      return;
    }

    event.preventDefault();
    if (!message.trim() || loading) {
      return;
    }

    event.currentTarget.form?.requestSubmit();
  }

  const displayedMessages = useMemo(() => {
    const baseMessages = selectedTask?.messages ?? [];
    const transientMessages: Message[] = [];

    if (pendingUserMessage) {
      transientMessages.push({
        id: -1,
        role: "user",
        content: pendingUserMessage,
        created_at: new Date().toISOString()
      });
    }

    if (loading || streamingAssistantMessage) {
      transientMessages.push({
        id: -2,
        role: "assistant",
        content: streamingAssistantMessage,
        created_at: new Date().toISOString()
      });
    }

    return [...baseMessages, ...transientMessages];
  }, [selectedTask?.messages, pendingUserMessage, loading, streamingAssistantMessage]);

  useEffect(() => {
    const transcript = transcriptRef.current;
    if (!transcript) {
      return;
    }

    transcript.scrollTop = transcript.scrollHeight;
  }, [displayedMessages, streamingAssistantMessage, selectedTask?.id]);

  async function handleSelectTask(taskId: number) {
    setError("");
    try {
      const task = await getTask(taskId);
      setSelectedTask(task);
    } catch (selectError) {
      setError(selectError instanceof Error ? selectError.message : "無法載入任務。");
    }
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="sidebar-header">
          <p className="eyebrow">Task Planner</p>
          <h1>WebChat Demo</h1>
          <p className="muted">透過受控的 AI 對話流程，協助你規劃任務、調整安排並追蹤進度。</p>
        </div>

        <button
          className="secondary-button"
          type="button"
          onClick={() => {
            setSelectedTask(null);
            setMessage("");
            setError("");
            setPendingUserMessage("");
            setStreamingAssistantMessage("");
          }}
        >
          新任務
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
          {!tasks.length && <p className="empty-state">目前還沒有任務，先開始一段新對話。</p>}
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
              <input value={managerName} onChange={(event) => setManagerName(event.target.value)} />
            </label>
          </div>

          <div className="task-overview">
            <div>
              <p className="eyebrow">Current Plan</p>
              <h2>{selectedTask?.title ?? "開始新的任務規劃"}</h2>
              <p>
                {selectedTask?.summary ??
                  "描述你想處理的任務或提醒事項，助理會持續聚焦在這件事情上。"}
              </p>
            </div>
            {selectedTask && (
              <div className="overview-meta">
                <span>狀態：{selectedTask.status}</span>
                <span>負責人：{selectedTask.owner_name}</span>
                <span>管理者：{selectedTask.manager_name}</span>
              </div>
            )}
          </div>
        </section>

        <section className="workspace-grid">
          <div className="panel transcript-panel full-width">
            <div className="panel-header">
              <h3>Conversation</h3>
              <p>透過對話定義任務、追問細節，或要求建立提醒。</p>
            </div>

            <div className="transcript" ref={transcriptRef}>
              {displayedMessages.length ? (
                displayedMessages.map((entry) => (
                  <article key={entry.id} className={`bubble bubble-${entry.role}`}>
                    <div className="bubble-role">{entry.role}</div>
                    <MarkdownMessage content={entry.content} />
                  </article>
                ))
              ) : (
                <>
                  <article className="bubble bubble-assistant">
                    <div className="bubble-role">assistant</div>
                    <MarkdownMessage content={initialAssistantGreeting} />
                  </article>
                  <div className="empty-transcript">
                    範例：建立任務規劃、加入提醒、調整期限，或詢問下一步該做什麼。
                  </div>
                </>
              )}
            </div>

            <form className="composer" onSubmit={handleSubmit}>
              <textarea
                value={message}
                onChange={(event) => setMessage(event.target.value)}
                onKeyDown={handleComposerKeyDown}
                placeholder="例如：我想規劃網站改版任務，並在每個審查節點前提醒我。"
                rows={4}
              />
              <button className="primary-button" type="submit" disabled={loading}>
                {loading ? "回覆中..." : "送出"}
              </button>
            </form>
            {error && <p className="error-text">{error}</p>}
          </div>
        </section>
      </main>
    </div>
  );
}

export default App;
