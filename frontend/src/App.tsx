import { FormEvent, KeyboardEvent, useEffect } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

import { useSchedules } from "./hooks/useSchedules";
import { useScrollToBottom } from "./hooks/useScrollToBottom";
import { useStreamingChat } from "./hooks/useStreamingChat";
import type { Schedule } from "./types";

function MarkdownMessage({ content }: { content: string }) {
  return (
    <div className="markdown-content">
      <ReactMarkdown remarkPlugins={[remarkGfm]}>{content}</ReactMarkdown>
    </div>
  );
}

function formatScheduleTime(schedule: Schedule) {
  if (!schedule.starts_at) return "時間未指定";
  return schedule.ends_at ? `${schedule.starts_at} - ${schedule.ends_at}` : schedule.starts_at;
}

function App() {
  const { schedules, setSchedules, deletingId, error: scheduleError, setError: setScheduleError, loadSchedules, handleDelete } = useSchedules();
  const { containerRef, handleScroll, stickToBottom, scrollToBottom } = useScrollToBottom();
  const {
    displayedMessages,
    draft,
    setDraft,
    userName,
    setUserName,
    loading,
    error: chatError,
    setError: setChatError,
    handleSubmit,
    clearConversation
  } = useStreamingChat(
    async (updatedSchedules) => {
      setSchedules(updatedSchedules);
      await loadSchedules();
    },
    stickToBottom
  );

  useEffect(() => {
    scrollToBottom();
  }, [displayedMessages]); // eslint-disable-line react-hooks/exhaustive-deps

  const error = scheduleError || chatError;

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft.trim() || loading) return;
    setChatError("");
    setScheduleError("");
    await handleSubmit(draft.trim());
  }

  function onComposerKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key !== "Enter" || event.shiftKey) return;
    event.preventDefault();
    event.currentTarget.form?.requestSubmit();
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="sidebar-header">
          <p className="eyebrow">Schedule Assistant</p>
          <h1>WebChat</h1>
          <p className="muted">聊天是暫時的；schedule 會獨立儲存。你可以先規劃，再決定是否建立預約。</p>
        </div>

        <button className="secondary-button" type="button" onClick={clearConversation}>
          清空聊天
        </button>

        <div className="schedule-list" aria-label="Schedules">
          <div className="panel-header compact">
            <h3>Schedules</h3>
            <p>{schedules.length ? `${schedules.length} 筆資料` : "目前沒有資料"}</p>
          </div>

          {schedules.map((schedule) => (
            <article className="schedule-card" key={schedule.id}>
              <div className="schedule-card-header">
                <span className="schedule-title">{schedule.title}</span>
                <button
                  aria-label={`刪除 ${schedule.title}`}
                  className="icon-button danger-button"
                  disabled={deletingId === schedule.id}
                  onClick={() => handleDelete(schedule.id)}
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
          ))}
        </div>
      </aside>

      <main className="main-content">
        <section className="hero-panel">
          <div>
            <p className="eyebrow">Session Chat</p>
            <h2>Schedule 規劃助理</h2>
            <p className="muted">
              可以請我「規劃一週 schedule」、「查明天有哪些預約」，或「建立週五下午的會議」。
            </p>
          </div>

          <label className="identity-field">
            <span>User</span>
            <input value={userName} onChange={(e) => setUserName(e.target.value)} />
          </label>
        </section>

        <section className="panel transcript-panel">
          <div className="panel-header">
            <h3>Conversation</h3>
            <p>規劃內容會留在本次聊天；只有明確建立的 schedule 會存到左側列表。</p>
          </div>

          <div className="transcript" ref={containerRef} onScroll={handleScroll}>
            {displayedMessages.map((entry) => (
              <article key={entry.id} className={`bubble bubble-${entry.role}`}>
                <div className="bubble-role">{entry.role}</div>
                <MarkdownMessage content={entry.content} />
              </article>
            ))}
          </div>

          <form className="composer" onSubmit={onSubmit}>
            <textarea
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={onComposerKeyDown}
              placeholder="例如：幫我規劃下週的讀書 schedule，或查明天下午有沒有預約..."
              rows={4}
            />
            <button className="primary-button" type="submit" disabled={loading || !draft.trim()}>
              {loading ? "回覆中..." : "送出"}
            </button>
          </form>
          {error && <p className="error-text">{error}</p>}
        </section>
      </main>
    </div>
  );
}

export default App;
