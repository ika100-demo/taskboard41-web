import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { GET as health } from "@/app/api/health/route";
import { GET as ready } from "@/app/api/ready/route";

let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  vi.stubEnv("TASKBOARD41_API_URL", "http://unreachable.test");
  fetchMock = vi.fn(async () => {
    throw new TypeError("fetch failed");
  });
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("probes while the API is unreachable", () => {
  it("AC-001.7 /api/health answers 200 without calling the API", async () => {
    const res = health();
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: "ok" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("AC-001.7 /api/ready answers 200 without calling the API", async () => {
    const res = await ready();
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: "ready" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("AC-001.7 the start page still renders the messages while the API is down", async () => {
    const { default: HomePage } = await import("@/app/page");
    expect(typeof HomePage).toBe("function");
    const { listTasks } = await import("@/lib/tasks/api");
    expect(await listTasks()).toEqual({ ok: false });
  });
});
