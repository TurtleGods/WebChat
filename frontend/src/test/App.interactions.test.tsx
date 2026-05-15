/**
 * Integration tests for App user interactions:
 * sending messages, streaming, deleting schedules, clearing chat.
 */
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "../App";
import type { Schedule } from "../types";

// ── Shared fixtures ───────────────────────────────────────────────────────────

const baseSchedule: Schedule = {
  id: 1,
  title: "Team sync",
  description: "",
  starts_at: "2026-05-20 10:00",
  ends_at: "",
  location: "",
  participant_name: "",
  status: "scheduled",
  created_at: "2026-05-15T00:00:00Z",
  updated_at: "2026-05-15T00:00:00Z"
};

// ── Module mock ───────────────────────────────────────────────────────────────

vi.mock("../api", () => ({
  getSchedules: vi.fn().mockResolvedValue([]),
  deleteSchedule: vi.fn().mockResolvedValue(undefined),
  streamChatMessage: vi.fn()
}));

import * as api from "../api";

// ── Helpers ───────────────────────────────────────────────────────────────────

// The textarea and username input are both "textbox" roles.
// Use placeholder text to target the composer specifically.
const getComposer = () => screen.getByPlaceholderText(/幫我規劃/);

// Render and wait for the initial getSchedules() effect to settle so each test
// starts from a clean, fully-mounted state with no pending act() work.
async function renderAndSettle() {
  render(<App />);
  await screen.findByText("目前沒有資料");
}

async function renderAndSettleWithSchedules(schedules: Schedule[]) {
  vi.mocked(api.getSchedules).mockResolvedValue(schedules);
  render(<App />);
  await screen.findByText(schedules[0].title);
}

// ── Simulate a successful stream ──────────────────────────────────────────────

function mockStream(
  deltas: string[],
  opts: { schedules?: Schedule[]; createdSchedule?: boolean } = {}
) {
  vi.mocked(api.streamChatMessage).mockImplementation(async (_payload, handlers) => {
    handlers.onStart?.();
    for (const delta of deltas) {
      handlers.onDelta(delta);
    }
    handlers.onDone({
      assistant_message: deltas.join(""),
      schedules: opts.schedules ?? [],
      created_schedule: opts.createdSchedule ?? false
    });
  });
}

// ── Setup / teardown ──────────────────────────────────────────────────────────

beforeEach(() => {
  vi.mocked(api.getSchedules).mockResolvedValue([]);
});

afterEach(() => {
  vi.clearAllMocks();
});

// ── Composer ──────────────────────────────────────────────────────────────────

describe("Composer", () => {
  it("enables the submit button when the textarea has content", async () => {
    const user = userEvent.setup();
    await renderAndSettle();
    await user.type(getComposer(), "Hello");
    expect(screen.getByRole("button", { name: "送出" })).toBeEnabled();
  });

  it("disables the submit button when textarea is only whitespace", async () => {
    const user = userEvent.setup();
    await renderAndSettle();
    await user.type(getComposer(), "   ");
    expect(screen.getByRole("button", { name: "送出" })).toBeDisabled();
  });

  it("clears the textarea after submitting", async () => {
    mockStream(["Hi"]);
    const user = userEvent.setup();
    await renderAndSettle();
    await user.type(getComposer(), "Hello");
    await user.click(screen.getByRole("button", { name: "送出" }));
    await waitFor(() => expect(getComposer()).toHaveValue(""));
  });

  it("submits when Enter is pressed (without Shift)", async () => {
    mockStream(["ok"]);
    const user = userEvent.setup();
    await renderAndSettle();
    await user.type(getComposer(), "Hello{Enter}");
    await waitFor(() => expect(api.streamChatMessage).toHaveBeenCalledTimes(1));
  });

  it("does NOT submit on Shift+Enter", async () => {
    const user = userEvent.setup();
    await renderAndSettle();
    await user.type(getComposer(), "Hello{Shift>}{Enter}{/Shift}");
    expect(api.streamChatMessage).not.toHaveBeenCalled();
  });
});

// ── Sending messages ──────────────────────────────────────────────────────────

describe("Sending a message", () => {
  it("appends the user message bubble to the transcript", async () => {
    mockStream(["Response text"]);
    const user = userEvent.setup();
    await renderAndSettle();
    await user.type(getComposer(), "Hello assistant");
    await user.click(screen.getByRole("button", { name: "送出" }));
    expect(await screen.findByText("Hello assistant")).toBeInTheDocument();
  });

  it("appends the assistant reply bubble after streaming completes", async () => {
    mockStream(["Great", " answer"]);
    const user = userEvent.setup();
    await renderAndSettle();
    await user.type(getComposer(), "Hi");
    await user.click(screen.getByRole("button", { name: "送出" }));
    expect(await screen.findByText("Great answer")).toBeInTheDocument();
  });

  it("shows streaming deltas in the transcript while the stream is in progress", async () => {
    let resolveDone!: () => void;
    const donePending = new Promise<void>((r) => (resolveDone = r));

    vi.mocked(api.streamChatMessage).mockImplementation(async (_payload, handlers) => {
      handlers.onStart?.();
      handlers.onDelta("Streaming...");
      await donePending;
      handlers.onDone({ assistant_message: "Streaming...", schedules: [], created_schedule: false });
    });

    const user = userEvent.setup();
    await renderAndSettle();
    await user.type(getComposer(), "Hi");
    await user.click(screen.getByRole("button", { name: "送出" }));

    expect(await screen.findByText("Streaming...")).toBeInTheDocument();
    resolveDone();
  });

  it("calls streamChatMessage with trimmed message and recent history", async () => {
    mockStream(["ok"]);
    const user = userEvent.setup();
    await renderAndSettle();
    await user.type(getComposer(), "  Hello  ");
    await user.click(screen.getByRole("button", { name: "送出" }));
    await waitFor(() => expect(api.streamChatMessage).toHaveBeenCalledTimes(1));
    const [payload] = vi.mocked(api.streamChatMessage).mock.calls[0];
    expect(payload.message).toBe("Hello");
    expect(Array.isArray(payload.history)).toBe(true);
  });

  it("passes the current user_name to streamChatMessage", async () => {
    mockStream(["ok"]);
    const user = userEvent.setup();
    await renderAndSettle();
    const nameInput = screen.getByDisplayValue("User");
    await user.clear(nameInput);
    await user.type(nameInput, "Alice");
    await user.type(getComposer(), "Hello");
    await user.click(screen.getByRole("button", { name: "送出" }));
    await waitFor(() => expect(api.streamChatMessage).toHaveBeenCalledTimes(1));
    const [payload] = vi.mocked(api.streamChatMessage).mock.calls[0];
    expect(payload.user_name).toBe("Alice");
  });

  it("shows '回覆中...' on the button while loading and disables it", async () => {
    let resolveDone!: () => void;
    const donePending = new Promise<void>((r) => (resolveDone = r));
    vi.mocked(api.streamChatMessage).mockImplementation(async (_payload, handlers) => {
      handlers.onStart?.();
      await donePending;
      handlers.onDone({ assistant_message: "", schedules: [], created_schedule: false });
    });

    const user = userEvent.setup();
    await renderAndSettle();
    await user.type(getComposer(), "Hi");
    await user.click(screen.getByRole("button", { name: "送出" }));

    expect(await screen.findByRole("button", { name: "回覆中..." })).toBeDisabled();
    resolveDone();
  });

  it("shows an error message when streamChatMessage throws", async () => {
    vi.mocked(api.streamChatMessage).mockRejectedValue(new Error("Network failure"));
    const user = userEvent.setup();
    await renderAndSettle();
    await user.type(getComposer(), "Hi");
    await user.click(screen.getByRole("button", { name: "送出" }));
    expect(await screen.findByText("Network failure")).toBeInTheDocument();
  });

  it("restores message in textarea when stream throws", async () => {
    vi.mocked(api.streamChatMessage).mockRejectedValue(new Error("fail"));
    const user = userEvent.setup();
    await renderAndSettle();
    await user.type(getComposer(), "My message");
    await user.click(screen.getByRole("button", { name: "送出" }));
    await screen.findByText("fail");
    expect(getComposer()).toHaveValue("My message");
  });

  it("clears previous error when a new message is submitted", async () => {
    vi.mocked(api.streamChatMessage)
      .mockRejectedValueOnce(new Error("first error"))
      .mockImplementationOnce(async (_payload, handlers) => {
        handlers.onDone({ assistant_message: "ok", schedules: [], created_schedule: false });
      });

    const user = userEvent.setup();
    await renderAndSettle();

    await user.type(getComposer(), "msg1");
    await user.click(screen.getByRole("button", { name: "送出" }));
    await screen.findByText("first error");

    await user.type(getComposer(), "msg2");
    await user.click(screen.getByRole("button", { name: "送出" }));
    await waitFor(() => expect(screen.queryByText("first error")).not.toBeInTheDocument());
  });

  it("updates the schedule list after streaming completes (reflects API state)", async () => {
    // App calls loadSchedules() inside onDone, so the final list reflects
    // whatever getSchedules() returns — not just the SSE payload.
    vi.mocked(api.getSchedules)
      .mockResolvedValueOnce([])           // initial mount
      .mockResolvedValueOnce([baseSchedule]); // called inside onDone
    mockStream(["sure!"], { schedules: [baseSchedule] });

    const user = userEvent.setup();
    render(<App />);
    await screen.findByText("目前沒有資料");

    await user.type(getComposer(), "create a schedule");
    await user.click(screen.getByRole("button", { name: "送出" }));
    expect(await screen.findByText("Team sync")).toBeInTheDocument();
  });
});

// ── Delete schedule ───────────────────────────────────────────────────────────

describe("Deleting a schedule", () => {
  it("removes the card from the list after deletion", async () => {
    await renderAndSettleWithSchedules([baseSchedule]);
    await userEvent.click(screen.getByRole("button", { name: /刪除 Team sync/ }));
    await waitFor(() => expect(screen.queryByText("Team sync")).not.toBeInTheDocument());
  });

  it("calls deleteSchedule with the correct id", async () => {
    await renderAndSettleWithSchedules([baseSchedule]);
    await userEvent.click(screen.getByRole("button", { name: /刪除 Team sync/ }));
    await waitFor(() => expect(api.deleteSchedule).toHaveBeenCalledWith(1));
  });

  it("disables the delete button while deletion is in progress", async () => {
    let resolve!: () => void;
    vi.mocked(api.deleteSchedule).mockReturnValue(new Promise<void>((r) => (resolve = r)));
    await renderAndSettleWithSchedules([baseSchedule]);

    const deleteBtn = screen.getByRole("button", { name: /刪除 Team sync/ });
    await userEvent.click(deleteBtn);

    expect(deleteBtn).toBeDisabled();
    resolve();
  });

  it("shows an error message when deleteSchedule rejects", async () => {
    vi.mocked(api.deleteSchedule).mockRejectedValue(new Error("Delete failed"));
    await renderAndSettleWithSchedules([baseSchedule]);
    await userEvent.click(screen.getByRole("button", { name: /刪除 Team sync/ }));
    expect(await screen.findByText("Delete failed")).toBeInTheDocument();
  });

  it("keeps the card in the list when deletion fails", async () => {
    vi.mocked(api.deleteSchedule).mockRejectedValue(new Error("fail"));
    await renderAndSettleWithSchedules([baseSchedule]);
    await userEvent.click(screen.getByRole("button", { name: /刪除 Team sync/ }));
    await screen.findByText("fail");
    expect(screen.getByText("Team sync")).toBeInTheDocument();
  });
});

// ── Clear chat ────────────────────────────────────────────────────────────────

describe("Clear chat", () => {
  it("resets the transcript to only the initial greeting", async () => {
    mockStream(["reply"]);
    const user = userEvent.setup();
    await renderAndSettle();

    await user.type(getComposer(), "Hi");
    await user.click(screen.getByRole("button", { name: "送出" }));
    await screen.findByText("reply");

    await user.click(screen.getByRole("button", { name: "清空聊天" }));

    expect(screen.getByText(/你好，我可以協助你規劃 schedule/)).toBeInTheDocument();
    expect(screen.queryByText("reply")).not.toBeInTheDocument();
  });

  it("clears any displayed error", async () => {
    vi.mocked(api.streamChatMessage).mockRejectedValue(new Error("oops"));
    const user = userEvent.setup();
    await renderAndSettle();

    await user.type(getComposer(), "Hi");
    await user.click(screen.getByRole("button", { name: "送出" }));
    await screen.findByText("oops");

    await user.click(screen.getByRole("button", { name: "清空聊天" }));
    expect(screen.queryByText("oops")).not.toBeInTheDocument();
  });

  it("clears the composer textarea", async () => {
    const user = userEvent.setup();
    await renderAndSettle();
    await user.type(getComposer(), "some text");
    await user.click(screen.getByRole("button", { name: "清空聊天" }));
    expect(getComposer()).toHaveValue("");
  });
});
