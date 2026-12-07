"use server";
import { refresh } from "next/cache";
import { z } from "zod";
import { editor, fail, logActivity, ok, type ActionResult } from "@/lib/actions";
import { trackAnonymous } from "@/lib/analytics/server";
import { createClient } from "@/lib/supabase/server";

// Address collector (replica/recon.md F01). Guests send their mailing address from a link; each reply waits
// for the couple to accept it, so nothing on the guest list changes on its own.

/** Guest side. Off unless production, sending is on, and the couple turned the link on. */
export async function submitAddress(input: unknown): Promise<ActionResult> {
  if (process.env.APP_ENV !== "production") return fail("This link isn't open yet.");
  const p = z.object({
    slug: z.string().regex(/^[a-z0-9-]{3,40}$/),
    names: z.string().trim().min(1).max(200),
    email: z.union([z.email().max(200), z.literal("")]).default(""),
    address: z.string().trim().min(5).max(500),
    note: z.string().trim().max(500).default(""),
    website: z.string().max(0).default(""), // honeypot: people never see this field
  }).safeParse(input);
  if (!p.success) return fail(p.error.issues.some((i) => i.path[0] === "email") ? "That email doesn't look right." : "Please fill in your names and full address.");
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("collect_submit", { p_slug: p.data.slug, p_names: p.data.names, p_email: p.data.email, p_address: p.data.address, p_note: p.data.note });
  if (error || data !== true) return fail("This link isn't working. Please check with the couple.");
  trackAnonymous("address.submitted", { area: "guests" });
  return ok(null);
}

async function replyFor(id: string) {
  const supabase = await createClient();
  const { data } = await supabase.from("address_reply").select("id,wedding_id,names,email,address,household_id").eq("id", id).maybeSingle();
  return data as { id: string; wedding_id: string; names: string; email: string | null; address: string; household_id: string | null } | null;
}

/**
 * Accept a reply: copy the address (and email if given) onto a household on the list,
 * or add a new household for people who aren't on it yet.
 */
export async function acceptAddress(input: unknown): Promise<ActionResult> {
  const p = z.object({ replyId: z.uuid(), householdId: z.uuid().nullable() }).safeParse(input);
  if (!p.success) return fail("Something went wrong.");
  const r = await replyFor(p.data.replyId);
  if (!r) return fail("We couldn't find that reply.");
  const g = await editor(r.wedding_id);
  if ("error" in g) return fail(g.error);
  let householdId = p.data.householdId;
  if (householdId) {
    const patch: Record<string, string> = { address: r.address };
    if (r.email) patch.email = r.email;
    const { data, error } = await g.supabase.from("household").update(patch).eq("id", householdId).eq("wedding_id", r.wedding_id).select("id");
    if (error || !data?.length) return fail("We couldn't update that household.");
  } else {
    const { data: h, error } = await g.supabase.from("household").insert({ wedding_id: r.wedding_id, name: r.names, address: r.address, email: r.email }).select("id").single();
    if (error || !h) return fail("We couldn't add them to the list.");
    householdId = h.id as string;
    const first = r.names.split(/\s*(?:&|\band\b|,)\s*/i)[0]?.trim().split(/\s+/) ?? [];
    await g.supabase.from("guest").insert({ wedding_id: r.wedding_id, household_id: householdId, first_name: first[0] || r.names.slice(0, 80), last_name: first.slice(1).join(" ") || null });
  }
  await g.supabase.from("address_reply").update({ status: "accepted", household_id: householdId }).eq("id", r.id);
  await logActivity(g.supabase, r.wedding_id, "address.accepted", "household", householdId);
  refresh();
  return ok(null);
}

export async function dismissAddress(input: unknown): Promise<ActionResult> {
  const p = z.object({ replyId: z.uuid() }).safeParse(input);
  if (!p.success) return fail("Something went wrong.");
  const r = await replyFor(p.data.replyId);
  if (!r) return fail("We couldn't find that reply.");
  const g = await editor(r.wedding_id);
  if ("error" in g) return fail(g.error);
  await g.supabase.from("address_reply").update({ status: "dismissed" }).eq("id", r.id);
  await logActivity(g.supabase, r.wedding_id, "address.dismissed", "address_reply", r.id);
  refresh();
  return ok(null);
}
