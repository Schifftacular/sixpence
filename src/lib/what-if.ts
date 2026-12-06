// Loads what the guest-count what-if needs. Shared by Budget, Guests and the fallback page.
import type { WhatIfData } from "@/components/budget/what-if-sheet";
import { createClient } from "@/lib/supabase/server";
import type { WeddingContext } from "@/lib/wedding";

export async function loadWhatIf(weddingId: string, ctx: WeddingContext): Promise<WhatIfData | null> {
  if (!ctx.money) return null;
  const supabase = await createClient();
  const [{ data: cats }, { data: quotes }] = await Promise.all([
    supabase.from("budget_category").select("id,key,name,target_amount,per_guest").eq("wedding_id", weddingId).order("sort"),
    supabase.from("quote").select("per_guest_amount,pricing_basis,accepted_at,vendor:vendor_id(category_key,status)")
      .eq("wedding_id", weddingId).eq("pricing_basis", "per_guest").not("accepted_at", "is", null)
      .returns<{ per_guest_amount: number | null; vendor: { category_key: string; status: string } | null }[]>(),
  ]);
  return {
    total: ctx.money.total,
    committed: ctx.money.committed,
    currentGuests: ctx.wedding.guest_estimate ?? 100,
    categories: (cats ?? []).map((c) => ({ id: c.id, key: c.key ?? "", name: c.name, planned: Number(c.target_amount), perGuest: !!c.per_guest })),
    quotes: (quotes ?? []).filter((q) => q.vendor && q.per_guest_amount != null).map((q) => ({ categoryKey: q.vendor!.category_key, perGuestAmount: Number(q.per_guest_amount), booked: q.vendor!.status === "booked" })),
  };
}
