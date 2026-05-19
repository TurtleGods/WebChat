import { useMemo, useState } from "react";
import { streamChatMessage } from "../api";
import type { Message, Schedule } from "../types";

const INITIAL_GREETING =
  "你好，我可以協助你規劃 schedule、查詢既有預約，或在你確認後建立新的 schedule。你想先規劃哪件事？";

function makeGreeting(): Message {
  return { id: Date.now(), role: "assistant", content: INITIAL_GREETING, created_at: new Date().toISOString() };
}

export function useStreamingChat(
  onSchedulesUpdated: (schedules: Schedule[]) => void,
  stickToBottom: () => void,
) {
  const [messages, setMessages] = useState<Message[]>([makeGreeting()]);
  const [draft, setDraft] = useState("");
  const [userName, setUserName] = useState("User");
  const [loading, setLoading] = useState(false);
  const [streamingContent, setStreamingContent] = useState("");
  const [error, setError] = useState("");

  const displayedMessages = useMemo(() => {
    if (!streamingContent && !loading) return messages;
    return [
      ...messages,
      { id: -1, role: "assistant" as const, content: streamingContent, created_at: new Date().toISOString() }
    ];
  }, [messages, loading, streamingContent]);

  async function handleSubmit(outgoing: string) {
    const userMsg: Message = { id: Date.now(), role: "user", content: outgoing, created_at: new Date().toISOString() };
    const nextMessages = [...messages, userMsg];

    setMessages(nextMessages);
    stickToBottom();
    setDraft("");
    setLoading(true);
    setError("");
    setStreamingContent("");

    try {
      await streamChatMessage(
        {
          message: outgoing,
          history: messages.slice(-12).map((m) => ({ role: m.role, content: m.content })),
          user_name: userName
        },
        {
          onDelta: (delta) => setStreamingContent((prev) => prev + delta),
          onDone: (response) => {
            setMessages([
              ...nextMessages,
              { id: Date.now() + 1, role: "assistant", content: response.assistant_message, created_at: new Date().toISOString() }
            ]);
            setStreamingContent("");
            // Use the schedule list from the SSE done payload directly — no
            // extra GET needed since the backend already returns current state.
            onSchedulesUpdated(response.schedules);
          },
          onError: (detail) => setError(detail)
        }
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "送出訊息失敗");
      setDraft(outgoing);
    } finally {
      setLoading(false);
      setStreamingContent("");
    }
  }

  function clearConversation() {
    stickToBottom();
    setMessages([makeGreeting()]);
    setDraft("");
    setError("");
    setStreamingContent("");
  }

  return {
    messages,
    displayedMessages,
    draft,
    setDraft,
    userName,
    setUserName,
    loading,
    streamingContent,
    error,
    setError,
    handleSubmit,
    clearConversation
  };
}
