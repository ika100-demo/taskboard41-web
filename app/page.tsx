import { listTasks } from "@/lib/tasks/api";

import { createTaskAction } from "./actions";
import { TaskForm } from "./_components/task-form";
import { TaskList } from "./_components/task-list";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const result = await listTasks();
  return (
    <main id="main-content">
      <h1 className="section-title">Tasks</h1>
      <TaskForm action={createTaskAction} />
      <TaskList result={result} />
    </main>
  );
}
