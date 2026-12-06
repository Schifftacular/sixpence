"use server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { editor, fail, logActivity, ok, type ActionResult } from "@/lib/actions";
import { parseDesign } from "@/lib/studio/design";

// Table Studio: named versions of a table design. The draft itself autosaves in the browser.
const MAX_SAVED = 24;
export type SavedDesign = { id: string; name: string; design: unknown; created_at: string };

const Save = z.object({ weddingId: z.uuid(), name: z.string().trim().min(1).max(80), design: z.unknown() });

export async function saveTableDesign(input: unknown): Promise<ActionResult<SavedDesign>> {
  const p = Save.safeParse(input);
  if (!p.success) return fail("Give this version a name.");
  const design = parseDesign(p.data.design);
  if (!design) return fail("That design couldn't be read. Please try again.");
  const g = await editor(p.data.weddingId);
  if ("error" in g) return fail(g.error);
  const { count } = await g.supabase.from("table_design").select("id", { count: "exact", head: true }).eq("wedding_id", p.data.weddingId);
  if ((count ?? 0) >= MAX_SAVED) return fail(`You can keep ${MAX_SAVED} versions. Remove one to save another.`);
  const { data, error } = await g.supabase.from("table_design").insert({ wedding_id: p.data.weddingId, name: p.data.name, design }).select("id,name,design,created_at").single();
  if (error || !data) return fail("We couldn't save that version. Your design is still safe on this device.");
  await logActivity(g.supabase, p.data.weddingId, "table_design.saved", "table_design", data.id, { name: p.data.name });
  return ok(data as SavedDesign);
}

export async function removeTableDesign(input: unknown): Promise<ActionResult> {
  const p = z.object({ id: z.uuid() }).safeParse(input);
  if (!p.success) return fail("Something went wrong.");
  const supabase = await createClient();
  const { data: row } = await supabase.from("table_design").select("id,wedding_id,name").eq("id", p.data.id).maybeSingle();
  if (!row) return fail("That's already gone.");
  const g = await editor(row.wedding_id as string);
  if ("error" in g) return fail(g.error);
  const { error } = await g.supabase.from("table_design").delete().eq("id", row.id);
  if (error) return fail("We couldn't remove that. Please try again.");
  // Hearts on this version go with it.
  await g.supabase.from("board_item").delete().eq("wedding_id", row.wedding_id).eq("match_key", `design:table:${row.id}`);
  await logActivity(g.supabase, row.wedding_id as string, "table_design.removed", "table_design", row.id as string, { name: row.name });
  return ok(null);
}
