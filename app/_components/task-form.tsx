"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";

import { ADDED_MESSAGE, INITIAL_FORM_STATE, type CreateFormState } from "@/lib/tasks/form-state";
import { titleError } from "@/lib/tasks/validation";

import { WarningIcon } from "./icons";

export type TaskFormProps = {
  action: (prev: CreateFormState, formData: FormData) => Promise<CreateFormState>;
};

/** A client-side rejection, valid only for the outcome (seq) it was made in; it hides the server messages. */
type LocalError = { seq: number; titleError?: string };

export function TaskForm({ action }: TaskFormProps) {
  const [state, formAction, isPending] = useActionState(action, INITIAL_FORM_STATE);
  const [local, setLocal] = useState<LocalError | null>(null);
  const titleRef = useRef<HTMLInputElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  const override = local !== null && local.seq === state.seq;
  const titleMessage = override ? local.titleError : state.titleError;
  const formMessage = override ? undefined : state.formError;

  useEffect(() => {
    if (state.seq === 0) return;
    if (state.status === "unavailable") buttonRef.current?.focus();
    else titleRef.current?.focus();
  }, [state.seq, state.status]);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    const title = new FormData(event.currentTarget).get("title");
    const message = titleError(title);
    if (message !== undefined) {
      event.preventDefault();
      setLocal({ seq: state.seq, titleError: message });
      titleRef.current?.focus();
    } else {
      setLocal({ seq: state.seq });
    }
  }

  return (
    <section className="section" aria-labelledby="new-task-title">
      <div className="section-head">
        <h2 id="new-task-title" className="section-title">
          New task
        </h2>
      </div>
      <form className="task-form" noValidate key={state.seq} action={formAction} onSubmit={onSubmit}>
        <div className="field">
          <label className="field-label" htmlFor="title">
            Title
          </label>
          <input
            ref={titleRef}
            className="field-input"
            id="title"
            name="title"
            type="text"
            autoComplete="off"
            defaultValue={state.values.title}
            aria-invalid={titleMessage ? "true" : undefined}
            aria-describedby={titleMessage ? "title-error" : undefined}
          />
          <p id="title-error" className="field-error">
            {titleMessage ? <WarningIcon /> : null}
            {titleMessage}
          </p>
        </div>
        <div className="field">
          <label className="field-label" htmlFor="due_date">
            Due date (optional)
          </label>
          <input
            className="field-input"
            id="due_date"
            name="due_date"
            type="date"
            defaultValue={state.values.due_date}
          />
        </div>
        <button ref={buttonRef} type="submit" className="btn btn-primary" disabled={isPending}>
          {isPending ? "Adding…" : "Add task"}
        </button>
        <p id="form-message" className="form-message" role="alert">
          {formMessage ? <WarningIcon /> : null}
          {formMessage}
        </p>
      </form>
      <div className="visually-hidden" role="status">
        {state.status === "created" ? ADDED_MESSAGE : ""}
      </div>
    </section>
  );
}
