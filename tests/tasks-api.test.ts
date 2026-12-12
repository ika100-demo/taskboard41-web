import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { API_TIMEOUT_MS, createTask, listTasks } from "@/lib/tasks/api";

const API = "http://api.test";

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

/** A fetch that never answers but rejects when its signal aborts, like the real one. */
function hangingFetch() {
  return vi.fn((_url: unknown, init?: RequestInit) => {
    return new Promise<Response>((_resolve, reject) => {
      init?.signal?.addEventListener("abort", () => reject(init.signal?.reason ?? new Error("aborted")));
    });
  });
}

const tasks = [
  { id: "0b7e4f0e-0000-4000-8000-000000000001", title: "first", due_date: "2027-01-15" },
  { id: "0b7e4f0e-0000-4000-8000-000000000002", title: "second", due_date: null },
  { id: "0b7e4f0e-0000-4000-8000-000000000003", title: "third", due_date: "2026-12-31" },
];

beforeEach(() => {
  vi.stubEnv("TASKBOARD41_API_URL", API);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("listTasks", () => {
  it("AC-001.1 returns the tasks in the order the API returned them", async () => {
    const fetchMock = vi.fn(async () => json(200, tasks));
    vi.stubGlobal("fetch", fetchMock);
    const result = await listTasks();
    expect(result).toEqual({ ok: true, tasks });
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(String(url)).toBe(`${API}/tasks`);
    expect(init.cache).toBe("no-store");
  });

  it("AC-001.1 returns an empty list for []", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => json(200, [])));
    expect(await listTasks()).toEqual({ ok: true, tasks: [] });
  });

  it("AC-001.5 reports not ok on 503", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => json(503, { detail: "Task storage unavailable" })));
    expect(await listTasks()).toEqual({ ok: false });
  });

  it("AC-001.5 reports not ok on a status the contract does not list", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => json(500, { detail: "boom" })));
    expect(await listTasks()).toEqual({ ok: false });
  });

  it("AC-001.5 reports not ok on a body that is not the documented JSON", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("<html>oops</html>", { status: 200 })));
    expect(await listTasks()).toEqual({ ok: false });
    vi.stubGlobal("fetch", vi.fn(async () => json(200, { not: "an array" })));
    expect(await listTasks()).toEqual({ ok: false });
    vi.stubGlobal("fetch", vi.fn(async () => json(200, [{ id: 1, title: "x", due_date: null }])));
    expect(await listTasks()).toEqual({ ok: false });
  });

  it("AC-001.5 reports not ok on a refused connection", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => {
      throw new TypeError("fetch failed");
    }));
    expect(await listTasks()).toEqual({ ok: false });
  });

  it("AC-001.5 gives up when the API does not answer within the timeout", async () => {
    vi.stubGlobal("fetch", hangingFetch());
    expect(await listTasks({ timeoutMs: 30 })).toEqual({ ok: false });
  });

  it("AC-001.5 waits 6 seconds for the API by default", async () => {
    const timeoutSpy = vi.spyOn(AbortSignal, "timeout");
    vi.stubGlobal("fetch", vi.fn(async () => json(200, [])));
    await listTasks();
    expect(API_TIMEOUT_MS).toBe(6000);
    expect(timeoutSpy).toHaveBeenCalledWith(6000);
    timeoutSpy.mockRestore();
  });

  it("AC-001.5 reports not ok when TASKBOARD41_API_URL is unset", async () => {
    vi.stubEnv("TASKBOARD41_API_URL", "");
    const fetchMock = vi.fn(async () => json(200, []));
    vi.stubGlobal("fetch", fetchMock);
    expect(await listTasks()).toEqual({ ok: false });
  });
});

describe("createTask", () => {
  const input = { title: "  buy milk ", due_date: "2027-01-15" };

  it("AC-001.2 posts the title as entered and the due date to /tasks and returns the created task", async () => {
    const created = { id: "0b7e4f0e-0000-4000-8000-000000000009", ...input };
    const fetchMock = vi.fn(async () => json(201, created));
    vi.stubGlobal("fetch", fetchMock);
    const result = await createTask(input);
    expect(result).toEqual({ kind: "created", task: created });
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(String(url)).toBe(`${API}/tasks`);
    expect(init.method).toBe("POST");
    expect(new Headers(init.headers).get("Content-Type")).toBe("application/json");
    expect(JSON.parse(String(init.body))).toEqual({ title: "  buy milk ", due_date: "2027-01-15" });
  });

  it("AC-001.2 sends due_date null (not an empty string) when no date is picked", async () => {
    const fetchMock = vi.fn(async () => json(201, { id: "x", title: "t", due_date: null }));
    vi.stubGlobal("fetch", fetchMock);
    await createTask({ title: "t", due_date: null });
    const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(JSON.parse(String(init.body))).toEqual({ title: "t", due_date: null });
  });

  it("AC-001.4 maps 422 to invalid", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => json(422, { detail: [{ loc: ["body", "title"], type: "value_error", msg: "bad" }] })),
    );
    expect(await createTask(input)).toEqual({ kind: "invalid" });
  });

  it("AC-001.6 maps 503 to unavailable", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => json(503, { detail: "Task storage unavailable" })));
    expect(await createTask(input)).toEqual({ kind: "unavailable" });
  });

  it("AC-001.6 maps a status the contract does not list to unavailable", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => json(500, {})));
    expect(await createTask(input)).toEqual({ kind: "unavailable" });
  });

  it("AC-001.6 maps a 201 with a wrong body to unavailable", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("nope", { status: 201 })));
    expect(await createTask(input)).toEqual({ kind: "unavailable" });
  });

  it("AC-001.6 maps a refused connection to unavailable", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => {
      throw new TypeError("fetch failed");
    }));
    expect(await createTask(input)).toEqual({ kind: "unavailable" });
  });

  it("AC-001.6 waits 6 seconds for the API by default", async () => {
    const timeoutSpy = vi.spyOn(AbortSignal, "timeout");
    vi.stubGlobal("fetch", vi.fn(async () => json(201, { id: "x", title: "t", due_date: null })));
    await createTask(input);
    expect(timeoutSpy).toHaveBeenCalledWith(6000);
    timeoutSpy.mockRestore();
  });

  it("AC-001.6 maps no answer within the timeout to unavailable, without resending", async () => {
    const fetchMock = hangingFetch();
    vi.stubGlobal("fetch", fetchMock);
    expect(await createTask(input, { timeoutMs: 30 })).toEqual({ kind: "unavailable" });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
