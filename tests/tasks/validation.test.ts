import { describe, expect, it } from "vitest";

import { parseTaskForm, titleError, TITLE_MESSAGE, toNewTask } from "@/lib/tasks/validation";

describe("titleError boundaries", () => {
  it.each([
    [0, TITLE_MESSAGE],
    [1, undefined],
    [200, undefined],
    [201, TITLE_MESSAGE],
  ])("length %i", (n, expected) => {
    expect(titleError("a".repeat(n))).toBe(expected);
  });

  it("rejects whitespace-only", () => {
    expect(titleError("   \t")).toBe(TITLE_MESSAGE);
  });

  it("counts astral characters as one", () => {
    expect(titleError("😀".repeat(200))).toBeUndefined();
    expect(titleError("😀".repeat(201))).toBe(TITLE_MESSAGE);
  });
});

describe("parseTaskForm", () => {
  it("maps missing fields to empty strings", () => {
    expect(parseTaskForm(new FormData())).toEqual({ title: "", due_date: "" });
  });

  it("maps an empty date to null without trimming the title", () => {
    expect(toNewTask({ title: " a ", due_date: "" })).toEqual({ title: " a ", due_date: null });
  });
});
