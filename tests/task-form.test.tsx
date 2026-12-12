import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { TaskForm } from "@/app/_components/task-form";
import { formStateFor, type CreateFormState } from "@/lib/tasks/form-state";
import { createTask } from "@/lib/tasks/api";
import { parseTaskForm, titleError, toNewTask } from "@/lib/tasks/validation";

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

/** The server action's logic without the Server Action runtime. */
async function action(prev: CreateFormState, fd: FormData): Promise<CreateFormState> {
  const values = parseTaskForm(fd);
  if (titleError(values.title)) return formStateFor({ kind: "invalid" }, values, prev);
  return formStateFor(await createTask(toNewTask(values)), values, prev);
}

function fill(title: string, date?: string) {
  fireEvent.change(screen.getByLabelText("Title"), { target: { value: title } });
  if (date) fireEvent.change(screen.getByLabelText("Due date (optional)"), { target: { value: date } });
}

function submit() {
  fireEvent.click(screen.getByRole("button", { name: "Add task" }));
}

let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  vi.stubEnv("TASKBOARD41_API_URL", "http://api.test");
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("TaskForm", () => {
  it("AC-001.2 renders a titled form with title, due date and submit", () => {
    render(<TaskForm action={action} />);
    expect(screen.getByLabelText("Title")).toHaveAttribute("name", "title");
    expect(screen.getByLabelText("Due date (optional)")).toHaveAttribute("type", "date");
    expect(screen.getByRole("button", { name: "Add task" })).toHaveAttribute("type", "submit");
  });

  it("AC-001.2 sends the title as entered and the picked date, then clears the form", async () => {
    fetchMock.mockResolvedValue(json(201, { id: "1", title: " buy milk ", due_date: "2027-01-15" }));
    render(<TaskForm action={action} />);
    fill(" buy milk ", "2027-01-15");
    submit();
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    const init = fetchMock.mock.calls[0][1] as RequestInit;
    expect(JSON.parse(String(init.body))).toEqual({ title: " buy milk ", due_date: "2027-01-15" });
    await waitFor(() => expect(screen.getByLabelText("Title")).toHaveValue(""));
    expect(screen.getByLabelText("Due date (optional)")).toHaveValue("");
    expect(await screen.findByRole("status")).toHaveTextContent("Task added.");
  });

  it("AC-001.2 sends due_date null when no date is picked", async () => {
    fetchMock.mockResolvedValue(json(201, { id: "1", title: "t", due_date: null }));
    render(<TaskForm action={action} />);
    fill("t");
    submit();
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    const init = fetchMock.mock.calls[0][1] as RequestInit;
    expect(JSON.parse(String(init.body))).toEqual({ title: "t", due_date: null });
  });

  it.each([
    ["empty", ""],
    ["whitespace-only", "   "],
    ["201 characters", "x".repeat(201)],
  ])("AC-001.3 rejects a %s title without calling the action or the API", async (_name, title) => {
    const spy = vi.fn(action);
    render(<TaskForm action={spy} />);
    fill(title, "2027-01-15");
    submit();
    const message = await screen.findByText("Title is required (1 to 200 characters)");
    expect(message).toHaveAttribute("id", "title-error");
    expect(screen.getByLabelText("Title")).toHaveValue(title);
    expect(screen.getByLabelText("Title")).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByLabelText("Due date (optional)")).toHaveValue("2027-01-15");
    expect(spy).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("AC-001.3 accepts exactly 200 characters", async () => {
    fetchMock.mockResolvedValue(json(201, { id: "1", title: "x".repeat(200), due_date: null }));
    render(<TaskForm action={action} />);
    fill("x".repeat(200));
    submit();
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    expect(screen.queryByText("Title is required (1 to 200 characters)")).not.toBeInTheDocument();
  });

  it("AC-001.4 shows the title message and keeps the values when the API answers 422", async () => {
    fetchMock.mockResolvedValue(
      json(422, { detail: [{ loc: ["body", "title"], type: "value_error", msg: "whatever the provider says" }] }),
    );
    render(<TaskForm action={action} />);
    fill("valid title", "2027-01-15");
    submit();
    const message = await screen.findByText("Title is required (1 to 200 characters)");
    expect(message).toHaveAttribute("id", "title-error");
    expect(screen.queryByText("whatever the provider says")).not.toBeInTheDocument();
    expect(screen.getByLabelText("Title")).toHaveValue("valid title");
    expect(screen.getByLabelText("Due date (optional)")).toHaveValue("2027-01-15");
  });

  it.each([
    ["503", () => json(503, { detail: "Task storage unavailable" })],
    ["an unlisted status", () => json(500, {})],
    ["a refused connection", () => Promise.reject(new TypeError("fetch failed"))],
  ])("AC-001.6 shows the save message and keeps the values on %s", async (_name, answer) => {
    fetchMock.mockImplementation(async () => answer());
    render(<TaskForm action={action} />);
    fill("keep me", "2027-01-15");
    submit();
    const message = await screen.findByText("The task could not be saved. Please try again.");
    expect(message).toHaveAttribute("id", "form-message");
    expect(screen.getByLabelText("Title")).toHaveValue("keep me");
    expect(screen.getByLabelText("Due date (optional)")).toHaveValue("2027-01-15");
    expect(screen.queryByText("Title is required (1 to 200 characters)")).not.toBeInTheDocument();
  });
});
