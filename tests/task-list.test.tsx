import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { TaskList } from "@/app/_components/task-list";

describe("TaskList", () => {
  it("AC-001.1 lists the tasks in the given order with title and due date or No due date", () => {
    render(
      <TaskList
        result={{
          ok: true,
          tasks: [
            { id: "3", title: "zebra", due_date: "2027-01-15" },
            { id: "1", title: "apple", due_date: null },
            { id: "2", title: "mango", due_date: "2026-12-31" },
          ],
        }}
      />,
    );
    const list = screen.getByRole("list");
    const items = within(list).getAllByRole("listitem");
    expect(items).toHaveLength(3);
    expect(items[0]).toHaveTextContent("zebra");
    expect(items[0]).toHaveTextContent("2027-01-15");
    expect(items[1]).toHaveTextContent("apple");
    expect(items[1]).toHaveTextContent("No due date");
    expect(items[2]).toHaveTextContent("mango");
    expect(items[2]).toHaveTextContent("2026-12-31");
    expect(items[0]).not.toHaveTextContent("No due date");
    expect(screen.queryByText("No tasks yet")).not.toBeInTheDocument();
  });

  it("AC-001.1 shows the due date as a time element with the same value", () => {
    render(<TaskList result={{ ok: true, tasks: [{ id: "1", title: "t", due_date: "2027-01-15" }] }} />);
    const time = screen.getByText("2027-01-15");
    expect(time.tagName).toBe("TIME");
    expect(time).toHaveAttribute("datetime", "2027-01-15");
  });

  it("AC-001.1 shows No tasks yet and no list for []", () => {
    render(<TaskList result={{ ok: true, tasks: [] }} />);
    expect(screen.getByText("No tasks yet")).toBeInTheDocument();
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
  });

  it("AC-001.5 shows the load error as an alert when the list failed", () => {
    render(<TaskList result={{ ok: false }} />);
    expect(screen.getByRole("alert")).toHaveTextContent("Tasks could not be loaded. Please try again.");
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
    expect(screen.queryByText("No tasks yet")).not.toBeInTheDocument();
  });
});
