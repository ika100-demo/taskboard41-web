import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createTask, listTasks } from "@/lib/tasks/api";

const task = { id: "a", title: "secret-title-xyz", due_date: null };

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status });
}

let out: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  vi.stubEnv("TASKBOARD41_API_URL", "http://api.test/");
  out = vi.spyOn(process.stdout, "write").mockImplementation(() => true);
});

afterEach(() => {
  out.mockRestore();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("tasks api client", () => {
  it("lists tasks and joins the path without a double slash", async () => {
    const f = vi.fn(async (..._args: unknown[]) => json(200, [task]));
    vi.stubGlobal("fetch", f);
    expect(await listTasks()).toEqual({ ok: true, tasks: [task] });
    expect(f.mock.calls[0]?.[0]).toBe("http://api.test/tasks");
  });

  it("returns an empty list", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => json(200, [])));
    expect(await listTasks()).toEqual({ ok: true, tasks: [] });
  });

  it.each([
    ["malformed body", () => json(200, [{ id: 1 }])],
    ["503", () => json(503, { detail: "x" })],
    ["500", () => json(500, {})],
  ])("list is not ok on %s", async (_n, make) => {
    vi.stubGlobal("fetch", vi.fn(async () => make()));
    expect(await listTasks()).toEqual({ ok: false });
  });

  it("list is not ok when refused or timed out", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => { throw new TypeError("fetch failed"); }));
    expect(await listTasks()).toEqual({ ok: false });
    const timeout = new DOMException("t", "TimeoutError");
    vi.stubGlobal("fetch", vi.fn(async () => { throw timeout; }));
    expect(await listTasks()).toEqual({ ok: false });
    expect(out.mock.calls.join("")).toContain("TimeoutError");
  });

  it("is unavailable and does not fetch when the URL is unset", async () => {
    vi.stubEnv("TASKBOARD41_API_URL", "");
    const f = vi.fn();
    vi.stubGlobal("fetch", f);
    expect(await listTasks()).toEqual({ ok: false });
    expect(await createTask({ title: "t", due_date: null })).toEqual({ kind: "unavailable" });
    expect(f).not.toHaveBeenCalled();
  });

  it("creates a task and posts the JSON body", async () => {
    const f = vi.fn(async (..._args: unknown[]) => json(201, task));
    vi.stubGlobal("fetch", f);
    expect(await createTask({ title: "t", due_date: null })).toEqual({ kind: "created", task });
    const init = f.mock.calls[0]?.[1] as unknown as RequestInit;
    expect(init.method).toBe("POST");
    expect(JSON.parse(String(init.body))).toEqual({ title: "t", due_date: null });
  });

  it("maps 422 to invalid and other outcomes to unavailable", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => json(422, {})));
    expect(await createTask({ title: "t", due_date: null })).toEqual({ kind: "invalid" });
    vi.stubGlobal("fetch", vi.fn(async () => json(503, {})));
    expect(await createTask({ title: "t", due_date: null })).toEqual({ kind: "unavailable" });
  });

  it("never logs the request body or title", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => json(422, {})));
    await createTask({ title: "secret-title-xyz", due_date: null });
    vi.stubGlobal("fetch", vi.fn(async () => json(503, {})));
    await createTask({ title: "secret-title-xyz", due_date: null });
    expect(out).toHaveBeenCalled();
    expect(out.mock.calls.join("")).not.toContain("secret-title-xyz");
  });
});
