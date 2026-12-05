"use client";
import { GuestSlider } from "@/components/budget/guest-slider";
import { Sheet } from "@/components/ui/sheet";
import type { CostCategory, PerGuestQuote } from "@/lib/guest-cost";

export type WhatIfData = { total: number; committed: number; currentGuests: number; categories: CostCategory[]; quotes: PerGuestQuote[] };

/** The guest-count what-if, opened right where the decision happens (Budget, Guests). Not its own page. */
export function WhatIfSheet({ weddingId, readOnly, data, startGuests, label = "What if we invite more or fewer guests?", buttonClass = "btn btn-quiet" }: {
  weddingId: string; readOnly: boolean; data: WhatIfData; startGuests?: number; label?: React.ReactNode; buttonClass?: string;
}) {
  return (
    <Sheet title="What if the guest list changed?" label={label} buttonClass={buttonClass}>
      {(close) => (
        <>
          <p className="mb-4 text-sm text-text-muted">Slide to see what moves. Nothing changes until you tap Apply.</p>
          <GuestSlider weddingId={weddingId} readOnly={readOnly} currentGuests={data.currentGuests} startGuests={startGuests ?? data.currentGuests}
            total={data.total} committed={data.committed} categories={data.categories} quotes={data.quotes} onDone={close} />
        </>
      )}
    </Sheet>
  );
}
