import { describe, expect, it } from "vitest";

import { parseTaskForm, titleError, TITLE_MESSAGE, toNewTask, validateTaskInput } from "@/lib/tasks/validation";

describe("titleError", () => {
  it("AC-001.3 rejects an empty title", () => {
    expect(titleError("")).toBe("Title is required (1 to 200 characters)");
    expect(TITLE_MESSAGE).toBe("Title is required (1 to 200 characters)");
  });

  it("AC-001.3 rejects a whitespace-only title", () => {
    expect(titleError("   \t\n ")).toBe(TITLE_MESSAGE);
  });

  it("AC-001.3 rejects 201 characters", () => {
    expect(titleError("x".repeat(201))).toBe(TITLE_MESSAGE);
  });

  it("AC-001.3 rejects a value that is not a string", () => {
    expect(titleError(undefined)).toBe(TITLE_MESSAGE);
    expect(titleError(42)).toBe(TITLE_MESSAGE);
  });

  it("AC-001.2 accepts 1 and 200 characters and keeps surrounding whitespace valid", () => {
    expect(titleError("x")).toBeUndefined();
    expect(titleError("x".repeat(200))).toBeUndefined();
    expect(titleError("  milk  ")).toBeUndefined();
  });

  it("AC-001.2 counts characters outside the BMP once", () => {
    expect(titleError("😀".repeat(200))).toBeUndefined();
    expect(titleError("😀".repeat(201))).toBe(TITLE_MESSAGE);
  });
});

describe("form data helpers", () => {
  it("AC-001.2 parseTaskForm returns the raw entered values and toNewTask maps an empty date to null", () => {
    const fd = new FormData();
    fd.set("title", "  keep me ");
    fd.set("due_date", "");
    const values = parseTaskForm(fd);
    expect(values).toEqual({ title: "  keep me ", due_date: "" });
    expect(toNewTask(values)).toEqual({ title: "  keep me ", due_date: null });
  });

  it("AC-001.2 toNewTask keeps a picked date as YYYY-MM-DD", () => {
    expect(toNewTask({ title: "t", due_date: "2027-01-15" })).toEqual({ title: "t", due_date: "2027-01-15" });
  });

  it("AC-001.3 validateTaskInput returns {} or the title message", () => {
    expect(validateTaskInput({ title: "x", due_date: null })).toEqual({});
    expect(validateTaskInput({ title: "x".repeat(200), due_date: null })).toEqual({});
    expect(validateTaskInput({ title: "", due_date: null })).toEqual({ title: TITLE_MESSAGE });
    expect(validateTaskInput({ title: "  ", due_date: null })).toEqual({ title: TITLE_MESSAGE });
    expect(validateTaskInput({ title: "x".repeat(201), due_date: null })).toEqual({ title: TITLE_MESSAGE });
    expect(validateTaskInput({ due_date: null })).toEqual({ title: TITLE_MESSAGE });
  });
});
