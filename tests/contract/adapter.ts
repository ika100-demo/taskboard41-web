// Project-owned: wires the contract check (tests/contract.test.ts) to the create form (spec 110).
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { createElement } from "react";
import { vi } from "vitest";

import { createTaskAction } from "@/app/actions";
import { TaskForm } from "@/app/_components/task-form";
import type { ContractAdapter } from "@/lib/contract/engine";
import { validateTaskInput } from "@/lib/tasks/validation";

// revalidatePath needs a Next.js request context, which a unit test does not have.
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

function textOf(selector: string): string {
  return document.querySelector(selector)?.textContent?.trim() ?? "";
}

export const adapter: ContractAdapter = {
  base: () => ({ title: "x", due_date: null }),
  validate: (_endpoint, body) => validateTaskInput(body),
  showResponse: async (_endpoint, response) => {
    vi.stubEnv("TASKBOARD41_API_URL", "http://api.test");
    const fetchMock = vi.fn(
      async () =>
        new Response(JSON.stringify(response.body), {
          status: response.status,
          headers: { "Content-Type": "application/json" },
        }),
    );
    vi.stubGlobal("fetch", fetchMock);
    try {
      const view = render(createElement(TaskForm, { action: createTaskAction }));
      fireEvent.change(screen.getByLabelText("Title"), { target: { value: "a valid title" } });
      fireEvent.click(screen.getByRole("button", { name: "Add task" }));
      await waitFor(() => {
        if (fetchMock.mock.calls.length === 0) throw new Error("the form did not submit");
        if (!textOf("#title-error") && !textOf("#form-message")) throw new Error("no outcome shown yet");
      });
      const title = textOf("#title-error");
      const form = textOf("#form-message");
      view.unmount();
      return { fields: title ? { title } : ({} as Record<string, string>), form: form || undefined };
    } finally {
      vi.unstubAllEnvs();
      vi.unstubAllGlobals();
    }
  },
};
