import type { ChatResponse, Task, TaskSummary } from "./types";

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

export function getTasks(): Promise<TaskSummary[]> {
  return request<TaskSummary[]>("/tasks");
}

export function getTask(taskId: number): Promise<Task> {
  return request<Task>(`/tasks/${taskId}`);
}

export function sendChatMessage(payload: {
  message: string;
  task_id?: number;
  user_name: string;
  manager_name: string;
}): Promise<ChatResponse> {
  return request<ChatResponse>("/chat", {
    method: "POST",
    body: JSON.stringify(payload)
  });
}

export function updatePhase(
  taskId: number,
  phaseId: number,
  payload: Partial<{
    name: string;
    description: string;
    status: string;
    due_date: string | null;
    estimated_days: number;
  }>
): Promise<Task> {
  return request<Task>(`/tasks/${taskId}/phases/${phaseId}`, {
    method: "PATCH",
    body: JSON.stringify(payload)
  });
}

export function reportPhase(
  taskId: number,
  phaseId: number,
  payload: { status: string; note: string; reported_by: string }
): Promise<Task> {
  return request<Task>(`/tasks/${taskId}/phases/${phaseId}/report`, {
    method: "POST",
    body: JSON.stringify(payload)
  });
}
