"use client";
import { Plus, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

/** A bottom sheet on phones, a centered dialog on wider screens. Uses the native <dialog> for focus and Escape. */
export function Sheet({
  label,
  title,
  buttonClass = "btn btn-secondary btn-sm",
  disabled,
  ariaLabel,
  hint,
  children,
}: {
  ariaLabel?: string;
  /** Tooltip for a symbol-only button. */
  hint?: string;
  label: React.ReactNode;
  title: string;
  buttonClass?: string;
  disabled?: boolean;
  children: (close: () => void) => React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <>
      <button type="button" className={buttonClass} onClick={() => setOpen(true)} disabled={disabled} aria-label={ariaLabel} title={hint ?? (typeof label === "string" ? undefined : ariaLabel)}>
        {typeof label === "string" && label.startsWith("+ ") ? <><Plus size={16} strokeWidth={2.25} aria-hidden />{label.slice(2)}</> : label}
      </button>
      <dialog
        ref={ref}
        onClose={() => setOpen(false)}
        onClick={(e) => e.target === ref.current && setOpen(false)}
        className="m-0 mt-auto w-full max-w-none rounded-t-[10px] border-0 bg-surface p-0 text-text shadow-[0_24px_60px_rgb(0_0_0/0.35)] backdrop:bg-[rgb(26_42_125/0.55)] sm:m-auto sm:max-w-lg sm:rounded-[10px]"
      >
        {open ? (
          <div className="flex max-h-[85dvh] flex-col">
            <div className="flex items-center justify-between gap-3 border-b-2 border-dashed border-[var(--stitch)] px-5 py-3">
              <h2 className="h-section">{title}</h2>
              <button type="button" aria-label="Close" className="btn-icon btn-icon-quiet btn-icon-sm" onClick={() => setOpen(false)}>
                <X size={18} strokeWidth={1.75} />
              </button>
            </div>
            <div className="overflow-y-auto px-5 py-4">{children(() => setOpen(false))}</div>
          </div>
        ) : null}
      </dialog>
    </>
  );
}

/** Small helper for client forms that call a typed server action. */
export function useAction<T>(fn: (input: unknown) => Promise<{ ok: true; data: T } | { ok: false; error: string }>) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function run(input: unknown, onOk?: (data: T) => void): Promise<void> {
    setPending(true);
    setError(null);
    const res = await fn(input);
    setPending(false);
    if (res.ok) onOk?.(res.data);
    else setError(res.error);
  }
  return { run, pending, error, setError };
}

export function FormError({ error }: { error: string | null }) {
  return error ? <p className="mt-2 text-sm text-danger" role="alert">{error}</p> : null;
}
