/**
 * Tests for App rendering and pure helper logic.
 * API calls are mocked so no real network traffic occurs.
 */
import { render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "../App";
import type { Schedule } from "../types";

// ── Shared mock data ──────────────────────────────────────────────────────────

const scheduleWithFullDetails: Schedule = {
  id: 1,
  title: "Dentist appointment",
  description: "",
  starts_at: "2026-05-20 09:00",
  ends_at: "2026-05-20 10:00",
  location: "City Dental Clinic",
  participant_name: "Alice",
  status: "scheduled",
  created_at: "2026-05-15T00:00:00Z",
  updated_at: "2026-05-15T00:00:00Z"
};

const scheduleNoTime: Schedule = {
  ...scheduleWithFullDetails,
  id: 2,
  title: "Flexible task",
  starts_at: "",
  ends_at: "",
  location: "",
  participant_name: ""
};

// ── Module mock ───────────────────────────────────────────────────────────────

vi.mock("../api", () => ({
  getSchedules: vi.fn().mockResolvedValue([]),
  deleteSchedule: vi.fn().mockResolvedValue(undefined),
  streamChatMessage: vi.fn()
}));

import * as api from "../api";

// ── Setup / teardown ──────────────────────────────────────────────────────────

beforeEach(() => {
  vi.mocked(api.getSchedules).mockResolvedValue([]);
});

afterEach(() => {
  vi.clearAllMocks();
});

// findByText("目前沒有資料") waits for the initial getSchedules() effect to settle,
// which prevents act() warnings from async state updates after render.
async function renderAndSettle() {
  render(<App />);
  await screen.findByText("目前沒有資料");
}

// ── Rendering ─────────────────────────────────────────────────────────────────

describe("App — initial render", () => {
  it("shows the app title and subtitle", async () => {
    await renderAndSettle();
    expect(screen.getByText("WebChat")).toBeInTheDocument();
    expect(screen.getByText("Schedule 規劃助理")).toBeInTheDocument();
  });

  it("shows the initial assistant greeting message", async () => {
    await renderAndSettle();
    expect(
      screen.getByText(/你好，我可以協助你規劃 schedule/)
    ).toBeInTheDocument();
  });

  it("renders the message composer textarea and submit button", async () => {
    await renderAndSettle();
    expect(screen.getByPlaceholderText(/幫我規劃/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "送出" })).toBeInTheDocument();
  });

  it("submit button is disabled when textarea is empty", async () => {
    await renderAndSettle();
    expect(screen.getByRole("button", { name: "送出" })).toBeDisabled();
  });

  it("shows '目前沒有資料' when schedule list is empty", async () => {
    render(<App />);
    expect(await screen.findByText("目前沒有資料")).toBeInTheDocument();
  });

  it("calls getSchedules on mount", async () => {
    await renderAndSettle();
    expect(api.getSchedules).toHaveBeenCalledTimes(1);
  });
});

describe("App — schedule list rendering", () => {
  it("displays schedule cards when schedules are loaded", async () => {
    vi.mocked(api.getSchedules).mockResolvedValue([scheduleWithFullDetails]);
    render(<App />);
    expect(await screen.findByText("Dentist appointment")).toBeInTheDocument();
  });

  it("shows the schedule count label", async () => {
    vi.mocked(api.getSchedules).mockResolvedValue([scheduleWithFullDetails]);
    render(<App />);
    expect(await screen.findByText("1 筆資料")).toBeInTheDocument();
  });

  it("shows time range when both starts_at and ends_at are present", async () => {
    vi.mocked(api.getSchedules).mockResolvedValue([scheduleWithFullDetails]);
    render(<App />);
    expect(await screen.findByText("2026-05-20 09:00 - 2026-05-20 10:00")).toBeInTheDocument();
  });

  it("shows only starts_at when ends_at is absent", async () => {
    const onlyStart: Schedule = { ...scheduleWithFullDetails, ends_at: "" };
    vi.mocked(api.getSchedules).mockResolvedValue([onlyStart]);
    render(<App />);
    expect(await screen.findByText("2026-05-20 09:00")).toBeInTheDocument();
  });

  it("shows '時間未指定' when starts_at is empty", async () => {
    vi.mocked(api.getSchedules).mockResolvedValue([scheduleNoTime]);
    render(<App />);
    expect(await screen.findByText("時間未指定")).toBeInTheDocument();
  });

  it("shows location when present", async () => {
    vi.mocked(api.getSchedules).mockResolvedValue([scheduleWithFullDetails]);
    render(<App />);
    expect(await screen.findByText("地點：City Dental Clinic")).toBeInTheDocument();
  });

  it("shows participant when present", async () => {
    vi.mocked(api.getSchedules).mockResolvedValue([scheduleWithFullDetails]);
    render(<App />);
    expect(await screen.findByText("對象：Alice")).toBeInTheDocument();
  });

  it("omits location line when location is empty", async () => {
    vi.mocked(api.getSchedules).mockResolvedValue([scheduleNoTime]);
    render(<App />);
    await screen.findByText("Flexible task");
    expect(screen.queryByText(/地點：/)).not.toBeInTheDocument();
  });

  it("omits participant line when participant_name is empty", async () => {
    vi.mocked(api.getSchedules).mockResolvedValue([scheduleNoTime]);
    render(<App />);
    await screen.findByText("Flexible task");
    expect(screen.queryByText(/對象：/)).not.toBeInTheDocument();
  });

  it("renders a delete button for each schedule card", async () => {
    vi.mocked(api.getSchedules).mockResolvedValue([scheduleWithFullDetails]);
    render(<App />);
    await screen.findByText("Dentist appointment");
    expect(
      screen.getByRole("button", { name: /刪除 Dentist appointment/ })
    ).toBeInTheDocument();
  });

  it("renders multiple schedule cards", async () => {
    const second: Schedule = { ...scheduleWithFullDetails, id: 2, title: "Team standup" };
    vi.mocked(api.getSchedules).mockResolvedValue([scheduleWithFullDetails, second]);
    render(<App />);
    expect(await screen.findByText("Dentist appointment")).toBeInTheDocument();
    expect(screen.getByText("Team standup")).toBeInTheDocument();
    expect(screen.getByText("2 筆資料")).toBeInTheDocument();
  });
});

describe("App — user name field", () => {
  it("renders a user name input with default value 'User'", async () => {
    await renderAndSettle();
    expect(screen.getByDisplayValue("User")).toBeInTheDocument();
  });
});

describe("App — clear chat button", () => {
  it("renders the clear chat button", async () => {
    await renderAndSettle();
    expect(screen.getByRole("button", { name: "清空聊天" })).toBeInTheDocument();
  });
});

describe("App — error display on mount failure", () => {
  it("shows an error message when getSchedules rejects", async () => {
    vi.mocked(api.getSchedules).mockRejectedValue(new Error("Network error"));
    render(<App />);
    expect(await screen.findByText("Network error")).toBeInTheDocument();
  });
});
