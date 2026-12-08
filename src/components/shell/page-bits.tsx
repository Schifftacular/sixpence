import Link from "next/link";
import { brand } from "@/lib/brand";

/** `action` sits beside the title; the lede always runs the full width underneath, so it never wraps in a sliver on a phone. */
export function PageTitle({ children, sub, action }: { children: React.ReactNode; sub?: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="mb-6">
      {action ? (
        <div className="flex items-start justify-between gap-3">
          <h1 className="h-page min-w-0">{children}</h1>
          <div className="flex shrink-0 items-center gap-2">{action}</div>
        </div>
      ) : <h1 className="h-page">{children}</h1>}
      {sub ? <p className="mt-2 max-w-[60ch] text-text-soft">{sub}</p> : null}
    </div>
  );
}

export function Loading() {
  return <p className="text-sm text-text-muted" aria-busy="true">Loading…</p>;
}

export function EstimateChip() {
  return (
    <span className="chip chip-brass ml-2 align-middle">
      estimate
    </span>
  );
}

/** Honest placeholder for a pillar that arrives in a later milestone. No fake data. */
export function ComingSoon({ title, what, milestone, back }: { title: string; what: string; milestone: string; back: string }) {
  return (
    <>
      <PageTitle>{title}</PageTitle>
      <div className="card p-6">
        <p className="text-text">{what}</p>
        <p className="mt-2 text-sm text-text-muted">This part of {brand.name} is being built next ({milestone}).</p>
        <Link href={back} className="mt-4 inline-block text-sm font-medium text-primary underline-offset-4 hover:underline">
          Back to this week
        </Link>
      </div>
    </>
  );
}
