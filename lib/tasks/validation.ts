import type { NewTask } from "./types";

export const TITLE_MESSAGE = "Title is required (1 to 200 characters)";
export const TITLE_MAX = 200;

export function titleError(title: unknown): string | undefined {
  if (typeof title !== "string") return TITLE_MESSAGE;
  const length = [...title].length;
  if (length === 0 || length > TITLE_MAX || title.trim() === "") return TITLE_MESSAGE;
  return undefined;
}

function entry(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
}

export function parseTaskForm(formData: FormData): { title: string; due_date: string } {
  return { title: entry(formData, "title"), due_date: entry(formData, "due_date") };
}

export function toNewTask(values: { title: string; due_date: string }): NewTask {
  return { title: values.title, due_date: values.due_date === "" ? null : values.due_date };
}

export function validateTaskInput(body: Record<string, unknown>): Record<string, string> {
  const message = titleError(body.title);
  return message === undefined ? {} : { title: message };
}
