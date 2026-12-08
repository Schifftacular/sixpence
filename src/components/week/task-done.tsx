"use client";
import { useTransition } from "react";
import { setTaskStatus } from "@/actions/task";

// The same square box a task has on To-do, so one task never has two different "done" controls.
export function TaskDone({ taskId, label = "Mark done" }: { taskId: string; label?: string }) {
  const [pending, start] = useTransition();
  return (
    <input type="checkbox" className="check shrink-0" aria-label={label} title={label} checked={pending} disabled={pending}
      onChange={() => start(async () => { await setTaskStatus({ taskId, status: "done" }); })} />
  );
}
