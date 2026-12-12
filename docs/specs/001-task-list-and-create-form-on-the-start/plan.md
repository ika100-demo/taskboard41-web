---
spec_id: 001-task-list-and-create-form-on-the-start
shape: web-nextjs
spec_hash: ef737f1c81c8
summary: Start page lists tasks from taskboard41-api and creates them through a server action, with validation and outage messages
tasks:
  - id: t1
    title: Task types and shared title validation
    files: [lib/tasks/types.ts, lib/tasks/validation.ts, tests/tasks/validation.test.ts]
    covers: [AC-001.3]
    parallel_safe: true
    depends_on: []
    done: true
  - id: t2
    title: Server-side taskboard41-api client with timeout and logging
    files: [lib/tasks/api.ts, tests/tasks/api.test.ts, docs/env-vars.md, app/api/ready/route.ts]
    covers: [AC-001.1, AC-001.2, AC-001.4, AC-001.5, AC-001.6, AC-001.7]
    parallel_safe: true
    depends_on: [t1]
    done: true
  - id: t3
    title: Task list component and page styles
    files: [app/_components/task-list.tsx, app/globals.css, tests/task-list.test.tsx]
    covers: [AC-001.1, AC-001.5]
    parallel_safe: true
    depends_on: [t1]
    done: true
  - id: t4
    title: Create form state mapping and TaskForm client component
    files: [lib/tasks/form-state.ts, app/_components/task-form.tsx, app/_components/icons.tsx, tests/tasks/form-state.test.ts, tests/task-form.test.tsx]
    covers: [AC-001.2, AC-001.3, AC-001.4, AC-001.6]
    parallel_safe: true
    depends_on: [t1]
    done: true
  - id: t5
    title: createTaskAction server action and contract adapter wiring
    files: [app/actions.ts, tests/actions.test.ts, tests/contract/adapter.ts]
    covers: [AC-001.2, AC-001.3, AC-001.4, AC-001.6]
    parallel_safe: true
    depends_on: [t2, t4]
    done: true
  - id: t6
    title: Start page, loading view and e2e/smoke updates
    files: [app/page.tsx, app/loading.tsx, tests/page.test.tsx, e2e/home.spec.ts, e2e/smoke.spec.ts]
    covers: [AC-001.1, AC-001.2, AC-001.5]
    parallel_safe: true
    depends_on: [t2, t3, t4, t5]
    done: true
---

# Plan — 001 Task list and create form on the start page

Interfaces, DOM contract and adapter wiring: [design.md](design.md). Levels: t1 → t2, t3, t4 → t5 → t6.

## t1 — Task types and shared title validation

**Files:** lib/tasks/types.ts, lib/tasks/validation.ts, tests/tasks/validation.test.ts
**Covers:** AC-001.3
**Goal:** The types every other module shares, and the one title rule used by the client form, the server action and the contract adapter.

**Implementation notes:**
- `types.ts`: `Task`, `NewTask`, `ListResult`, `CreateResult` exactly as in design.md.
- `validation.ts`: `TITLE_MESSAGE`, `TITLE_MAX`, `titleError`, `parseTaskForm`, `toNewTask`, `validateTaskInput` per design.md. Pure, no Node or React imports (it is bundled into the client).
- Length in code points (`[...title].length`); whitespace-only (`trim() === ""`) is rejected; the title is never trimmed in `toNewTask`.
- `parseTaskForm` turns a missing entry into `""`; `toNewTask` maps `due_date: ""` to `null`.
- `validateTaskInput` returns `{ title: TITLE_MESSAGE }` for a missing, non-string, empty, whitespace-only or 201-code-point title, `{}` otherwise.
- Unit tests: boundaries 0/1/200/201, whitespace-only, astral characters, missing field, `""` date.

**Done when:** unit tests pass; `devbox run typecheck` clean.

## t2 — Server-side taskboard41-api client with timeout and logging

**Files:** lib/tasks/api.ts, tests/tasks/api.test.ts, docs/env-vars.md, app/api/ready/route.ts
**Covers:** AC-001.1, AC-001.2, AC-001.4, AC-001.5, AC-001.6, AC-001.7
**Goal:** `listTasks` and `createTask` that turn every upstream outcome into the typed results of design.md and never throw.

**Implementation notes:**
- Read `process.env.TASKBOARD41_API_URL` on each call (unset → `{ ok: false }` / `unavailable`, logged); join paths without a double slash.
- `fetch` with `cache: "no-store"` and `signal: AbortSignal.timeout(opts?.timeoutMs ?? API_TIMEOUT_MS)`; catch every rejection (refused, abort/timeout) as an outage.
- `listTasks`: only `200` with a JSON array whose items have string `id`, string `title`, string-or-null `due_date` is `ok`; order kept as returned.
- `createTask`: POST JSON `{ title, due_date }` (`null`, never `""`); `201` with a valid task object → `created`; `422` → `invalid`; everything else (incl. `201` with a bad body, `503`, other statuses, non-JSON) → `unavailable`. No retries.
- Log through `@/lib/logger`: `warn` with `{ status }` or `{ error: err.name }` on outages, `info` with `{ status }` on `422`; never the request body or title.
- `docs/env-vars.md`: add a "Task API" table row for `TASKBOARD41_API_URL` (server-only, no default, set by the gitops repo to `http://taskboard41-api`).
- `app/api/ready/route.ts`: replace the doc comment with one saying readiness must not check taskboard41-api (spec 001 AC-001.7); behaviour unchanged.
- Unit tests stub `fetch` (`vi.stubGlobal`) and env (`vi.stubEnv`): 200 list, `[]`, malformed body, 503, 500, refused, `TimeoutError`, 201, 422, request body shape, no request-body logging.

**Done when:** unit tests pass; `tests/health.test.ts` still passes; AC-001.7 acceptance tests pass.

## t3 — Task list component and page styles

**Files:** app/_components/task-list.tsx, app/globals.css, tests/task-list.test.tsx
**Covers:** AC-001.1, AC-001.5
**Goal:** The "All tasks" section rendering a `ListResult` per the DOM contract, plus all styles this page needs.

**Implementation notes:**
- `TaskList({ result })`: a Server-Component-compatible pure component (no hooks, no `"use client"`), wrapped in `<section className="section" aria-labelledby="all-tasks-title">` with the h2 "All tasks".
- `ok` with tasks → `<ol className="task-list" aria-labelledby="all-tasks-title">`, each `<li className="task-item">` with `<span className="task-title">` and `<time className="task-due" dateTime={d}>{d}</time>` or `<span className="task-due">No due date</span>`.
- `ok` with `[]` → `<p>No tasks yet</p>`; `{ ok: false }` → `<p role="alert" className="list-error">Tasks could not be loaded. Please try again.</p>`.
- `globals.css` (existing tokens only, light and dark): `.task-list`, `.task-item` (title and date on one row, date at the end, `overflow-wrap: anywhere`), `.task-due`, `.task-form`, `.field`, `.field-label`, `.field-input`, `.field-input[aria-invalid="true"]` (thicker border, not colour only), `.field-error`, `.form-message`, `.list-error`, `.visually-hidden`. t4 uses these class names.
- Unit tests: order kept, date vs "No due date", empty, error.

**Done when:** unit tests pass.

## t4 — Create form state mapping and TaskForm client component

**Files:** lib/tasks/form-state.ts, app/_components/task-form.tsx, app/_components/icons.tsx, tests/tasks/form-state.test.ts, tests/task-form.test.tsx
**Covers:** AC-001.2, AC-001.3, AC-001.4, AC-001.6
**Goal:** The form of ux.md, driven by an injected action, plus the pure result-to-state mapping.

**Implementation notes:**
- `form-state.ts`: `SAVE_MESSAGE`, `ADDED_MESSAGE`, `CreateFormState`, `INITIAL_FORM_STATE`, `formStateFor` per design.md (`created` clears values; `invalid` sets `titleError`; `unavailable` sets `formError`; `seq = prev.seq + 1`). No server imports.
- `task-form.tsx` (`"use client"`): `useActionState(props.action, INITIAL_FORM_STATE)`; `<form noValidate key={state.seq} action={formAction} onSubmit=…>` with ids and attributes from the design.md DOM contract; inputs use `defaultValue` from `state.values`.
- `onSubmit`: run `titleError` on the current title; when it fails, `preventDefault()`, show `TITLE_MESSAGE` in `#title-error`, clear `#form-message`, focus Title; otherwise clear local errors and let the action run.
- Pending (`isPending`): button text "Adding…", `disabled`.
- After an outcome (effect on `state.seq`): `created` → focus Title, status region "Task added."; `invalid` → focus Title; `unavailable` → focus stays on the button. Only one error message visible at a time.
- `aria-invalid`/`aria-describedby="title-error"` only while the title error shows.
- `icons.tsx`: add `WarningIcon` (`aria-hidden="true"` SVG, no text) shown before each error text.
- Unit tests render `TaskForm` with fake actions: client rejection (no action call), 201 clears and announces, 422 and outage keep values, pending state, focus rules.

**Done when:** unit tests pass; the form-level acceptance tests for AC-001.3, AC-001.4, AC-001.6 that render `TaskForm` with a fake action pass.

## t5 — createTaskAction server action and contract adapter wiring

**Files:** app/actions.ts, tests/actions.test.ts, tests/contract/adapter.ts
**Covers:** AC-001.2, AC-001.3, AC-001.4, AC-001.6
**Goal:** The server action that connects the form to the API client, and the contract check wired to the real validation and form.

**Implementation notes:**
- `app/actions.ts` (`"use server"`): `createTaskAction(prev, formData)` per design.md pseudocode: parse, reject invalid titles without calling `createTask`, call `createTask(toNewTask(values))`, `revalidatePath("/")` only on `created`, return `formStateFor(...)`.
- Unit tests mock `@/lib/tasks/api` and `next/cache`: invalid title makes no API call; created revalidates; invalid/unavailable do not; values echoed.
- `tests/contract/adapter.ts`: `base`, `validate`, `showResponse` exactly as design.md "Contract adapter"; restore `fetch`/env and unmount after each call.

**Done when:** `tests/contract.test.ts` passes (all 9 cases); unit tests pass.

## t6 — Start page, loading view and e2e/smoke updates

**Files:** app/page.tsx, app/loading.tsx, tests/page.test.tsx, e2e/home.spec.ts, e2e/smoke.spec.ts
**Covers:** AC-001.1, AC-001.2, AC-001.5
**Goal:** Replace the template start page with the task page, rendered on every request.

**Implementation notes:**
- `app/page.tsx`: `export const dynamic = "force-dynamic"`; `async` component: `const result = await listTasks()`; `<main id="main-content">`, h1 "Tasks", `<TaskForm action={createTaskAction} />` in a `.section` with h2 "New task", then `<TaskList result={result} />`. Remove the hero, feature grid and "Get started" content (and the now unused `FeatureCard` import; leave the component file).
- `app/loading.tsx`: `<main id="main-content"><p>Loading tasks…</p></main>`.
- `tests/page.test.tsx`: rewrite for the new page (mock `@/lib/tasks/api` and `@/app/actions`): landmark, single h1 "Tasks", h2 order ["New task", "All tasks"], list/empty/error each with the form present.
- `e2e/home.spec.ts`: replace the h1 name and the "Check health" link test (gone with the template) with the "Tasks" heading; keep 404 and mobile-overflow tests; `/api/health` check via `request` only.
- `e2e/smoke.spec.ts`: keep the read-only root check (h1 "Tasks" visible, and one of the list, "No tasks yet" or the load error); add a `@smoke @writes` test creating `smoke-<uuid>` and seeing it at the end of the list.

**Done when:** all acceptance tests for AC-001.1, AC-001.2, AC-001.5 pass; `devbox run ci` is green (coverage ≥ 80%).
