import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { deleteSchedule, getSchedules, streamChatMessage } from "../api";
import type { Schedule } from "../types";

const mockSchedule: Schedule = {
  id: 1,
  title: "Team meeting",
  description: "Weekly sync",
  starts_at: "2026-05-20 10:00",
  ends_at: "2026-05-20 11:00",
  location: "Conference room A",
  participant_name: "Alice",
  status: "scheduled",
  created_at: "2026-05-15T00:00:00Z",
  updated_at: "2026-05-15T00:00:00Z"
};

function makeHeaders(contentType?: string) {
  return { get: (name: string) => (name === "content-type" ? (contentType ?? null) : null) };
}

function makeFetchMock(body: unknown, status = 200) {
  return vi.fn().mockResolvedValue({
    ok: status >= 200 && status < 300,
    status,
    headers: makeHeaders("application/json"),
    json: () => Promise.resolve(body),
    text: () => Promise.resolve(typeof body === "string" ? body : JSON.stringify(body))
  });
}

describe("getSchedules", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", makeFetchMock([mockSchedule]));
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("calls GET /schedules and returns the list", async () => {
    const result = await getSchedules();
    expect(fetch).toHaveBeenCalledWith(
      expect.stringContaining("/schedules"),
      expect.objectContaining({ headers: expect.objectContaining({ "Content-Type": "application/json" }) })
    );
    expect(result).toEqual([mockSchedule]);
  });

  it("throws when the response is not ok", async () => {
    vi.stubGlobal("fetch", makeFetchMock("Internal Server Error", 500));
    await expect(getSchedules()).rejects.toThrow("Internal Server Error");
  });
});

describe("deleteSchedule", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("calls DELETE /schedules/:id and resolves", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({ ok: true, status: 204, headers: makeHeaders(), text: () => Promise.resolve("") })
    );
    await expect(deleteSchedule(1)).resolves.toBeUndefined();
    expect(fetch).toHaveBeenCalledWith(expect.stringContaining("/schedules/1"), expect.objectContaining({ method: "DELETE" }));
  });

  it("throws when the response is not ok", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({ ok: false, status: 404, headers: makeHeaders(), text: () => Promise.resolve("Not found") })
    );
    await expect(deleteSchedule(999)).rejects.toThrow("Not found");
  });
});

// Helper to build an SSE ReadableStream from an array of event payloads
function makeSseStream(events: object[]): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  const chunks = events.map((e) => encoder.encode(`data: ${JSON.stringify(e)}\n\n`));

  let i = 0;
  return new ReadableStream({
    pull(controller) {
      if (i < chunks.length) {
        controller.enqueue(chunks[i++]);
      } else {
        controller.close();
      }
    }
  });
}

describe("streamChatMessage", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("calls onStart, onDelta for each chunk, and onDone with final payload", async () => {
    const sseEvents = [
      { type: "start" },
      { type: "delta", delta: "Hello" },
      { type: "delta", delta: " world" },
      {
        type: "done",
        assistant_message: "Hello world",
        created_schedule: false,
        schedules: [mockSchedule]
      }
    ];

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        body: makeSseStream(sseEvents)
      })
    );

    const onStart = vi.fn();
    const onDelta = vi.fn();
    const onDone = vi.fn();
    const onError = vi.fn();

    await streamChatMessage(
      { message: "Hi", history: [], user_name: "User" },
      { onStart, onDelta, onDone, onError }
    );

    expect(onStart).toHaveBeenCalledTimes(1);
    expect(onDelta).toHaveBeenNthCalledWith(1, "Hello");
    expect(onDelta).toHaveBeenNthCalledWith(2, " world");
    expect(onDone).toHaveBeenCalledWith({
      assistant_message: "Hello world",
      created_schedule: false,
      schedules: [mockSchedule]
    });
    expect(onError).not.toHaveBeenCalled();
  });

  it("calls onError and throws when the stream emits an error event", async () => {
    const sseEvents = [{ type: "start" }, { type: "error", detail: "AI service unavailable" }];

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        body: makeSseStream(sseEvents)
      })
    );

    const onError = vi.fn();

    await expect(
      streamChatMessage({ message: "Hi", history: [], user_name: "User" }, { onDelta: vi.fn(), onDone: vi.fn(), onError })
    ).rejects.toThrow("AI service unavailable");

    expect(onError).toHaveBeenCalledWith("AI service unavailable");
  });

  it("throws when the HTTP response itself is not ok", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        status: 502,
        body: null,
        text: () => Promise.resolve("Bad Gateway")
      })
    );

    await expect(
      streamChatMessage({ message: "Hi", history: [], user_name: "User" }, { onDelta: vi.fn(), onDone: vi.fn(), onError: vi.fn() })
    ).rejects.toThrow("Bad Gateway");
  });

  it("sends message, history, and user_name in the request body", async () => {
    const history = [{ role: "user" as const, content: "prev msg" }];

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        body: makeSseStream([
          { type: "start" },
          { type: "done", assistant_message: "ok", created_schedule: false, schedules: [] }
        ])
      })
    );

    await streamChatMessage(
      { message: "new msg", history, user_name: "Alice" },
      { onDelta: vi.fn(), onDone: vi.fn(), onError: vi.fn() }
    );

    const [, init] = (fetch as ReturnType<typeof vi.fn>).mock.calls[0];
    const body = JSON.parse(init.body as string);
    expect(body).toEqual({ message: "new msg", history, user_name: "Alice" });
  });
});
