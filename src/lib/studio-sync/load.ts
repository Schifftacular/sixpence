import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { ServerDraft, StudioKey } from "./resolve";

/**
 * The wedding's studio drafts, for a page to hand its studio. `ready` is false when the table isn't there
 * (migration not applied yet): the studios then keep working from this device only.
 */
export async function loadStudioDrafts(weddingId: string, studios: StudioKey[]): Promise<{ drafts: Partial<Record<StudioKey, ServerDraft>>; ready: boolean }> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("studio_draft").select("studio,data,updated_at").eq("wedding_id", weddingId).in("studio", studios);
  if (error) return { drafts: {}, ready: false };
  const drafts: Partial<Record<StudioKey, ServerDraft>> = {};
  for (const r of (data ?? []) as { studio: StudioKey; data: unknown; updated_at: string }[]) drafts[r.studio] = { data: r.data, updatedAt: r.updated_at };
  return { drafts, ready: true };
}
