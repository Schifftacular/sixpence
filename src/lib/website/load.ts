import "server-only";
import { createClient } from "@/lib/supabase/server";
import { SiteContent, type SiteWedding } from "@/lib/website/types";

export type WebsiteRow = {
  slug: string; published: boolean; collect_addresses: boolean; headline: string | null; story: string | null; travel_note: string | null;
  schedule: unknown; hotels: unknown; registries: unknown; funds: unknown; faq: unknown; updated_at: string;
};

/** The couple's own view of their site row (RLS: planners only). */
export async function loadWebsite(weddingId: string): Promise<WebsiteRow | null> {
  const supabase = await createClient();
  const { data } = await supabase.from("website").select("slug,published,collect_addresses,headline,story,travel_note,schedule,hotels,registries,funds,faq,updated_at")
    .eq("wedding_id", weddingId).maybeSingle<WebsiteRow>();
  return data;
}

/** Row → content, dropping anything that doesn't fit the shape rather than failing the page. */
export function contentOf(r: { headline?: string | null; story?: string | null; travel_note?: string | null; travelNote?: string | null; schedule: unknown; hotels: unknown; registries: unknown; funds: unknown; faq: unknown }): SiteContent {
  const p = SiteContent.safeParse({
    headline: r.headline ?? "", story: r.story ?? "", travelNote: r.travel_note ?? r.travelNote ?? "",
    schedule: r.schedule ?? [], hotels: r.hotels ?? [], registries: r.registries ?? [], funds: r.funds ?? [], faq: r.faq ?? [],
  });
  return p.success ? p.data : { headline: r.headline ?? "", story: r.story ?? "", travelNote: "", schedule: [], hotels: [], registries: [], funds: [], faq: [] };
}

export function siteWedding(w: { name: string; date: string | null; date_flex: string | null; location_text: string | null; ceremony_time: string | null; palette: SiteWedding["palette"]; rsvp_deadline: string | null }): SiteWedding {
  return { name: w.name, date: w.date, dateFlex: w.date_flex, location: w.location_text, ceremonyTime: w.ceremony_time, palette: w.palette, rsvpDeadline: w.rsvp_deadline };
}
