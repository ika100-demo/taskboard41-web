# Design — 001 Task list and create form on the start page

## Decisions

- **Server-side consumer only.** The page (a dynamic Server Component) loads `GET /tasks`; the form posts to a Server Action, which calls `POST /tasks`. The browser never sees `TASKBOARD41_API_URL` (spec "Notes for this repo"). `TASKBOARD41_API_URL` is read from `process.env` on every call, not at module load, so tests and e2e can point it at a stub.
- **The list refreshes through `revalidatePath("/")`, not client-side state.** After a `201` the action revalidates `/`; Next.js returns the re-rendered page in the same response, so the new task appears at the end without a manual reload (AC-001.2) and a list that had failed to load shows what the API now returns (ux.md States). On `422`/outage the action does not revalidate, so the list is unchanged (AC-001.4, AC-001.6). The form keeps working without JavaScript (ux.md). The one extra `GET /tasks` per create is accepted.
- **Validation lives in one shared, pure module** (`lib/tasks/validation.ts`) used by the client form (before sending, AC-001.3), the Server Action (the no-JS path; it never calls the API with an invalid title) and the contract adapter. Length is counted in code points (`[...title].length`), matching the Python provider's `len()`.
- **Mapping an API result to what the form shows is a pure function** (`formStateFor`), so the contract adapter and unit tests drive the real mapping without a Server Action runtime.
- **Any response the contract does not list is `unavailable`** (other status, non-JSON or wrongly shaped body, refused connection, 6 s timeout): one code path for AC-001.5 and AC-001.6. No retries. Logged through `@/lib/logger` with status or error name, never the request body.
- **Probes stay dependency-free** (AC-001.7): `/api/ready` gets no API check; a comment in the route says why.
- No new dependency (no `server-only` package: the env var is not `NEXT_PUBLIC_*`, so it never reaches the bundle).
- No ADR: every choice here is local to this feature or dictated by the system contract.

## Modules

| Module | Responsibility | New / changed |
|---|---|---|
| `lib/tasks/types.ts` | `Task`, `NewTask`, `ListResult`, `CreateResult` | new |
| `lib/tasks/validation.ts` | title rule, form-data parsing, contract-adapter validation | new |
| `lib/tasks/api.ts` | server-side client of taskboard41-api (`listTasks`, `createTask`), timeout, response checking, logging | new |
| `lib/tasks/form-state.ts` | `CreateFormState`, `INITIAL_FORM_STATE`, `formStateFor`, messages | new |
| `app/actions.ts` | `"use server"` `createTaskAction` | new |
| `app/_components/task-form.tsx` | `"use client"` create form (validation, pending, focus, announcements) | new |
| `app/_components/task-list.tsx` | list area: list / "No tasks yet" / load error | new |
| `app/page.tsx` | start page, `dynamic = "force-dynamic"` | changed (template content replaced) |
| `app/loading.tsx` | "Loading tasks…" route-level loading view | new |
| `app/globals.css` | task list, field error and form message styles (existing tokens) | changed |
| `app/api/ready/route.ts` | comment only: must not check the API | changed |
| `tests/contract/adapter.ts` | wires the contract check to validation + form | changed |

## Contract

### Upstream (binding, from spec.md)

`GET {TASKBOARD41_API_URL}/tasks` and `POST {TASKBOARD41_API_URL}/tasks` exactly as in spec.md "Contract". Both requests: `cache: "no-store"`, `signal: AbortSignal.timeout(6000)`; POST sends `Content-Type: application/json`, body `{"title": <as entered, untrimmed>, "due_date": "YYYY-MM-DD" | null}` (never `""`).

### Module interfaces

```ts
// lib/tasks/types.ts
export interface Task { id: string; title: string; due_date: string | null }
export interface NewTask { title: string; due_date: string | null }
export type ListResult = { ok: true; tasks: Task[] } | { ok: false };
export type CreateResult =
  | { kind: "created"; task: Task }
  | { kind: "invalid" }        // API 422
  | { kind: "unavailable" };   // 503, unlisted status/body, refused, timeout

// lib/tasks/validation.ts
export const TITLE_MESSAGE = "Title is required (1 to 200 characters)";
export const TITLE_MAX = 200;
export function titleError(title: unknown): string | undefined;
//   TITLE_MESSAGE when not a string, [...title].length is 0 or > 200, or title.trim() === ""; else undefined
export function parseTaskForm(formData: FormData): { title: string; due_date: string };       // raw values, for echoing back
export function toNewTask(values: { title: string; due_date: string }): NewTask;             // due_date "" -> null
export function validateTaskInput(body: Record<string, unknown>): Record<string, string>;    // {} or { title: TITLE_MESSAGE }

// lib/tasks/api.ts  (server only; reads process.env.TASKBOARD41_API_URL per call)
export const API_TIMEOUT_MS = 6000;
export async function listTasks(opts?: { timeoutMs?: number }): Promise<ListResult>;
//   200 + array of objects with string id, string title, string|null due_date -> { ok: true, tasks } (order kept)
//   anything else (incl. missing env var) -> { ok: false }, logger.warn("tasks list failed", { status } | { error })
export async function createTask(input: NewTask, opts?: { timeoutMs?: number }): Promise<CreateResult>;
//   201 + task object -> created; 422 -> invalid (logger.info, status only); anything else -> unavailable (logger.warn)

// lib/tasks/form-state.ts
export const SAVE_MESSAGE = "The task could not be saved. Please try again.";
export const ADDED_MESSAGE = "Task added.";
export interface CreateFormState {
  seq: number;                                   // increments on every outcome; keys the form so it remounts
  status: "idle" | "created" | "invalid" | "unavailable";
  values: { title: string; due_date: string };   // "" after created, the entered values otherwise
  titleError?: string;                           // TITLE_MESSAGE on "invalid"
  formError?: string;                            // SAVE_MESSAGE on "unavailable"
}
export const INITIAL_FORM_STATE: CreateFormState; // seq 0, idle, empty values
export function formStateFor(
  result: CreateResult,                          // a form-side rejection is passed as { kind: "invalid" }
  values: { title: string; due_date: string },
  prev: CreateFormState,
): CreateFormState;

// app/actions.ts
"use server";
export async function createTaskAction(prev: CreateFormState, formData: FormData): Promise<CreateFormState>;
//   values = parseTaskForm(fd); if titleError(values.title) -> formStateFor({kind:"invalid"}, values, prev) (no API call)
//   result = await createTask(toNewTask(values)); if created -> revalidatePath("/"); return formStateFor(result, values, prev)

// app/_components/task-form.tsx
"use client";
export function TaskForm(props: {
  action: (prev: CreateFormState, formData: FormData) => Promise<CreateFormState>;
}): JSX.Element;
//   useActionState(props.action, INITIAL_FORM_STATE); onSubmit runs titleError first and, when it fails,
//   preventDefault()s and shows TITLE_MESSAGE locally (no action call, no request).

// app/_components/task-list.tsx
export function TaskList(props: { result: ListResult }): JSX.Element;

// app/page.tsx
export const dynamic = "force-dynamic";
export default async function HomePage(): Promise<JSX.Element>;   // await listTasks(); <TaskForm action={createTaskAction}/> <TaskList result/>
```

React 19 resets a `<form action>` after every action; the form therefore takes its inputs' `defaultValue` from `state.values` and is keyed by `state.seq`, so entered values survive `invalid`/`unavailable` and are cleared after `created`.

### DOM contract (what acceptance tests select on)

| Element | Selector / text | Criteria |
|---|---|---|
| main landmark | `<main id="main-content">` | — |
| page heading | h1 "Tasks" | — |
| form section | h2 "New task" (`id="new-task-title"`), `<form noValidate aria-labelledby="new-task-title">` | AC-001.2 |
| title input | label "Title", `<input id="title" name="title" type="text" autocomplete="off">`, no `required`, no `maxlength` | AC-001.2, AC-001.3 |
| title error | `<p id="title-error">` directly below the input, text `Title is required (1 to 200 characters)` when shown, empty otherwise; input gets `aria-invalid="true"` + `aria-describedby="title-error"` only while shown | AC-001.3, AC-001.4 |
| due date | label "Due date (optional)", `<input id="due_date" name="due_date" type="date">` | AC-001.2 |
| submit | button "Add task" (`type="submit"`), "Adding…" and `disabled` while pending | AC-001.2 |
| form message | `<p id="form-message" role="alert">` below the button, text `The task could not be saved. Please try again.` when shown, empty otherwise | AC-001.6 |
| status | visually hidden `role="status"`, text `Task added.` after a 201 | AC-001.2 |
| list section | h2 "All tasks" (`id="all-tasks-title"`) | AC-001.1 |
| list | `<ol aria-labelledby="all-tasks-title">`, one `<li>` per task in API order: title text, then `<time dateTime="YYYY-MM-DD">YYYY-MM-DD</time>` or the text `No due date` | AC-001.1, AC-001.2 |
| empty | `<p>No tasks yet</p>` in the list section (no `<ol>`) | AC-001.1 |
| load error | `<p role="alert">Tasks could not be loaded. Please try again.</p>` in the list section; the form still renders; HTTP status of `/` stays 200 | AC-001.5 |
| loading | `app/loading.tsx` renders "Loading tasks…" inside `<main id="main-content">` | — |
| probes | `GET /api/health` → `200 {"status":"ok"}`, `GET /api/ready` → `200 {"status":"ready"}`, never calling the API | AC-001.7 |

Warning icons before the two error texts are `aria-hidden="true"` SVGs, so the elements' text content is exactly the message.

### Contract adapter (`tests/contract/adapter.ts`)

- `base("POST /tasks")` → `{ title: "x", due_date: null }`.
- `validate(_, body)` → `validateTaskInput(body)`.
- `showResponse(_, { status, body })`: `vi.stubEnv("TASKBOARD41_API_URL", "http://api.test")`, stub `fetch` to answer `status`/`body`; render `<TaskForm action={async (prev, fd) => { const v = parseTaskForm(fd); return formStateFor(await createTask(toNewTask(v)), v, prev); }} />`, type a valid title, submit, wait for the outcome; return `{ fields: textOf("#title-error") ? { title: … } : {}, form: textOf("#form-message") || undefined }`; unstub and clean up afterwards.

## Data

None in this repo (no storage; tasks live in taskboard41-api).

## Configuration

`TASKBOARD41_API_URL` (server-only, no default; provided by the system's gitops repo as `http://taskboard41-api`). Unset → the list shows the load error and saves fail with the save message; probes stay 200. Documented in `docs/env-vars.md`.
