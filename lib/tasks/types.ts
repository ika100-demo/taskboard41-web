export interface Task {
  id: string;
  title: string;
  due_date: string | null;
}

export interface NewTask {
  title: string;
  due_date: string | null;
}

export type ListResult = { ok: true; tasks: Task[] } | { ok: false };

export type CreateResult =
  | { kind: "created"; task: Task }
  | { kind: "invalid" } // API 422
  | { kind: "unavailable" }; // 503, unlisted status/body, refused, timeout
