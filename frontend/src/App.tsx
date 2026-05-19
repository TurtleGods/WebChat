import { useEffect } from "react";

import { ChatTranscript } from "./components/ChatTranscript";
import { Composer } from "./components/Composer";
import { ScheduleList } from "./components/ScheduleList";
import { useSchedules } from "./hooks/useSchedules";
import { useScrollToBottom } from "./hooks/useScrollToBottom";
import { useStreamingChat } from "./hooks/useStreamingChat";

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

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft.trim() || loading) return;
    setChatError("");
    setScheduleError("");
    await handleSubmit(draft.trim());
  }

  return (
    <div className="app-shell">
      <ScheduleList
        schedules={schedules}
        deletingId={deletingId}
        onDelete={handleDelete}
        onClearChat={clearConversation}
      />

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

          <ChatTranscript
            messages={displayedMessages}
            containerRef={containerRef}
            onScroll={handleScroll}
          />

          <Composer
            value={draft}
            loading={loading}
            onChange={setDraft}
            onSubmit={onSubmit}
          />

          {error && <p className="error-text">{error}</p>}
        </section>
      </main>
    </div>
  );
}

export default App;
