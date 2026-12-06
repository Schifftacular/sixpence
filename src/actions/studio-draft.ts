"use server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { editor, fail, logActivity, ok, type ActionResult } from "@/lib/actions";
import { isStudioKey, type ServerDraft } from "@/lib/studio-sync/resolve";
import { cleanDraft } from "@/lib/studio-sync/validate";

// The working draft of a studio (Table Studio, each Attire Studio room), kept on the wedding so both partners
// see the same design. Autosaved often, so the activity feed gets one line per person per sitting, not per edit.
const QUIET_MS = 2 * 60 * 60 * 1000;
const Key = z.string().refine(isStudioKey);
const Save = z.object({ weddingId: z.uuid(), studio: Key, data: z.unknown() });

export async function saveStudioDraft(input: unknown): Promise<ActionResult<{ updatedAt: string }>> {
  const p = Save.safeParse(input);
  if (!p.success) return fail("Something went wrong.");
  const { weddingId, studio } = p.data;
  const data = cleanDraft(studio as never, p.data.data);
  if (!data) return fail("That design couldn't be read.");
  const g = await editor(weddingId);
  if ("error" in g) return fail(g.error);
  const { data: before } = await g.supabase.from("studio_draft").select("updated_by,updated_at").eq("wedding_id", weddingId).eq("studio", studio).maybeSingle<{ updated_by: string | null; updated_at: string }>();
  const { data: row, error } = await g.supabase.from("studio_draft")
    .upsert({ wedding_id: weddingId, studio, data, updated_by: g.userId }, { onConflict: "wedding_id,studio" })
    .select("updated_at").single<{ updated_at: string }>();
  if (error || !row) return fail("We couldn't save to the wedding. Your design is still safe on this device.");
  const sitting = before && before.updated_by === g.userId && Date.now() - new Date(before.updated_at).getTime() < QUIET_MS;
  if (!sitting) await logActivity(g.supabase, weddingId, "studio_draft.updated", "studio_draft", null, { studio });
  return ok({ updatedAt: row.updated_at });
}

/** The wedding's current copy, for a studio coming back into view. Null when there is none. */
export async function loadStudioDraft(input: unknown): Promise<ActionResult<ServerDraft | null>> {
  const p = z.object({ weddingId: z.uuid(), studio: Key }).safeParse(input);
  if (!p.success) return fail("Something went wrong.");
  const supabase = await createClient();
  const { data, error } = await supabase.from("studio_draft").select("data,updated_at").eq("wedding_id", p.data.weddingId).eq("studio", p.data.studio).maybeSingle<{ data: unknown; updated_at: string }>();
  if (error) return fail("Couldn't check for changes.");
  return ok(data ? { data: data.data, updatedAt: data.updated_at } : null);
}
