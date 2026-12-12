import { logger } from "@/lib/logger";
import type { CreateResult, ListResult, NewTask, Task } from "@/lib/tasks/types";

export const API_TIMEOUT_MS = 6000;

interface Options {
  timeoutMs?: number;
}

function endpoint(): string | undefined {
  const base = process.env.TASKBOARD41_API_URL;
  if (!base) return undefined;
  return `${base.replace(/\/+$/, "")}/tasks`;
}

function isTask(value: unknown): value is Task {
  if (typeof value !== "object" || value === null) return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.id === "string" &&
    typeof v.title === "string" &&
    (typeof v.due_date === "string" || v.due_date === null)
  );
}

function errorName(err: unknown): string {
  const name = (err as { name?: unknown } | null)?.name;
  return typeof name === "string" ? name : "unknown";
}

async function call(op: string, init: RequestInit, opts?: Options): Promise<Response | undefined> {
  const url = endpoint();
  if (!url) {
    logger.warn("taskboard41-api not configured", { op });
    return undefined;
  }
  try {
    return await fetch(url, {
      ...init,
      cache: "no-store",
      signal: AbortSignal.timeout(opts?.timeoutMs ?? API_TIMEOUT_MS),
    });
  } catch (err) {
    logger.warn("taskboard41-api unreachable", { op, error: errorName(err) });
    return undefined;
  }
}

async function readJson(res: Response): Promise<unknown> {
  try {
    return await res.json();
  } catch {
    return undefined;
  }
}

export async function listTasks(opts?: Options): Promise<ListResult> {
  const res = await call("list", { method: "GET" }, opts);
  if (!res) return { ok: false };
  if (res.status === 200) {
    const body = await readJson(res);
    if (Array.isArray(body) && body.every(isTask)) {
      return { ok: true, tasks: body };
    }
    logger.warn("taskboard41-api returned an unexpected list body", { op: "list", status: res.status });
    return { ok: false };
  }
  logger.warn("taskboard41-api list failed", { op: "list", status: res.status });
  return { ok: false };
}

export async function createTask(input: NewTask, opts?: Options): Promise<CreateResult> {
  const res = await call(
    "create",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: input.title, due_date: input.due_date }),
    },
    opts,
  );
  if (!res) return { kind: "unavailable" };
  if (res.status === 201) {
    const body = await readJson(res);
    if (isTask(body)) return { kind: "created", task: body };
    logger.warn("taskboard41-api returned an unexpected create body", { op: "create", status: res.status });
    return { kind: "unavailable" };
  }
  if (res.status === 422) {
    logger.info("taskboard41-api rejected the task", { op: "create", status: res.status });
    return { kind: "invalid" };
  }
  logger.warn("taskboard41-api create failed", { op: "create", status: res.status });
  return { kind: "unavailable" };
}
