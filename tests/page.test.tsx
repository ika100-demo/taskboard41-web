import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { ListResult } from "@/lib/tasks/types";

const listTasks = vi.fn<() => Promise<ListResult>>();

vi.mock("@/lib/tasks/api", () => ({ listTasks: () => listTasks() }));
vi.mock("@/app/actions", () => ({ createTaskAction: vi.fn() }));

import HomePage from "@/app/page";

async function renderPage(result: ListResult) {
  listTasks.mockResolvedValue(result);
  render(await HomePage());
}

beforeEach(() => {
  listTasks.mockReset();
});

describe("HomePage", () => {
  it("owns the main landmark the skip link targets", async () => {
    await renderPage({ ok: true, tasks: [] });
    expect(screen.getByRole("main")).toHaveAttribute("id", "main-content");
  });

  it("keeps a single level-1 heading and ordered sections", async () => {
    await renderPage({ ok: true, tasks: [] });
    expect(screen.getAllByRole("heading", { level: 1 }).map((h) => h.textContent)).toEqual(["Tasks"]);
    expect(screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent)).toEqual(["New task", "All tasks"]);
  });

  it("lists tasks with the form present", async () => {
    await renderPage({ ok: true, tasks: [{ id: "a", title: "write docs", due_date: null }] });
    expect(screen.getByRole("list")).toHaveTextContent("write docs");
    expect(screen.getByRole("button", { name: "Add task" })).toBeInTheDocument();
  });

  it("shows the empty state with the form present", async () => {
    await renderPage({ ok: true, tasks: [] });
    expect(screen.getByText("No tasks yet")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add task" })).toBeInTheDocument();
  });

  it("shows the load error with the form present", async () => {
    await renderPage({ ok: false });
    expect(screen.getByText("Tasks could not be loaded. Please try again.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add task" })).toBeInTheDocument();
  });
});
