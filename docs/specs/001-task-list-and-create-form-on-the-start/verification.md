# Verification — 001 Task list and create form on the start page

**Result:** pass
**Commit:** e18ce10 · **Base:** 98e9069 · **Trace:** 7/7 criteria named by tests

| Criterion | Verdict | Tests | Implementation | Notes |
|---|---|---|---|---|
| AC-001.1 | met | `tests/tasks-page.test.tsx::AC-001.1 lists the API's tasks in the order returned, oldest first`, `::AC-001.1 shows No tasks yet when the API returns []`, `::AC-001.1 is rendered dynamically…`; `tests/task-list.test.tsx::AC-001.1 lists the tasks in the given order…`, `::shows the due date as a time element…`, `::shows No tasks yet and no list for []`; `tests/tasks-api.test.ts::AC-001.1 returns the tasks in the order the API returned them` | `lib/tasks/api.ts:57-70`, `app/_components/task-list.tsx:13-34`, `app/page.tsx:7-15` | Order kept (non-sorted fixture), `YYYY-MM-DD` in `<time dateTime>`, "No due date", "No tasks yet", `cache: "no-store"` and `force-dynamic` asserted. |
| AC-001.2 | met | `tests/task-form.test.tsx::AC-001.2 sends the title as entered and the picked date, then clears the form`, `::sends due_date null…`; `tests/tasks-action.test.ts::AC-001.2 posts to the API, revalidates / and clears the form on 201`; `tests/tasks-api.test.ts::AC-001.2 posts the title as entered…`, `::sends due_date null…`; `tests/tasks-validation.test.ts::AC-001.2 …`; `tests/tasks-form-state.test.ts::AC-001.2 …` | `lib/tasks/api.ts:72-88`, `lib/tasks/validation.ts:22-24`, `app/actions.ts:7-16`, `lib/tasks/form-state.ts:28-29`, `app/_components/task-form.tsx:53-96` | Untrimmed title, `null` date, URL `{TASKBOARD41_API_URL}/tasks`, cleared fields and "Task added." asserted. "Appears at the end of the list" is proved through the design's mechanism (`revalidatePath("/")` asserted on 201, page renders API order); the visible end-to-end outcome is covered by `e2e/smoke.spec.ts` `@smoke @writes` against a deployment. Accepted: the rest is Next.js behaviour. |
| AC-001.3 | met | `tests/task-form.test.tsx::AC-001.3 rejects a %s title without calling the action or the API` (empty, whitespace, 201 chars), `::accepts exactly 200 characters`; `tests/tasks-action.test.ts::AC-001.3 does not call the API…`; `tests/tasks-validation.test.ts::AC-001.3 …` | `lib/tasks/validation.ts:6-11`, `app/_components/task-form.tsx:34-44,66-72`, `app/actions.ts:9` | Message text in `#title-error` below the input, `aria-invalid`, title and date kept, `fetch` and action not called. |
| AC-001.4 | met | `tests/task-form.test.tsx::AC-001.4 shows the title message and keeps the values when the API answers 422`; `tests/tasks-action.test.ts::AC-001.4 keeps the values… and does not revalidate on 422`; `tests/tasks-api.test.ts::AC-001.4 maps 422 to invalid`; `tests/tasks-form-state.test.ts::AC-001.4 …` | `lib/tasks/api.ts:89-92`, `lib/tasks/form-state.ts:30-31`, `app/actions.ts:11-15` | Repo's own text shown (provider `msg` not shown), values kept, no revalidation (list unchanged). |
| AC-001.5 | met | `tests/tasks-page.test.tsx::AC-001.5 shows the load error together with the create form on %s` (503, 500, refused); `tests/tasks-api.test.ts::AC-001.5 gives up when the API does not answer within the timeout`, `::AC-001.5 waits 6 seconds for the API by default`; `tests/task-list.test.tsx::AC-001.5 …` | `lib/tasks/api.ts:4,41,57-69`, `app/_components/task-list.tsx:13-16` | Previous TEST LOOSER resolved (6a8358b): the new test calls `listTasks()` without options and asserts `API_TIMEOUT_MS === 6000` and `AbortSignal.timeout` called with `6000`; a wrong default now fails it. 503/unlisted/refused/malformed body/timeout behaviour asserted. |
| AC-001.6 | met | `tests/task-form.test.tsx::AC-001.6 shows the save message and keeps the values on %s` (503, 500, refused); `tests/tasks-action.test.ts::AC-001.6 …`; `tests/tasks-api.test.ts::AC-001.6 maps no answer within the timeout to unavailable, without resending`, `::AC-001.6 waits 6 seconds for the API by default` | `lib/tasks/api.ts:4,41,82,93-94`, `lib/tasks/form-state.ts:32-33`, `app/actions.ts:11-15`, `app/_components/task-form.tsx:89-92` | Previous TEST LOOSER resolved (6a8358b): `createTask(input)` without options asserts `AbortSignal.timeout` called with `6000`. Message in `#form-message`, values kept, no revalidation, single request asserted. |
| AC-001.7 | met | `tests/tasks-probes.test.ts::AC-001.7 /api/health answers 200 without calling the API`, `::/api/ready answers 200 without calling the API` | `app/api/ready/route.ts:5-8`, `app/api/health/route.ts` (unchanged) | 200 with body and no `fetch` call asserted with the API unreachable. The third test (`the start page still renders the messages…`) only checks `typeof HomePage` and `listTasks()`; the messages themselves are proved by AC-001.5/.6 tests. |

## Non-goals

The spec lists no non-goals. Template-owned layout (`app/layout.tsx`, `SiteHeader`, `SiteFooter`) is unchanged; `app/page.tsx` replaces the template start-page content as `ux.md` and plan t6 require. ✔

## Deviations from the plan

- `tests/actions.test.ts` (t5 `files`) was not created; its role is filled by `tests/tasks-action.test.ts`. Acceptable.
- Acceptance tests `tests/tasks-api.test.ts`, `tests/tasks-page.test.tsx`, `tests/tasks-probes.test.ts`, `tests/tasks-validation.test.ts`, `tests/tasks-form-state.test.ts`, `tests/tasks-action.test.ts` are in no task's `files` (written in the red-test phase). Acceptable.
- `tests/tasks/task-form.test.tsx` (t4 lists `tests/task-form.test.tsx`, which also exists) and `tests/components-coverage.test.tsx` (coverage) are in no task's `files`. Acceptable.
- `contract/001-persistent-tasks-in-postgres-viewed-and.json` (written by `/component:spec --from-plan`) and `docs/backlog.md` (generated index) are in no task's `files`. Acceptable.
- design.md DOM contract puts `aria-labelledby="new-task-title"` on the `<form>`; the build puts it on the enclosing `<section>` (`app/_components/task-form.tsx:47,53`). Accessible name of the region is still "New task"; acceptable, minor.
- All tasks t1–t6 have `done: true`. Every `ux.md` screen and state is present (loading view `app/loading.tsx`, empty/success/error list states, pending/success/invalid/save-failed form states, focus rules tested in `tests/tasks/task-form.test.tsx`).

## Contract

Matches `design.md` and spec Contract: `GET`/`POST {TASKBOARD41_API_URL}/tasks`, `no-store`, 6 s `AbortSignal.timeout` (now asserted), JSON body with `null` date, `201`→created, `422`→repo's fixed title message, everything else→outage message, logging status or error name only (`tests/tasks/api.test.ts::never logs the request body or title`). `tests/contract/adapter.ts` is wired to `validateTaskInput` and the real `TaskForm` + `createTaskAction`. ✔

## Tightened acceptance tests

| File | Reason | Asserts the criterion as written |
|---|---|---|
| `tests/tasks-api.test.ts` | AC-001.5, AC-001.6: the 6-second limit was never asserted (tests injected `timeoutMs: 30`). Commit 6a8358b adds `AC-001.5 waits 6 seconds for the API by default` (asserts `API_TIMEOUT_MS === 6000` and `AbortSignal.timeout(6000)` from `listTasks()`) and `AC-001.6 waits 6 seconds for the API by default` (asserts `AbortSignal.timeout(6000)` from `createTask(input)`). | yes |
| `e2e/smoke.spec.ts` | Smoke finding of cycle 1: the read-only root test's `getByRole("list")` also matched the header nav `<ul>`. Commit e18ce10 scopes it to `getByRole("list", { name: "All tasks" })`, which only the task `<ol aria-labelledby="all-tasks-title">` (`app/_components/task-list.tsx:20`) matches. Not an acceptance test (outside TRACE). | n/a (smoke); finding resolved |

## Smoke

None. The cycle-1 finding is resolved by e18ce10.

## Mutation check (report only)

Skipped: no mutation check for shape web-nextjs yet.
