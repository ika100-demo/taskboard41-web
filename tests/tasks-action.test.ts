import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const revalidatePath = vi.fn();
vi.mock("next/cache", () => ({ revalidatePath }));

import { createTaskAction } from "@/app/actions";
import { INITIAL_FORM_STATE } from "@/lib/tasks/form-state";

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

function form(title: string, due_date = ""): FormData {
  const fd = new FormData();
  fd.set("title", title);
  fd.set("due_date", due_date);
  return fd;
}

let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  revalidatePath.mockClear();
  vi.stubEnv("TASKBOARD41_API_URL", "http://api.test");
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("createTaskAction", () => {
  it("AC-001.2 posts to the API, revalidates / and clears the form on 201", async () => {
    fetchMock.mockResolvedValue(json(201, { id: "1", title: "milk", due_date: "2027-01-15" }));
    const state = await createTaskAction(INITIAL_FORM_STATE, form("milk", "2027-01-15"));
    expect(String(fetchMock.mock.calls[0][0])).toBe("http://api.test/tasks");
    expect(JSON.parse(String((fetchMock.mock.calls[0][1] as RequestInit).body))).toEqual({
      title: "milk",
      due_date: "2027-01-15",
    });
    expect(revalidatePath).toHaveBeenCalledWith("/");
    expect(state.status).toBe("created");
    expect(state.values).toEqual({ title: "", due_date: "" });
  });

  it("AC-001.2 sends due_date null when the date is empty", async () => {
    fetchMock.mockResolvedValue(json(201, { id: "1", title: "milk", due_date: null }));
    await createTaskAction(INITIAL_FORM_STATE, form("milk"));
    expect(JSON.parse(String((fetchMock.mock.calls[0][1] as RequestInit).body))).toEqual({
      title: "milk",
      due_date: null,
    });
  });

  it.each([["empty", ""], ["whitespace-only", "  \t "], ["too long", "x".repeat(201)]])(
    "AC-001.3 does not call the API for a %s title (no-JS path)",
    async (_name, title) => {
      const state = await createTaskAction(INITIAL_FORM_STATE, form(title, "2027-01-15"));
      expect(fetchMock).not.toHaveBeenCalled();
      expect(revalidatePath).not.toHaveBeenCalled();
      expect(state.status).toBe("invalid");
      expect(state.titleError).toBe("Title is required (1 to 200 characters)");
      expect(state.values).toEqual({ title, due_date: "2027-01-15" });
    },
  );

  it("AC-001.4 keeps the values, shows the title message and does not revalidate on 422", async () => {
    fetchMock.mockResolvedValue(json(422, { detail: [{ loc: ["body", "title"], type: "value_error", msg: "x" }] }));
    const state = await createTaskAction(INITIAL_FORM_STATE, form("valid", "2027-01-15"));
    expect(state.status).toBe("invalid");
    expect(state.titleError).toBe("Title is required (1 to 200 characters)");
    expect(state.values).toEqual({ title: "valid", due_date: "2027-01-15" });
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it.each([
    ["503", async () => json(503, { detail: "Task storage unavailable" })],
    ["an unlisted status", async () => json(502, {})],
    [
      "a refused connection",
      async () => {
        throw new TypeError("fetch failed");
      },
    ],
  ])("AC-001.6 keeps the values, shows the save message and does not revalidate on %s", async (_n, answer) => {
    fetchMock.mockImplementation(answer);
    const state = await createTaskAction(INITIAL_FORM_STATE, form("keep", "2027-01-15"));
    expect(state.status).toBe("unavailable");
    expect(state.formError).toBe("The task could not be saved. Please try again.");
    expect(state.values).toEqual({ title: "keep", due_date: "2027-01-15" });
    expect(revalidatePath).not.toHaveBeenCalled();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
