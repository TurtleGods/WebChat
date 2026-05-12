import { FormEvent, KeyboardEvent, useEffect, useMemo, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

import { deleteSchedule, getSchedules, streamChatMessage } from "./api";
import type { Message, Schedule } from "./types";

const initialAssistantGreeting =
  "你好，我可以協助你規劃 schedule、查詢既有預約，或在你確認後建立新的 schedule。你想先規劃哪件事？";

function MarkdownMessage({ content }: { content: string }) {
  return (
    <div className="markdown-content">
      <ReactMarkdown remarkPlugins={[remarkGfm]}>{content}</ReactMarkdown>
    </div>
  );
}

function formatScheduleTime(schedule: Schedule) {
  if (!schedule.starts_at) {
    return "時間未指定";
  }

  return schedule.ends_at ? `${schedule.starts_at} - ${schedule.ends_at}` : schedule.starts_at;
}

function App() {
  const [messages, setMessages] = useState<Message[]>([
    {
      id: 1,
      role: "assistant",
      content: initialAssistantGreeting,
      created_at: new Date().toISOString()
    }
  ]);
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [message, setMessage] = useState("");
  const [userName, setUserName] = useState("User");
  const [loading, setLoading] = useState(false);
  const [deletingScheduleId, setDeletingScheduleId] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [streamingAssistantMessage, setStreamingAssistantMessage] = useState("");
  const transcriptRef = useRef<HTMLDivElement | null>(null);
  const shouldStickToBottomRef = useRef(true);

  async function loadSchedules() {
    const items = await getSchedules();
    setSchedules(items);
  }

  useEffect(() => {
    loadSchedules().catch((loadError: Error) => {
      setError(loadError.message);
    });
  }, []);

  const displayedMessages = useMemo(() => {
    if (!streamingAssistantMessage && !loading) {
      return messages;
    }

    return [
      ...messages,
      {
        id: -1,
        role: "assistant" as const,
        content: streamingAssistantMessage,
        created_at: new Date().toISOString()
      }
    ];
  }, [messages, loading, streamingAssistantMessage]);

  useEffect(() => {
    const transcript = transcriptRef.current;
    if (!transcript || !shouldStickToBottomRef.current) {
      return;
    }

    transcript.scrollTop = transcript.scrollHeight;
  }, [displayedMessages, streamingAssistantMessage]);

  function handleTranscriptScroll() {
    const transcript = transcriptRef.current;
    if (!transcript) {
      return;
    }

    const distanceFromBottom =
      transcript.scrollHeight - transcript.scrollTop - transcript.clientHeight;
    shouldStickToBottomRef.current = distanceFromBottom < 48;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!message.trim() || loading) {
      return;
    }

    const outgoingMessage = message.trim();
    const userMessage: Message = {
      id: Date.now(),
      role: "user",
      content: outgoingMessage,
      created_at: new Date().toISOString()
    };
    const nextMessages = [...messages, userMessage];

    setMessages(nextMessages);
    shouldStickToBottomRef.current = true;
    setMessage("");
    setLoading(true);
    setError("");
    setStreamingAssistantMessage("");

    try {
      await streamChatMessage(
        {
          message: outgoingMessage,
          history: messages.slice(-12).map((entry) => ({
            role: entry.role,
            content: entry.content
          })),
          user_name: userName
        },
        {
          onDelta: (delta) => {
            setStreamingAssistantMessage((current) => current + delta);
          },
          onDone: async (response) => {
            const assistantMessage: Message = {
              id: Date.now() + 1,
              role: "assistant",
              content: response.assistant_message,
              created_at: new Date().toISOString()
            };
            setMessages([...nextMessages, assistantMessage]);
            setStreamingAssistantMessage("");
            setSchedules(response.schedules);
            await loadSchedules();
          },
          onError: (detail) => {
            setError(detail);
          }
        }
      );
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "送出訊息失敗");
      setMessage(outgoingMessage);
    } finally {
      setLoading(false);
      setStreamingAssistantMessage("");
    }
  }

  function handleComposerKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key !== "Enter" || event.shiftKey) {
      return;
    }

    event.preventDefault();
    event.currentTarget.form?.requestSubmit();
  }

  function clearConversation() {
    shouldStickToBottomRef.current = true;
    setMessages([
      {
        id: Date.now(),
        role: "assistant",
        content: initialAssistantGreeting,
        created_at: new Date().toISOString()
      }
    ]);
    setMessage("");
    setError("");
    setStreamingAssistantMessage("");
  }

  async function handleDeleteSchedule(scheduleId: number) {
    setDeletingScheduleId(scheduleId);
    setError("");

    try {
      await deleteSchedule(scheduleId);
      setSchedules((current) => current.filter((schedule) => schedule.id !== scheduleId));
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : "刪除 schedule 失敗");
    } finally {
      setDeletingScheduleId(null);
    }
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
                  disabled={deletingScheduleId === schedule.id}
                  onClick={() => handleDeleteSchedule(schedule.id)}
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
            <input value={userName} onChange={(event) => setUserName(event.target.value)} />
          </label>
        </section>

        <section className="panel transcript-panel">
          <div className="panel-header">
            <h3>Conversation</h3>
            <p>規劃內容會留在本次聊天；只有明確建立的 schedule 會存到左側列表。</p>
          </div>

          <div className="transcript" ref={transcriptRef} onScroll={handleTranscriptScroll}>
            {displayedMessages.map((entry) => (
              <article key={entry.id} className={`bubble bubble-${entry.role}`}>
                <div className="bubble-role">{entry.role}</div>
                <MarkdownMessage content={entry.content} />
              </article>
            ))}
          </div>

          <form className="composer" onSubmit={handleSubmit}>
            <textarea
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              onKeyDown={handleComposerKeyDown}
              placeholder="例如：幫我規劃下週的讀書 schedule，或查明天下午有沒有預約..."
              rows={4}
            />
            <button className="primary-button" type="submit" disabled={loading || !message.trim()}>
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
