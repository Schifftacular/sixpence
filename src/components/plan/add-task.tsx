"use client";
import { useRef, useState, useTransition } from "react";
import { addTask } from "@/actions/task";

export function AddTask({ weddingId, autoFocus }: { weddingId: string; autoFocus: boolean }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const form = useRef<HTMLFormElement>(null);
  return (
    <form
      ref={form}
      className="stitched mb-6 flex flex-col gap-3 p-4 sm:flex-row sm:items-end"
      action={(fd) =>
        start(async () => {
          const res = await addTask({
            weddingId,
            title: String(fd.get("title") ?? ""),
            dueDate: (fd.get("due") as string) || null,
          });
          if (res.ok) {
            setError(null);
            form.current?.reset();
          } else setError(res.error);
        })
      }
    >
      <div className="flex-1">
        <label className="label" htmlFor="new-task-title">New task</label>
        <input id="new-task-title" name="title" required maxLength={200} autoFocus={autoFocus} placeholder="Taste cakes" className="input" />
      </div>
      <div>
        <label className="label" htmlFor="new-task-due">Due (optional)</label>
        <input id="new-task-due" name="due" type="date" className="input" />
      </div>
      <button type="submit" disabled={pending} className="btn btn-primary">
        {pending ? "Adding…" : "Add"}
      </button>
      {error ? <p className="text-sm text-danger sm:basis-full">{error}</p> : null}
    </form>
  );
}
