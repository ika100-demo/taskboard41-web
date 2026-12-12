import type { CreateResult } from "./types";
import { TITLE_MESSAGE } from "./validation";

export const SAVE_MESSAGE = "The task could not be saved. Please try again.";
export const ADDED_MESSAGE = "Task added.";

export interface CreateFormState {
  seq: number;
  status: "idle" | "created" | "invalid" | "unavailable";
  values: { title: string; due_date: string };
  titleError?: string;
  formError?: string;
}

export const INITIAL_FORM_STATE: CreateFormState = {
  seq: 0,
  status: "idle",
  values: { title: "", due_date: "" },
};

export function formStateFor(
  result: CreateResult,
  values: { title: string; due_date: string },
  prev: CreateFormState,
): CreateFormState {
  const seq = prev.seq + 1;
  switch (result.kind) {
    case "created":
      return { seq, status: "created", values: { title: "", due_date: "" } };
    case "invalid":
      return { seq, status: "invalid", values, titleError: TITLE_MESSAGE };
    case "unavailable":
      return { seq, status: "unavailable", values, formError: SAVE_MESSAGE };
  }
}
