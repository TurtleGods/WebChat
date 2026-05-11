export type Message = {
  id: number;
  role: string;
  content: string;
  created_at: string;
};

export type TaskUpdate = {
  id: number;
  status: string;
  note: string;
  reported_by: string;
  created_at: string;
};

export type Phase = {
  id: number;
  name: string;
  description: string;
  status: string;
  due_date: string | null;
  estimated_days: number;
  sort_order: number;
  updates: TaskUpdate[];
};

export type Reminder = {
  id: number;
  phase_name: string;
  channel: string;
  recipient: string;
  scheduled_for: string;
  status: string;
  last_error: string;
};

export type TaskSummary = {
  id: number;
  title: string;
  summary: string;
  status: string;
  owner_name: string;
  manager_name: string;
  updated_at: string;
};

export type Task = TaskSummary & {
  goal: string;
  phases: Phase[];
  messages: Message[];
  reminders: Reminder[];
};

export type ChatResponse = {
  assistant_message: string;
  task: Task;
  created_task: boolean;
};
