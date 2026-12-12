"use server";

import { createTask } from "@/lib/tasks/api";
import { formStateFor, type CreateFormState } from "@/lib/tasks/form-state";
import { parseTaskForm, titleError, toNewTask } from "@/lib/tasks/validation";

export async function createTaskAction(prev: CreateFormState, formData: FormData): Promise<CreateFormState> {
  const values = parseTaskForm(formData);
  if (titleError(values.title)) return formStateFor({ kind: "invalid" }, values, prev);
  const result = await createTask(toNewTask(values));
  if (result.kind === "created") {
    const { revalidatePath } = await import("next/cache");
    revalidatePath("/");
  }
  return formStateFor(result, values, prev);
}
