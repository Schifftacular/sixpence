import "server-only";
import { getJson } from "./http";

// Honeymoon ideas: Wikivoyage intros (CC BY-SA, credited and linked, kept as separate text)
// and, with a free key, OpenTripMap sights (ODbL, data © OpenTripMap and OpenStreetMap contributors).
export const HONEYMOONS: { title: string; vibe: string }[] = [
  { title: "Maui", vibe: "Beaches and volcano sunrises" }, { title: "Santorini", vibe: "Island views and sunsets" },
  { title: "Kyoto", vibe: "Temples, gardens and food" }, { title: "Banff", vibe: "Mountains and lakes" },
  { title: "Amalfi Coast", vibe: "Cliffside towns and the sea" }, { title: "Lisbon", vibe: "A walkable, affordable city" },
  { title: "Costa Rica", vibe: "Rainforest and wildlife" }, { title: "Quebec City", vibe: "Old-world charm, short flight" },
  { title: "Napa Valley", vibe: "Wine country close to home" }, { title: "Iceland", vibe: "Hot springs and big landscapes" },
];

export type Destination = { title: string; extract: string; url: string };

export async function wikivoyage(titles: string[]): Promise<Destination[]> {
  if (!titles.length) return [];
  const u = new URL("https://en.wikivoyage.org/w/api.php");
  Object.entries({ action: "query", format: "json", prop: "extracts|info", exintro: "1", explaintext: "1", exsentences: "3", inprop: "url", redirects: "1", titles: titles.slice(0, 20).join("|") }).forEach(([k, v]) => u.searchParams.set(k, v));
  type R = { query?: { pages?: Record<string, { title: string; extract?: string; fullurl?: string; missing?: string }> } };
  const json = await getJson<R>(u.toString(), { revalidate: 604800 });
  const pages = Object.values(json?.query?.pages ?? {}).filter((p) => !("missing" in p) && p.extract);
  const order = (t: string) => { const i = titles.findIndex((x) => x.toLowerCase() === t.toLowerCase()); return i < 0 ? 99 : i; };
  return pages.sort((a, b) => order(a.title) - order(b.title)).map((p) => ({ title: p.title, extract: p.extract!, url: p.fullurl ?? `https://en.wikivoyage.org/wiki/${encodeURIComponent(p.title)}` }));
}

export type Sight = { name: string; kinds: string; url: string };

/** Top-rated sights near a destination. Null without OPENTRIPMAP_API_KEY. */
export async function sights(place: string, limit = 8): Promise<Sight[] | null> {
  const key = process.env.OPENTRIPMAP_API_KEY;
  if (!key) return null;
  const geo = await getJson<{ lat?: number; lon?: number }>(`https://api.opentripmap.com/0.1/en/places/geoname?name=${encodeURIComponent(place)}&apikey=${key}`, { revalidate: 2592000 });
  if (geo?.lat == null || geo.lon == null) return [];
  type P = { xid: string; name: string; kinds: string; rate: number }[];
  const list = await getJson<P>(`https://api.opentripmap.com/0.1/en/places/radius?radius=25000&lon=${geo.lon}&lat=${geo.lat}&rate=3h&format=json&limit=${limit * 2}&apikey=${key}`, { revalidate: 2592000 });
  return (list ?? []).filter((p) => p.name).slice(0, limit).map((p) => ({
    name: p.name, kinds: p.kinds.split(",").slice(0, 2).map((k) => k.replace(/_/g, " ")).join(", "), url: `https://opentripmap.com/en/card/${p.xid}`,
  }));
}
