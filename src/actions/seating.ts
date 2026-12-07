"use server";
import { refresh } from "next/cache";
import { z } from "zod";
import { editor, fail, logActivity, ok, type ActionResult } from "@/lib/actions";
import { createClient } from "@/lib/supabase/server";

// Seating chart (replica/recon.md F02): tables, and which guest sits where.

async function weddingOfTable(id: string) {
  const supabase = await createClient();
  const { data } = await supabase.from("seating_table").select("id,wedding_id").eq("id", id).maybeSingle();
  return data as { id: string; wedding_id: string } | null;
}

/** Add one table, or several at once ("make enough tables for everyone coming"). */
export async function addTables(input: unknown): Promise<ActionResult<{ count: number }>> {
  const p = z.object({
    weddingId: z.uuid(),
    count: z.number().int().min(1).max(60).default(1),
    seats: z.number().int().min(1).max(40).default(8),
    shape: z.enum(["round", "long"]).default("round"),
    name: z.string().trim().max(60).optional(),
  }).safeParse(input);
  if (!p.success) return fail("Tables seat 1 to 40 people.");
  const g = await editor(p.data.weddingId);
  if ("error" in g) return fail(g.error);
  const { data: existing } = await g.supabase.from("seating_table").select("name,sort").eq("wedding_id", p.data.weddingId);
  const taken = new Set((existing ?? []).map((t) => (t.name as string).toLowerCase()));
  let sort = Math.max(-1, ...(existing ?? []).map((t) => t.sort as number)) + 1;
  const rows = [];
  let n = 1;
  for (let i = 0; i < p.data.count; i++) {
    let name = p.data.count === 1 && p.data.name ? p.data.name : "";
    while (!name || taken.has(name.toLowerCase())) { name = `Table ${n++}`; }
    taken.add(name.toLowerCase());
    rows.push({ wedding_id: p.data.weddingId, name, seats: p.data.seats, shape: p.data.shape, sort: sort++ });
  }
  const { error } = await g.supabase.from("seating_table").insert(rows);
  if (error) return fail("We couldn't add tables. Please try again.");
  await logActivity(g.supabase, p.data.weddingId, "seating.tables_added", "wedding", p.data.weddingId, { count: rows.length });
  refresh();
  return ok({ count: rows.length });
}

export async function saveTable(input: unknown): Promise<ActionResult> {
  const p = z.object({ tableId: z.uuid(), name: z.string().trim().min(1).max(60), seats: z.number().int().min(1).max(40), shape: z.enum(["round", "long"]) }).safeParse(input);
  if (!p.success) return fail("Every table needs a name and 1 to 40 seats.");
  const t = await weddingOfTable(p.data.tableId);
  if (!t) return fail("We couldn't find that table.");
  const g = await editor(t.wedding_id);
  if ("error" in g) return fail(g.error);
  const { error } = await g.supabase.from("seating_table").update({ name: p.data.name, seats: p.data.seats, shape: p.data.shape }).eq("id", t.id);
  if (error) return fail("We couldn't save that table.");
  await logActivity(g.supabase, t.wedding_id, "seating.table_changed", "seating_table", t.id);
  refresh();
  return ok(null);
}

/** Removing a table un-seats its guests (they go back to "not seated yet"). */
export async function removeTable(input: unknown): Promise<ActionResult> {
  const p = z.object({ tableId: z.uuid() }).safeParse(input);
  if (!p.success) return fail("Something went wrong.");
  const t = await weddingOfTable(p.data.tableId);
  if (!t) return fail("We couldn't find that table.");
  const g = await editor(t.wedding_id);
  if ("error" in g) return fail(g.error);
  const { error } = await g.supabase.from("seating_table").delete().eq("id", t.id);
  if (error) return fail("We couldn't remove that table.");
  await logActivity(g.supabase, t.wedding_id, "seating.table_removed", "seating_table", t.id);
  refresh();
  return ok(null);
}

/** Seat guests at a table, or take them off (tableId null). Several at once so a household can move together. */
export async function seatGuests(input: unknown): Promise<ActionResult> {
  const p = z.object({ weddingId: z.uuid(), guestIds: z.array(z.uuid()).min(1).max(40), tableId: z.uuid().nullable() }).safeParse(input);
  if (!p.success) return fail("Something went wrong.");
  const g = await editor(p.data.weddingId);
  if ("error" in g) return fail(g.error);
  if (p.data.tableId) {
    const t = await weddingOfTable(p.data.tableId);
    if (!t || t.wedding_id !== p.data.weddingId) return fail("We couldn't find that table.");
  }
  const { error } = await g.supabase.from("guest").update({ table_id: p.data.tableId }).eq("wedding_id", p.data.weddingId).in("id", p.data.guestIds);
  if (error) return fail("We couldn't move them. Please try again.");
  await logActivity(g.supabase, p.data.weddingId, p.data.tableId ? "seating.seated" : "seating.unseated", "seating_table", p.data.tableId, { count: p.data.guestIds.length });
  refresh();
  return ok(null);
}
