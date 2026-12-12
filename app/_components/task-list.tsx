import type { ListResult } from "@/lib/tasks/types";

export type TaskListProps = { result: ListResult };

export function TaskList({ result }: TaskListProps) {
  return (
    <section className="section" aria-labelledby="all-tasks-title">
      <div className="section-head">
        <h2 id="all-tasks-title" className="section-title">
          All tasks
        </h2>
      </div>
      {!result.ok ? (
        <p role="alert" className="list-error">
          Tasks could not be loaded. Please try again.
        </p>
      ) : result.tasks.length === 0 ? (
        <p>No tasks yet</p>
      ) : (
        <ol className="task-list" aria-labelledby="all-tasks-title">
          {result.tasks.map((task) => (
            <li className="task-item" key={task.id}>
              <span className="task-title">{task.title}</span>
              {task.due_date ? (
                <time className="task-due" dateTime={task.due_date}>
                  {task.due_date}
                </time>
              ) : (
                <span className="task-due">No due date</span>
              )}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
