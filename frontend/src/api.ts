import type { ChatResponse, Message, Schedule } from "./types";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? "http://localhost:8000/api";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {})
    },
    ...init
  });

  if (!response.ok) {
    const message = await response.text();
    throw new Error(message || `Request failed with status ${response.status}`);
  }

  return response.json() as Promise<T>;
}

export function getSchedules(): Promise<Schedule[]> {
  return request<Schedule[]>("/schedules");
}

export async function deleteSchedule(scheduleId: number): Promise<void> {
  const response = await fetch(`${API_BASE_URL}/schedules/${scheduleId}`, {
    method: "DELETE"
  });

  if (!response.ok) {
    const message = await response.text();
    throw new Error(message || `Request failed with status ${response.status}`);
  }
}

export async function streamChatMessage(
  payload: {
    message: string;
    history: Pick<Message, "role" | "content">[];
    user_name: string;
  },
  handlers: {
    onStart?: () => void;
    onDelta: (delta: string) => void;
    onDone: (response: ChatResponse) => void;
    onError: (message: string) => void;
  }
): Promise<void> {
  const response = await fetch(`${API_BASE_URL}/chat/stream`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify(payload)
  });

  if (!response.ok || !response.body) {
    const message = await response.text();
    throw new Error(message || `Request failed with status ${response.status}`);
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { value, done } = await reader.read();
    if (done) {
      break;
    }

    buffer += decoder.decode(value, { stream: true });
    const events = buffer.split("\n\n");
    buffer = events.pop() ?? "";

    for (const eventBlock of events) {
      const dataLines = eventBlock
        .split("\n")
        .filter((line) => line.startsWith("data: "))
        .map((line) => line.slice(6));

      if (!dataLines.length) {
        continue;
      }

      const payloadText = dataLines.join("\n");
      const event = JSON.parse(payloadText) as
        | { type: "start" }
        | { type: "delta"; delta: string }
        | {
            type: "done";
            assistant_message: string;
            created_schedule: boolean;
            schedules: Schedule[];
          }
        | { type: "error"; detail: string };

      if (event.type === "start") {
        handlers.onStart?.();
      } else if (event.type === "delta") {
        handlers.onDelta(event.delta);
      } else if (event.type === "done") {
        handlers.onDone({
          assistant_message: event.assistant_message,
          schedules: event.schedules,
          created_schedule: event.created_schedule
        });
      } else if (event.type === "error") {
        handlers.onError(event.detail);
        throw new Error(event.detail);
      }
    }
  }
}
