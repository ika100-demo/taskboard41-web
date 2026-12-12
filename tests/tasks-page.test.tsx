import { render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

import HomePage, { dynamic } from "@/app/page";

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

async function renderPage() {
  render(await HomePage());
}

beforeEach(() => {
  vi.stubEnv("TASKBOARD41_API_URL", "http://api.test");
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("start page", () => {
  it("AC-001.1 is rendered dynamically so the list is never cached at build time", () => {
    expect(dynamic).toBe("force-dynamic");
  });

  it("AC-001.1 lists the API's tasks in the order returned, oldest first", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        json(200, [
          { id: "b", title: "older", due_date: "2027-03-01" },
          { id: "a", title: "newer", due_date: null },
        ]),
      ),
    );
    await renderPage();
    expect(screen.getByRole("heading", { level: 1, name: "Tasks" })).toBeInTheDocument();
    expect(screen.getByRole("main")).toHaveAttribute("id", "main-content");
    const items = within(screen.getByRole("list")).getAllByRole("listitem");
    expect(items.map((li) => li.textContent)).toEqual([
      expect.stringContaining("older"),
      expect.stringContaining("newer"),
    ]);
    expect(items[0]).toHaveTextContent("2027-03-01");
    expect(items[1]).toHaveTextContent("No due date");
  });

  it("AC-001.1 shows No tasks yet when the API returns []", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => json(200, [])));
    await renderPage();
    expect(screen.getByText("No tasks yet")).toBeInTheDocument();
  });

  it.each([
    ["503", async () => json(503, { detail: "Task storage unavailable" })],
    ["an unlisted status", async () => json(500, {})],
    [
      "a refused connection",
      async () => {
        throw new TypeError("fetch failed");
      },
    ],
  ])("AC-001.5 shows the load error together with the create form on %s", async (_name, answer) => {
    vi.stubGlobal("fetch", vi.fn(answer));
    await renderPage();
    expect(screen.getByText("Tasks could not be loaded. Please try again.")).toBeInTheDocument();
    expect(screen.getByLabelText("Title")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add task" })).toBeInTheDocument();
  });

  it("AC-001.5 shows the load error when TASKBOARD41_API_URL is unset", async () => {
    vi.stubEnv("TASKBOARD41_API_URL", "");
    vi.stubGlobal("fetch", vi.fn(async () => json(200, [])));
    await renderPage();
    expect(screen.getByText("Tasks could not be loaded. Please try again.")).toBeInTheDocument();
  });
});
