import { describe, expect, it } from "vitest";

import { ADDED_MESSAGE, formStateFor, INITIAL_FORM_STATE, SAVE_MESSAGE } from "@/lib/tasks/form-state";

const entered = { title: "buy milk", due_date: "2027-01-15" };
const task = { id: "id-1", title: "buy milk", due_date: "2027-01-15" };

describe("formStateFor", () => {
  it("AC-001.2 clears the values after created and increments seq", () => {
    const next = formStateFor({ kind: "created", task }, entered, INITIAL_FORM_STATE);
    expect(next.status).toBe("created");
    expect(next.values).toEqual({ title: "", due_date: "" });
    expect(next.seq).toBe(INITIAL_FORM_STATE.seq + 1);
    expect(next.titleError).toBeUndefined();
    expect(next.formError).toBeUndefined();
    expect(ADDED_MESSAGE).toBe("Task added.");
  });

  it("AC-001.4 shows the title message and keeps the values on invalid", () => {
    const next = formStateFor({ kind: "invalid" }, entered, INITIAL_FORM_STATE);
    expect(next.status).toBe("invalid");
    expect(next.titleError).toBe("Title is required (1 to 200 characters)");
    expect(next.formError).toBeUndefined();
    expect(next.values).toEqual(entered);
    expect(next.seq).toBe(INITIAL_FORM_STATE.seq + 1);
  });

  it("AC-001.6 shows the save message and keeps the values on unavailable", () => {
    const next = formStateFor({ kind: "unavailable" }, entered, INITIAL_FORM_STATE);
    expect(next.status).toBe("unavailable");
    expect(next.formError).toBe("The task could not be saved. Please try again.");
    expect(SAVE_MESSAGE).toBe("The task could not be saved. Please try again.");
    expect(next.titleError).toBeUndefined();
    expect(next.values).toEqual(entered);
  });

  it("AC-001.4 starts idle with empty values", () => {
    expect(INITIAL_FORM_STATE.seq).toBe(0);
    expect(INITIAL_FORM_STATE.status).toBe("idle");
    expect(INITIAL_FORM_STATE.values).toEqual({ title: "", due_date: "" });
  });

  it("AC-001.6 increments seq on every outcome", () => {
    const a = formStateFor({ kind: "unavailable" }, entered, INITIAL_FORM_STATE);
    const b = formStateFor({ kind: "unavailable" }, entered, a);
    expect(b.seq).toBe(a.seq + 1);
  });
});
