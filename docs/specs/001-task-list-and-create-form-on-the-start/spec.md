---
spec_id: 001-task-list-and-create-form-on-the-start
title: Task list and create form on the start page
status: done
priority: P1
shape: web-nextjs
parent: ika100-demo/taskboard41-gitops:001-persistent-tasks-in-postgres-viewed-and
---

# 001 — Task list and create form on the start page

## Problem

The Task API of taskboard41 keeps tasks in memory: every restart or redeploy of the API loses all tasks, and two running API instances each hold different tasks. The web UI has no task features yet, so people can only reach tasks through raw HTTP calls. Storing tasks in a Postgres database of the system and offering a page to see and create them turns taskboard41 into something people can actually use.

## System context

Slice of the system plan `001-persistent-tasks-in-postgres-viewed-and` in `ika100-demo/taskboard41-gitops` for `taskboard41-web` (web-nextjs). The system criteria and the contract below are binding: every criterion of this spec implements one of them and names it: `(system AC-<NNN>.<n>)`.

### System criteria

- **AC-001.4** Given tasks exist, when a person opens the start page `/` of the web UI, then the page lists every task in creation order, oldest first, each showing its title and its due date as `YYYY-MM-DD` or the text "No due date"; with no task, the page shows "No tasks yet".
- **AC-001.5** Given the start page of the web UI, when a person enters a title and optionally picks a due date and submits the form, then the new task appears at the end of the list without a manual reload, the form is cleared, and `GET /tasks` of the API contains the task with that title and due date.
- **AC-001.6** Given the create form of the web UI, when a person submits an empty or whitespace-only title or a title over 200 characters, then the form shows the message "Title is required (1 to 200 characters)" next to the title field, keeps the entered values, and no task is created.
- **AC-001.8** Given the API or its database is unavailable, when a person opens the start page or submits the create form, then the web UI shows "Tasks could not be loaded. Please try again." (list) or "The task could not be saved. Please try again." (create, keeping the entered values) instead of an error page.

### Contract

Provider: `taskboard41-api`, reached in the cluster at `http://taskboard41-api` (env `TASKBOARD41_API_URL` of `taskboard41-web`). Consumer: `taskboard41-web` (server side only). JSON bodies, `Content-Type: application/json`. The paths, fields and validation are those of taskboard41-api spec 001, unchanged; new is only the `503` outage answer and the readiness behaviour.

**Task object**

| field | type | notes |
|---|---|---|
| `id` | string | server-generated UUID, never chosen by the client |
| `title` | string | stored as sent (not trimmed), 1 to 200 characters, at least one non-whitespace character |
| `due_date` | string or null | calendar date `YYYY-MM-DD`; past dates allowed; `null` when none |

**`GET /tasks`**

- `200`: JSON array of task objects in creation order, oldest first, no limit; `[]` when there is none.
- `503`: `{"detail": "Task storage unavailable"}` when the database is unreachable, answered within 5 seconds.

**`POST /tasks`**

- Request: `{"title": string, "due_date": "YYYY-MM-DD" | null}`; `due_date` may be omitted (same as `null`); unknown fields are ignored.
- `201`: the created task object.
- `422`: validation error (see Errors); nothing is stored.
- `503`: `{"detail": "Task storage unavailable"}` when the database is unreachable, answered within 5 seconds; nothing is stored.

**Probes of the API**

- `GET /health`: `200` while the process runs, independent of the database.
- `GET /ready`: `200` when the database answers, `503` while it does not; it turns `200` again by itself once the database is back.

**Probes of the web UI**

- `GET /api/health` and `GET /api/ready`: `200` independent of the API, so the page stays reachable during an API outage.

No events.

### Rules

```yaml
rules:
  - id: title-required
    endpoint: POST /tasks
    field: title
    kind: required
    value: true
    code: missing
    provider: taskboard41-api
    consumers: [taskboard41-web]
  - id: title-min
    endpoint: POST /tasks
    field: title
    kind: min_length
    value: 1
    code: value_error
    provider: taskboard41-api
    consumers: [taskboard41-web]
  - id: title-max
    endpoint: POST /tasks
    field: title
    kind: max_length
    value: 200
    code: string_too_long
    provider: taskboard41-api
    consumers: [taskboard41-web]
```

Rules no tool checks:

- A `title` of only whitespace is rejected like an empty one (`422`, type `value_error`); the web form rejects it before sending.
- A non-string `title` is rejected with `422` (type `string_type`); the web form always sends a string.
- `due_date` must be a calendar date in the form `YYYY-MM-DD` (`"2027-02-30"`, `"15.01.2027"` and date-times are `422`, type `value_error`); the web form sends the value of the browser's date input (`YYYY-MM-DD`) or `null` when no date is picked, never an empty string.

### Errors

`service-python` provider:

```yaml
errors:
  status: 422
  body: {list: detail, field: loc, rule: type, message: msg}
  unlisted: {message: "The task could not be saved. Please try again."}
  shown: {taskboard41-web: fixed}
```

The `422` body is FastAPI's default: `{"detail": [{"loc": ["body", "title"], "type": "<code>", "msg": "<text>"}]}`. The web UI keeps its own text: any `422` on `POST /tasks` shows "Title is required (1 to 200 characters)" next to the title field and keeps the entered values.

Storage outage: `503` with `{"detail": "Task storage unavailable"}` on both endpoints.

A response the contract does not list (any other status, a body that is not the documented JSON, a refused connection or a timeout) is treated like the `503`: on the list the web UI shows "Tasks could not be loaded. Please try again.", on the create form "The task could not be saved. Please try again." while keeping the entered values; it never renders an error page and never retries on its own. The web UI logs the status (or the connection error) through `@/lib/logger`, never the request body.

### Timeouts

- API to Postgres: connecting and each query give up after at most 4 seconds, so `GET /tasks` and `POST /tasks` answer `503` within 5 seconds while the database is unreachable or hangs. The API keeps no broken connection: after an outage the next request reconnects, without a restart. `/ready` checks the database with the same limit.
- Web server to API, `GET /tasks` (page load) and `POST /tasks` (form submit): 6 seconds each (above the API's 5-second outage answer, so the web UI sees the `503` rather than its own timeout). On timeout, refused connection or `503` the web UI shows the messages above. A `POST /tasks` that timed out may still have stored the task; the next page load shows it, and the web UI does not resend on its own.

### Contract rules

Copy: `contract/001-persistent-tasks-in-postgres-viewed-and.json`, from plan `001-persistent-tasks-in-postgres-viewed-and` at `ika100-demo/taskboard41-gitops@a25b206`. The repo's contract check reads it.

| Rule | Endpoint | Field | Kind | Value | Status | Code | Role |
|---|---|---|---|---|---|---|---|
| title-max | POST /tasks | title | max_length | 200 | 422 | string_too_long | consumer |
| title-min | POST /tasks | title | min_length | 1 | 422 | value_error | consumer |
| title-required | POST /tasks | title | required | True | 422 | missing | consumer |

Errors: status 422; body `detail[]` of objects with `loc`, `type`, `msg`; the message shown: the repo's own message at the field; responses the contract does not list: show "The task could not be saved. Please try again.".

### Provided by the system

The gitops part of this plan wires these for this repo; rely on them, do not ask for them again:

- env `TASKBOARD41_API_URL=http://taskboard41-api`

### Notes for this repo

The browser never calls the API: the page loads the list server-side and the form submits through a server
action or a route handler of this app, which calls TASKBOARD41_API_URL (server-only variable, never NEXT_PUBLIC_*).
Render the page dynamically (no build-time caching of the list). Wire tests/contract/adapter.ts to the form.

## Stories

<!-- As a <persona>, I want <goal>, so that <benefit>. -->

## Acceptance criteria

- **AC-001.1** Given GET /tasks of the API answers 200 with tasks, when a person opens the start page /, then the page lists every task in the order the API returned it (creation order, oldest first), each with its title and its due_date as YYYY-MM-DD or the text "No due date"; when the API returns [], the page shows "No tasks yet" (system AC-001.4)
- **AC-001.2** Given the start page, when a person enters a title of 1 to 200 characters that is not only whitespace, optionally picks a due date in the browser's date input, and submits, then the web server sends POST /tasks to TASKBOARD41_API_URL with {"title": <as entered>, "due_date": <YYYY-MM-DD or null>}, and on 201 the returned task appears at the end of the list without a manual reload and the form is cleared (system AC-001.5)
- **AC-001.3** Given the create form, when a person submits an empty or whitespace-only title or a title over 200 characters, then the form shows "Title is required (1 to 200 characters)" next to the title field, keeps the entered title and due date, and sends no request to the API (system AC-001.6)
- **AC-001.4** Given the create form with a title the form accepts, when the API answers POST /tasks with 422, then the form shows "Title is required (1 to 200 characters)" next to the title field, keeps the entered values and the list is unchanged (system AC-001.6)
- **AC-001.5** Given GET /tasks answers 503, any status the contract does not list, refuses the connection or gives no answer within 6 seconds, when a person opens the start page, then the page shows "Tasks could not be loaded. Please try again." instead of an error page, together with the create form (system AC-001.8)
- **AC-001.6** Given POST /tasks answers 503, any status the contract does not list, refuses the connection or gives no answer within 6 seconds, when a person submits the create form, then the form shows "The task could not be saved. Please try again.", keeps the entered title and due date, and the list is unchanged (system AC-001.8)
- **AC-001.7** Given the API is unreachable, when the platform probes /api/health and /api/ready, then both answer 200, so the start page stays reachable and shows the messages above (system AC-001.8)

## Non-goals

## Assumptions

<!-- Spec 149: decisions taken by default, approved with the spec. One bullet each: - **A1** <the decision> (other option: <…>; affects AC-…). A revised one is struck through (~~…~~), never deleted. -->

## Open questions

<!-- Only what may not be decided by default (spec 149): security or access, money, destroying or migrating data, or a request too ambiguous to build. Approval is refused while any is open. Strike answered ones (~~…~~) and fold the answer into the criteria. -->

<!-- Priority levels (spec 196) for the product-manager's PRIORITY line: P0 an outage, data loss, a security problem, or something that blocks all other work; P1 a normal bug or feature; the fallback when nothing signals urgency; P2 cosmetic, a convenience, or something with an easy workaround. A reason is "P<n>: <phrase>", one of: P0: outage, data loss, security problem, blocks all other work; P1: normal bug or feature; P2: cosmetic, convenience, easy workaround. -->

## Changelog

- 2026-12-12 created from the system plan, with its criteria (spec 147)
- 2026-12-12 approved
- 2026-12-12 building
- 2026-12-12 done
