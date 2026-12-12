import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { TaskForm } from "@/app/_components/task-form";
import { formStateFor, type CreateFormState } from "@/lib/tasks/form-state";
import type { CreateResult } from "@/lib/tasks/types";

const TASK = { id: "1", title: "t", due_date: null };

function actionReturning(result: CreateResult, gate?: Promise<void>) {
  return vi.fn(async (prev: CreateFormState, fd: FormData) => {
    await gate;
    return formStateFor(
      result,
      { title: String(fd.get("title")), due_date: String(fd.get("due_date")) },
      prev,
    );
  });
}

const type = (value: string) => fireEvent.change(screen.getByLabelText("Title"), { target: { value } });
const submit = () => fireEvent.click(screen.getByRole("button", { name: /Add task|Adding/ }));

describe("TaskForm behaviour", () => {
  it("rejects client-side, focuses the title and leaves the form message empty", () => {
    const action = actionReturning({ kind: "created", task: TASK });
    render(<TaskForm action={action} />);
    type("  ");
    submit();
    expect(screen.getByLabelText("Title")).toHaveFocus();
    expect(document.getElementById("title-error")?.textContent).toBe("Title is required (1 to 200 characters)");
    expect(document.getElementById("form-message")?.textContent).toBe("");
    expect(action).not.toHaveBeenCalled();
  });

  it("disables the button and shows Adding… while pending", async () => {
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    render(<TaskForm action={actionReturning({ kind: "created", task: TASK }, gate)} />);
    type("t");
    submit();
    const button = await screen.findByRole("button", { name: "Adding…" });
    expect(button).toBeDisabled();
    release();
    await waitFor(() => expect(screen.getByRole("button", { name: "Add task" })).toBeEnabled());
  });

  it("focuses the title after created and the button after an outage", async () => {
    const { unmount } = render(<TaskForm action={actionReturning({ kind: "created", task: TASK })} />);
    type("t");
    submit();
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Task added."));
    await waitFor(() => expect(screen.getByLabelText("Title")).toHaveFocus());
    unmount();

    render(<TaskForm action={actionReturning({ kind: "unavailable" })} />);
    type("t");
    submit();
    await screen.findByRole("alert");
    await waitFor(() => expect(screen.getByRole("button", { name: "Add task" })).toHaveFocus());
    expect(document.getElementById("form-message")?.textContent).toBe("The task could not be saved. Please try again.");
    expect(screen.getByLabelText("Title")).not.toHaveAttribute("aria-invalid");
  });
});
