import { Check } from "lucide-react";
import Link from "next/link";
import { Back as BackLink, CategoryIcon } from "@/components/ui/symbols";
import { CATEGORIES } from "@/lib/plan/templates";
import { EmptyState } from "@/components/ui/status";

export function NoLocation({ weddingId }: { weddingId: string }) {
  return (
    <EmptyState title="Where's the wedding?" action={<Link href={`/w/${weddingId}/settings`} className="btn btn-primary btn-sm">Add your city</Link>}>
      Add a city or area and we&apos;ll show venues and vendors near it.
    </EmptyState>
  );
}

export function Back({ href, label = "Explore" }: { href: string; label?: string }) {
  return <BackLink href={href} label={label} />;
}

export function SourceNote() {
  return (
    <p className="mt-6 text-xs text-text-muted">
      Listings come from public business data (Overture Maps). Order is by distance only: nobody pays to be listed or ranked here. Saving a place never contacts anyone.
    </p>
  );
}

/** One directory: Venues first (usually the first big decision), then every vendor category. */
export function DirectoryNav({ weddingId, current, booked, view }: { weddingId: string; current: string; booked: Set<string>; view?: "map" | "list" }) {
  const base = `/w/${weddingId}/explore`;
  const cats = CATEGORIES.filter((c) => !["other", "favors"].includes(c.key));
  const hrefOf = (k: string) => (k === "venue" ? `${base}/venues` : `${base}/vendors?cat=${k}`) + (view === "map" ? `${k === "venue" ? "?" : "&"}view=map` : "");
  return (
    <nav aria-label="Category" className="-mx-4 mb-4 flex gap-2 overflow-x-auto px-4 pb-1 @split:mx-0 @split:flex-wrap @split:overflow-visible @split:px-0">
      {cats.map((c) => (
        <Link key={c.key} href={hrefOf(c.key)} className="chip chip-toggle shrink-0" aria-current={c.key === current ? "page" : undefined}>
          <CategoryIcon k={c.key} size={15} />
          {c.key === "venue" ? "Venues" : c.name}
          {booked.has(c.key) ? <><Check size={14} strokeWidth={2.5} aria-hidden className="text-success" /><span className="sr-only">(booked)</span></> : null}
        </Link>
      ))}
    </nav>
  );
}
