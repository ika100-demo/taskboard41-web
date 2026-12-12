import { describe, expect, it } from "vitest";

import { formStateFor, INITIAL_FORM_STATE, SAVE_MESSAGE } from "@/lib/tasks/form-state";
import { TITLE_MESSAGE } from "@/lib/tasks/validation";

const values = { title: "a", due_date: "2027-01-01" };

describe("formStateFor", () => {
  it("sets exactly one message per outcome", () => {
    const invalid = formStateFor({ kind: "invalid" }, values, INITIAL_FORM_STATE);
    expect(invalid.titleError).toBe(TITLE_MESSAGE);
    expect(invalid.formError).toBeUndefined();
    const down = formStateFor({ kind: "unavailable" }, values, invalid);
    expect(down.formError).toBe(SAVE_MESSAGE);
    expect(down.titleError).toBeUndefined();
    expect(down.seq).toBe(2);
  });

  it("clears values and messages on created", () => {
    const down = formStateFor({ kind: "unavailable" }, values, INITIAL_FORM_STATE);
    const ok = formStateFor({ kind: "created", task: { id: "1", title: "a", due_date: null } }, values, down);
    expect(ok).toEqual({ seq: 2, status: "created", values: { title: "", due_date: "" } });
  });
});
