"use server";
import { refresh } from "next/cache";
import { z } from "zod";
import { editor, fail, logActivity, ok, type ActionResult } from "@/lib/actions";
import { costRange, dueDate, parseRoom, planTasks, type Kind } from "@/lib/attire/model";
import { todayIso } from "@/lib/today";

// Attire Studio: play in Explore, keep in Plan. A finished look becomes dated to-dos in the attire category.
// The look itself stays a draft on the device; the to-dos are re-made here from it, so the browser never decides what's stored.

const AddToPlan = z.object({
  weddingId: z.uuid(),
  kind: z.enum(["gown", "suit", "bridesmaids", "groomsmen"]),
  room: z.unknown(),
});

export type AttirePlanResult = { added: number; already: number };

export async function addAttireToPlan(input: unknown): Promise<ActionResult<AttirePlanResult>> {
  try {
    return await add(input);
  } catch (e) {
    console.error("[attire] add to plan threw", e instanceof Error ? e.message : e);
    return fail("We couldn't add those to your plan. Your look is still safe on this device.");
  }
}

async function add(input: unknown): Promise<ActionResult<AttirePlanResult>> {
  const p = AddToPlan.safeParse(input);
  if (!p.success) { console.error("[attire] add to plan: bad input", p.error.issues.map((i) => i.path.join("."))); return fail("Something went wrong. Please try again."); }
  const kind = p.data.kind as Kind;
  const room = parseRoom(p.data.room, kind);
  if (!room) { console.error("[attire] add to plan: room didn't parse", kind); return fail("That look couldn't be read. It's still safe on this device."); }

  const g = await editor(p.data.weddingId);
  if ("error" in g) { console.error("[attire] add to plan: not allowed", g.error); return fail(g.error); }

  const { data: wedding } = await g.supabase.from("wedding").select("date").eq("id", p.data.weddingId).maybeSingle<{ date: string | null }>();
  const tasks = planTasks(room);
  const keys = tasks.map((t) => `attire:${t.key}`);
  const { data: existing } = await g.supabase.from("task").select("template_key").eq("wedding_id", p.data.weddingId).in("template_key", keys);
  const have = new Set((existing ?? []).map((r) => r.template_key as string));
  const today = todayIso();
  const rows = tasks
    .filter((t) => !have.has(`attire:${t.key}`))
    .map((t) => ({
      wedding_id: p.data.weddingId,
      title: t.title,
      notes: t.notes || null,
      category: "attire",
      due_date: dueDate(wedding?.date ?? null, t.offsetDays, today),
      due_offset_days: t.offsetDays,
      source: "user",
      template_key: `attire:${t.key}`,
    }));

  if (rows.length) {
    const { error } = await g.supabase.from("task").insert(rows);
    if (error) { console.error("[attire] add to plan: insert failed", error.code, error.message); return fail("We couldn't add those to your plan. Your look is still safe on this device."); }
  }
  const c = costRange(room);
  await logActivity(g.supabase, p.data.weddingId, "attire.added_to_plan", "task", null, { kind, added: rows.length, cost_low: c.low, cost_high: c.high });
  refresh();
  return ok({ added: rows.length, already: tasks.length - rows.length });
}
