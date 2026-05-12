export type ChatRole = "user" | "assistant";

export type Message = {
  id: number;
  role: ChatRole;
  content: string;
  created_at: string;
};

export type Schedule = {
  id: number;
  title: string;
  description: string;
  starts_at: string;
  ends_at: string;
  location: string;
  participant_name: string;
  status: string;
  created_at: string;
  updated_at: string;
};

export type ChatResponse = {
  assistant_message: string;
  schedules: Schedule[];
  created_schedule: boolean;
};
