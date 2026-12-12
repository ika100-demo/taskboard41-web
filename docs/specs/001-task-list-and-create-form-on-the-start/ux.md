---
spec_id: 001-task-list-and-create-form-on-the-start
spec_hash: ef737f1c81c8
---

# UX — 001 Task list and create form on the start page

## Flows

The spec has no written stories. The flows below follow the criteria, from a person's point of view.

### Flow A: see the tasks

1. The person opens `/`. The site header and footer from `app/layout.tsx` stay as they are (AC-001.1).
2. The server loads `GET /tasks` while the page renders. The page is rendered on every request, not at build time. While the server waits (up to 6 seconds), the person sees the loading state (AC-001.1, AC-001.5).
3. Outcome, tasks exist: an ordered list in the order the API returned them, oldest first. Each item shows its title and either its due date as `YYYY-MM-DD` or "No due date" (AC-001.1).
4. Outcome, no tasks: the list area shows "No tasks yet" (AC-001.1).
5. Outcome, the API is unavailable (503, a status the contract does not list, a refused connection, or a 6-second timeout): the list area shows "Tasks could not be loaded. Please try again.". The page heading and the create form still render, and no error page is shown (AC-001.5).
6. During an API outage, `/api/health` and `/api/ready` still answer 200, so the page in step 5 can be reached at all. A person never sees this step (AC-001.7).

### Flow B: create a task

1. On `/` the person types a title in "Title" and can pick a date in "Due date (optional)" (AC-001.2).
2. The person activates "Add task" or presses Enter in either field (AC-001.2).
3. The form checks the title before anything is sent. If it is empty, only whitespace, or longer than 200 characters, continue at Flow C (AC-001.3).
4. The form sends the title exactly as entered (not trimmed) and either the picked date or `null`, never an empty string. While it waits, the button reads "Adding…" and is disabled, so it cannot be submitted twice (AC-001.2).
5. Outcome on 201: the returned task appears as the last item of the list without a page reload. If the list showed "No tasks yet", the list replaces that text. Both fields are cleared, focus goes back to "Title", and the status region announces "Task added." (AC-001.2).
6. Outcome on 422: continue at Flow C, step 2 (AC-001.4).
7. Outcome on 503, a status the contract does not list, a refused connection, or a 6-second timeout: the form shows "The task could not be saved. Please try again." The entered title and date stay, the list does not change, and nothing is resent automatically. The person can submit again (AC-001.6).

### Flow C: title rejected

1. Rejected before sending (AC-001.3): no request goes to the API.
2. The message "Title is required (1 to 200 characters)" appears directly below the "Title" field. The field is marked invalid and receives focus. The entered title and due date stay as typed, and the list does not change (AC-001.3, AC-001.4).
3. The person corrects the title and submits again (Flow B, step 2). The message disappears on the next submit that the form accepts (AC-001.3, AC-001.4).

## Screens

### Start page (`/`): the only screen

Purpose: see all tasks and add new ones. It replaces the template content of `app/page.tsx` (hero, "What's included" grid, "Get started" steps). Criteria: AC-001.1, AC-001.2, AC-001.3, AC-001.4, AC-001.5, AC-001.6, AC-001.7.

```
+--------------------------------------------------------------+
| [T] taskboard41-web                 Health  Ready  Metrics   |  SiteHeader (unchanged)
+--------------------------------------------------------------+
|  Tasks                                                 (h1)  |
|                                                              |
|  New task                                              (h2)  |
|  Title                                                       |
|  [__________________________________________]                |
|  ! Title is required (1 to 200 characters)  (only on error)  |
|  Due date (optional)                                         |
|  [ yyyy-mm-dd  v ]                                           |
|  [ Add task ]                                                |
|  ! The task could not be saved. Please try again. (on error) |
|                                                              |
|  All tasks                                             (h2)  |
|  1. Buy milk                                   2027-01-15    |
|  2. Call the plumber about the leaking ...     No due date   |
|  3. <newly added task appears here>                          |
+--------------------------------------------------------------+
| SiteFooter (unchanged)                                       |
+--------------------------------------------------------------+
```

Elements, in reading and DOM order:

1. `<main id="main-content">`, the target of the existing skip link.
2. Heading h1 "Tasks".
3. Section "New task" (h2), a `<form>`:
   - Label "Title", then a text input (`name="title"`, `autocomplete="off"`). The input has **no** `required` and **no** `maxlength` attribute, and the form uses `noValidate`. A person must be able to enter more than 200 characters, and the form's own message has to appear, not the browser's tooltip (AC-001.3).
   - The title error slot sits directly below the input and is empty unless there is an error.
   - Label "Due date (optional)", then the browser's native `<input type="date" name="due_date">`. It sends `YYYY-MM-DD`, and an empty value becomes `null` (AC-001.2).
   - Button "Add task" (`type="submit"`, class `btn btn-primary`). While the request is pending its text is "Adding…" and it is disabled.
   - The form message slot sits below the button. It holds the save error (AC-001.6) and is empty otherwise.
   - A visually hidden status region (`role="status"`) announces "Task added." after a 201.
4. Section "All tasks" (h2), containing one of the following:
   - an `<ol>` of tasks. Each `<li>` holds the title as plain text, wrapped and never cut off, and on the same row, aligned to the end, a `<time dateTime="YYYY-MM-DD">YYYY-MM-DD</time>` or the text "No due date" (AC-001.1)
   - the empty text "No tasks yet" (AC-001.1)
   - the load error "Tasks could not be loaded. Please try again." (AC-001.5)

Reuses: `RootLayout`, `SiteHeader` and `SiteFooter` unchanged, including the header's Health, Ready and Metrics links. The skip link. From `app/globals.css`: the `.section`, `.section-head` and `.section-title` classes for the two sections, and `.btn` with `.btn-primary` for the submit button. Task items use a plain list styled with the existing design tokens. `FeatureCard` is not reused, because a task is a list row, not a tile. Titles are displayed as stored, and long words wrap (`overflow-wrap: anywhere`).

Create flow: the browser never calls the API. The form submits to this app (a server action or route handler), which calls `TASKBOARD41_API_URL`. Without JavaScript the form still submits and the page shows the same outcomes after the response.

## States

### Start page: list area ("All tasks")

| State | What the person sees |
|---|---|
| Loading | The page shows "Loading tasks…" (a route-level `loading` view inside `<main>`) until the server has an answer, at most about 6 seconds. |
| Empty | "No tasks yet" (AC-001.1) |
| Success | The ordered list of tasks, each with its title and "YYYY-MM-DD" or "No due date" (AC-001.1) |
| Error | "Tasks could not be loaded. Please try again." The form above stays usable, and the page has no "Oops" or error-page content (AC-001.5) |

After a successful create on a page whose list failed to load, the page shows the list as the server now returns it. If the list still cannot be loaded, the load error stays.

### Start page: create form ("New task")

| State | What the person sees |
|---|---|
| Empty (initial) | An empty "Title" field, an empty "Due date (optional)" field, the "Add task" button, and no messages |
| Loading (pending) | The button reads "Adding…" and is disabled. The entered values stay visible. |
| Success (201) | The fields are cleared, no messages show, the new task is the last list item, and "Task added." is announced to screen readers (AC-001.2) |
| Error: title rejected by the form or by an API 422 | "Title is required (1 to 200 characters)" below "Title". The title and date stay as entered, and the list does not change (AC-001.3, AC-001.4) |
| Error: save failed (503, a status the contract does not list, refused, timeout) | "The task could not be saved. Please try again." below the button. The title and date stay as entered, and the list does not change (AC-001.6) |

Each submit clears the previous messages before the new outcome is shown. Only one of the two error messages is visible at a time.

## Accessibility

- **Headings**: one h1 "Tasks", then h2 "New task" and h2 "All tasks". The order of the heading levels is not broken.
- **Keyboard order**: skip link, brand link, Health, Ready, Metrics, Title, Due date, Add task, then the footer. Task items are not focusable, because they have no actions. Enter in Title or Due date submits the form.
- **Labels**: each input has a visible `<label for>`: "Title" and "Due date (optional)". The button's accessible name is "Add task", and "Adding…" while it is pending. The list has `aria-labelledby` pointing at the "All tasks" heading.
- **Title error**: the message has an id. The Title input gets `aria-invalid="true"` and `aria-describedby` set to that id while the error shows. Both are removed after the next submit that the form accepts.
- **Focus after each action**:
  - Success: focus moves to the Title input.
  - Title rejected (form check or 422): focus moves to the Title input, which reads its error through `aria-describedby`.
  - Save failed: focus stays on the "Add task" button. The message slot is `role="alert"`, so it is announced.
  - Page load: no programmatic focus.
- **Announcements**: the save error uses `role="alert"`. The title error is announced through focus and `aria-describedby`. "Task added." goes through the polite `role="status"` region. The list load error is a `role="alert"` paragraph inside the list area.
- **Messages do not rely on colour**: every error is a full text sentence, preceded by a warning icon that has `aria-hidden="true"`. The invalid Title field also gets a thicker border, not only a red one. "No due date" is written out, not signalled by an empty or greyed cell.
- **Dates**: due dates are in `<time dateTime>`, and the native date input keeps the browser's own keyboard and screen-reader support.
- **Motion and themes**: no animation is needed. The existing light and dark tokens and focus styles from `globals.css` apply.
