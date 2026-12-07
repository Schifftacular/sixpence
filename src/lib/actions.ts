import "server-only";
import { after } from "next/server";
import { track } from "@/lib/analytics/server";
import { createClient } from "@/lib/supabase/server";

// Shared pieces for src/actions/*. Every write: zod parse → permission check → write → activity row.
export type ActionResult<T = null> = { ok: true; data: T } | { ok: false; error: string };

export const ok = <T,>(data: T): ActionResult<T> => ({ ok: true, data });
export const fail = (error: string): ActionResult<never> => ({ ok: false, error });

/** Signed-in Supabase client plus the caller's user id, or null when signed out. */
export async function actor() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = (data?.claims?.sub as string | undefined) ?? null;
  return { supabase, userId };
}

/** RLS is the boundary; this check gives a clear error before the write instead of a silent no-op. */
export async function canEdit(supabase: Awaited<ReturnType<typeof createClient>>, weddingId: string) {
  const { data } = await supabase.rpc("can_edit", { w: weddingId });
  return data === true;
}

/** Signed in and allowed to edit this wedding, or an error message. */
type Editor = { supabase: Awaited<ReturnType<typeof createClient>>; userId: string };
export async function editor(weddingId: string): Promise<Editor | { error: string }> {
  const { supabase, userId } = await actor();
  if (!userId) return { error: "Please sign in." };
  if (!(await canEdit(supabase, weddingId))) return { error: "You can view this wedding but not change it." };
  return { supabase, userId };
}

export async function logActivity(
  supabase: Awaited<ReturnType<typeof createClient>>,
  weddingId: string,
  action: string,
  entityType: string,
  entityId: string | null,
  diff?: Record<string, unknown>,
) {
  await supabase.rpc("log_activity", { w: weddingId, p_action: action, p_entity_type: entityType, p_entity_id: entityId, p_diff: diff ?? null });
  // Usage analytics: every logged change is also a PostHog event named after the activity
  // (e.g. "vendor.added"). Only the action, entity type and wedding id go out, never `diff`,
  // which can hold names and amounts.
  const { data } = await supabase.auth.getClaims();
  const userId = (data?.claims?.sub as string | undefined) ?? null;
  after(() => track(userId, action, { area: areaFor(action), entity_type: entityType, wedding_id: weddingId }));
}

/** Which part of the app an activity belongs to, for grouping in PostHog. */
export function areaFor(action: string): string {
  const head = action.split(".")[0];
  const map: Record<string, string> = {
    task: "plan", timeline: "the_day", event: "the_day",
    budget: "budget", payment: "budget", contribution: "budget", guests: "guests", household: "guests", invite: "together",
    vendor: "vendors", quote: "vendors", document: "wedding_book", table_design: "table_studio", studio_draft: "studios",
    attire: "attire_studio", board: "explore", wedding: "settings",
    website: "website", seating: "guests", address: "guests",
  };
  return map[head] ?? head;
}
