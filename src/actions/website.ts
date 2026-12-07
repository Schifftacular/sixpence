"use server";
import { refresh } from "next/cache";
import { z } from "zod";
import { editor, fail, logActivity, ok, type ActionResult } from "@/lib/actions";
import { trackAnonymous } from "@/lib/analytics/server";
import { createClient } from "@/lib/supabase/server";
import { draftContent, SiteContent, slugFor } from "@/lib/website/types";

// The guest website, registry and cash funds (replica/recon.md F03, F05). Guests only ever see it when
// the app runs in production, sending is turned on, and the couple pressed Publish.

/** Make the site the first time someone opens the editor, filled in from the plan. */
export async function createWebsite(input: unknown): Promise<ActionResult<{ slug: string }>> {
  const p = z.object({ weddingId: z.uuid() }).safeParse(input);
  if (!p.success) return fail("Something went wrong.");
  const g = await editor(p.data.weddingId);
  if ("error" in g) return fail(g.error);
  const { data: w } = await g.supabase.from("wedding").select("name,date,location_text,ceremony_time").eq("id", p.data.weddingId).single();
  if (!w) return fail("We couldn't find this wedding.");
  const base = slugFor(w.name as string);
  const c = draftContent(w as { date: string | null; location_text: string | null; ceremony_time: string | null });
  // Slugs are unique across all weddings; add a short suffix until one is free.
  for (let i = 0; i < 5; i++) {
    const slug = i === 0 ? base : `${base.slice(0, 33)}-${Math.random().toString(36).slice(2, 6)}`;
    const { error } = await g.supabase.from("website").insert({
      wedding_id: p.data.weddingId, slug, headline: c.headline, story: c.story, travel_note: c.travelNote,
      schedule: c.schedule, hotels: c.hotels, registries: c.registries, funds: c.funds, faq: c.faq,
    });
    if (!error) {
      await logActivity(g.supabase, p.data.weddingId, "website.created", "website", null);
      refresh();
      return ok({ slug });
    }
    if (error.code !== "23505") return fail("We couldn't start your website. Please try again.");
    // 23505 on wedding_id means it already exists: just open it.
    const { data: existing } = await g.supabase.from("website").select("slug").eq("wedding_id", p.data.weddingId).maybeSingle();
    if (existing) return ok({ slug: existing.slug as string });
  }
  return fail("We couldn't find a free web address. Please try again.");
}

/** Save everything in the editor at once. */
export async function saveWebsite(input: unknown): Promise<ActionResult> {
  const p = z.object({ weddingId: z.uuid(), content: SiteContent }).safeParse(input);
  if (!p.success) {
    const where = p.error.issues[0]?.path.filter((x) => typeof x === "string").join(" ");
    return fail(where?.includes("url") ? "One of the links doesn't look right. Links start with https://" : where?.match(/venmo|paypal|zelle/) ? "A payment handle has characters it can't have." : "Something in the form needs a second look. Every item needs a title.");
  }
  const g = await editor(p.data.weddingId);
  if ("error" in g) return fail(g.error);
  const c = p.data.content;
  const { error } = await g.supabase.from("website").update({
    headline: c.headline || null, story: c.story || null, travel_note: c.travelNote || null,
    schedule: c.schedule, hotels: c.hotels, registries: c.registries, funds: c.funds, faq: c.faq, updated_at: new Date().toISOString(),
  }).eq("wedding_id", p.data.weddingId);
  if (error) return fail("We couldn't save your website. Please try again.");
  await logActivity(g.supabase, p.data.weddingId, "website.updated", "website", null, { sections: Object.keys(c) });
  refresh();
  return ok(null);
}

/** Publish or unpublish, change the web address, and turn the address link on or off. */
export async function setWebsiteOptions(input: unknown): Promise<ActionResult> {
  const p = z.object({
    weddingId: z.uuid(),
    published: z.boolean().optional(),
    collectAddresses: z.boolean().optional(),
    slug: z.string().trim().toLowerCase().regex(/^[a-z0-9][a-z0-9-]{2,39}$/).optional(),
  }).safeParse(input);
  if (!p.success) return fail("Web addresses use 3 to 40 lowercase letters, numbers and dashes.");
  const g = await editor(p.data.weddingId);
  if ("error" in g) return fail(g.error);
  const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (p.data.published !== undefined) patch.published = p.data.published;
  if (p.data.collectAddresses !== undefined) patch.collect_addresses = p.data.collectAddresses;
  if (p.data.slug !== undefined) patch.slug = p.data.slug;
  const { error } = await g.supabase.from("website").update(patch).eq("wedding_id", p.data.weddingId);
  if (error) return fail(error.code === "23505" ? "Someone already has that web address. Try another." : "We couldn't save that. Please try again.");
  const action = p.data.published === true ? "website.published" : p.data.published === false ? "website.unpublished" : "website.updated";
  await logActivity(g.supabase, p.data.weddingId, action, "website", null, { fields: Object.keys(patch) });
  refresh();
  return ok(null);
}

/** Guest side: find your household's RSVP link by first and last name. */
export async function findRsvp(input: unknown): Promise<ActionResult<{ name: string; token: string }[]>> {
  if (process.env.APP_ENV !== "production") return fail("RSVPs aren't open yet.");
  const p = z.object({ slug: z.string().regex(/^[a-z0-9-]{3,40}$/), first: z.string().trim().min(1).max(60), last: z.string().trim().min(1).max(60) }).safeParse(input);
  if (!p.success) return fail("Please type your first and last name.");
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("site_rsvp_find", { p_slug: p.data.slug, p_first: p.data.first, p_last: p.data.last });
  if (error) return fail("RSVPs aren't open right now.");
  const found = (data ?? []) as { name: string; token: string }[];
  trackAnonymous("site.rsvp_lookup", { area: "website", found: found.length });
  if (!found.length) return fail("We couldn't find that name. Try it the way it's written on your invitation, or ask the couple.");
  return ok(found);
}
