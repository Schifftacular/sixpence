"use client";
import { Check, Copy, Printer } from "lucide-react";
import { useState } from "react";

/** Print (or "Save as PDF" in the print dialog) just the element with this id. */
export function PrintButton({ label = "Print or save as PDF" }: { label?: string }) {
  return <button type="button" className="btn btn-secondary btn-sm" onClick={() => window.print()}><Printer size={16} /> {label}</button>;
}

/** Hides everything but #targetId when printing. */
export function PrintOnly({ targetId }: { targetId: string }) {
  return <style>{`@media print { body * { visibility: hidden !important; } #${targetId}, #${targetId} * { visibility: visible !important; } #${targetId} { position: absolute; left: 0; top: 0; width: 100%; } @page { margin: 12mm; } }`}</style>;
}

/** Copies a path on this site as a full link. */
export function CopyLink({ path, label = "Copy link" }: { path: string; label?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button type="button" className="btn btn-secondary btn-sm" onClick={async () => {
      await navigator.clipboard?.writeText(`${location.origin}${path}`).catch(() => {});
      setDone(true); setTimeout(() => setDone(false), 1800);
    }}>{done ? <Check size={16} /> : <Copy size={16} />} {done ? "Copied" : label}</button>
  );
}
