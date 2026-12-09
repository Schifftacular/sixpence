// Explore > Vendors & venues: one directory row per business, with every filter and sort the page offers.
// Listings come from public business data (Overture); ratings, review counts, prices and cover photos come
// live from Google Maps when it's connected. Order is whatever the couple picks. Nothing is ever paid to rank.
import type { GPhoto, GPriceRange, GSummary } from "./google";
import type { Place } from "./places";

export type Row = {
  id: string; // our place id, or "g:<google id>" for a business only Google knows
  name: string; type: string | null; subtype: string | null; town: string | null; lat: number; lng: number; distanceKm: number;
  website: string | null; phone: string | null; categoryKey: string;
  weddings: boolean | null; capacity: number | null; priceFrom: number | null;
  rating: number | null; reviews: number; priceLevel: string | null; priceRange: GPriceRange | null; photo: GPhoto | null;
  mapsUri: string | null; closed: boolean; googleOnly: boolean; fromGoogle: boolean;
};

export const SORTS = ["distance", "rating", "reviews", "price", "name"] as const;
export type SortKey = (typeof SORTS)[number];
export const SORT_LABEL: Record<SortKey, string> = { distance: "Distance", rating: "Rating", reviews: "Reviews", price: "Price", name: "Name" };
/** The direction each column starts in: nearest, best, most, cheapest, A to Z. */
const NATURAL: Record<SortKey, "asc" | "desc"> = { distance: "asc", rating: "desc", reviews: "desc", price: "asc", name: "asc" };

export const RADII = [5, 10, 25, 50] as const;
export const VIEWS = ["list", "cards", "map"] as const;
export type View = (typeof VIEWS)[number];

export type Filters = {
  q: string; miles: number; minRating: 0 | 4 | 4.5; type: string | null;
  weddings: boolean; priced: boolean; reviewed: boolean; website: boolean;
  sort: SortKey; dir: "asc" | "desc"; view: View;
};

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export function readFilters(sp: Record<string, string | string[] | undefined>): Filters {
  const sort = (SORTS as readonly string[]).includes(one(sp.sort)) ? (one(sp.sort) as SortKey) : "distance";
  // The flip button sends a second "dir" after the current one; the last one wins.
  const d = Array.isArray(sp.dir) ? sp.dir[sp.dir.length - 1] : sp.dir;
  const dir = d === "asc" || d === "desc" ? d : NATURAL[sort];
  const mi = Number(one(sp.mi));
  const r = Number(one(sp.rating));
  return {
    q: one(sp.q).trim().slice(0, 60),
    miles: (RADII as readonly number[]).includes(mi) ? mi : 25,
    minRating: r === 4 || r === 4.5 ? r : 0,
    type: one(sp.type) || null,
    weddings: one(sp.weddings) === "1", priced: one(sp.priced) === "1", reviewed: one(sp.reviewed) === "1", website: one(sp.web) === "1",
    sort, dir,
    view: (VIEWS as readonly string[]).includes(one(sp.view)) ? (one(sp.view) as View) : "list",
  };
}

/** The query string for a directory page, keeping only what differs from the defaults. */
export function query(f: Filters, change: Partial<Filters> = {}, keep: Record<string, string | null> = {}): string {
  const g = { ...f, ...change };
  const u = new URLSearchParams();
  for (const [k, v] of Object.entries(keep)) if (v) u.set(k, v);
  if (g.q) u.set("q", g.q);
  if (g.miles !== 25) u.set("mi", String(g.miles));
  if (g.minRating) u.set("rating", String(g.minRating));
  if (g.type) u.set("type", g.type);
  if (g.weddings) u.set("weddings", "1");
  if (g.priced) u.set("priced", "1");
  if (g.reviewed) u.set("reviewed", "1");
  if (g.website) u.set("web", "1");
  if (g.sort !== "distance") u.set("sort", g.sort);
  if (g.dir !== NATURAL[g.sort]) u.set("dir", g.dir);
  if (g.view !== "list") u.set("view", g.view);
  const s = u.toString();
  return s ? `?${s}` : "";
}

/** Clicking a column: first click sorts it its natural way, the next click flips it. */
export function sortChange(f: Filters, key: SortKey): Partial<Filters> {
  return f.sort === key ? { sort: key, dir: f.dir === "asc" ? "desc" : "asc" } : { sort: key, dir: NATURAL[key] };
}

export const activeFilterCount = (f: Filters) =>
  [f.q, f.miles !== 25, f.minRating, f.type, f.weddings, f.priced, f.reviewed, f.website].filter(Boolean).length;

const norm = (s: string) => s.toLowerCase().replace(/&/g, "and").replace(/\b(the|llc|inc|co|company|studio|studios|photography|photo|events?)\b/g, "").replace(/[^a-z0-9]/g, "");
export function haversineKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const r = (d: number) => (d * Math.PI) / 180;
  const h = Math.sin(r(b.lat - a.lat) / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(r(b.lng - a.lng) / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(h));
}

/** Joins our listings with Google's results: same business when the names agree and they sit within 400 m. */
export function mergeRows(places: Place[], google: GSummary[] | null, home: { lat: number; lng: number }, categoryKey: string, labels: Record<string, string>): Row[] {
  const rows: Row[] = places.map((p) => ({
    id: p.id, name: p.name, type: labels[p.subtype ?? ""] ?? null, subtype: p.subtype, town: p.locality, lat: p.lat, lng: p.lng, distanceKm: p.distance_km,
    website: p.website, phone: p.phone, categoryKey: p.category_key, weddings: p.site_mentions_weddings, capacity: p.site_capacity,
    priceFrom: p.site_price_from != null ? Number(p.site_price_from) : null,
    rating: null, reviews: 0, priceLevel: null, priceRange: null, photo: null, mapsUri: null, closed: false, googleOnly: false, fromGoogle: false,
  }));
  if (!google) return rows;
  const used = new Set<string>();
  for (const row of rows) {
    const n = norm(row.name);
    const g = google.find((x) => !used.has(x.id) && haversineKm(row, x) < 0.4 && n.length > 2 && (norm(x.name).includes(n) || n.includes(norm(x.name))));
    if (!g) continue;
    used.add(g.id);
    Object.assign(row, {
      rating: g.rating, reviews: g.count, priceLevel: g.priceLevel, priceRange: g.priceRange, photo: g.photo, mapsUri: g.mapsUri,
      closed: g.status === "CLOSED_PERMANENTLY", fromGoogle: true, website: row.website ?? g.website, phone: row.phone ?? g.phone,
    });
  }
  for (const g of google) {
    if (used.has(g.id)) continue;
    rows.push({
      id: `g:${g.id}`, name: g.name, type: g.type, subtype: null, town: g.address?.split(",").slice(-3, -2)[0]?.trim() ?? null, lat: g.lat, lng: g.lng,
      distanceKm: haversineKm(home, g), website: g.website, phone: g.phone, categoryKey, weddings: null, capacity: null, priceFrom: null,
      rating: g.rating, reviews: g.count, priceLevel: g.priceLevel, priceRange: g.priceRange, photo: g.photo, mapsUri: g.mapsUri,
      closed: g.status === "CLOSED_PERMANENTLY", googleOnly: true, fromGoogle: true,
    });
  }
  return rows.filter((r) => !r.closed);
}

const LEVEL_DOLLARS: Record<string, number> = { PRICE_LEVEL_FREE: 0, PRICE_LEVEL_INEXPENSIVE: 1, PRICE_LEVEL_MODERATE: 2, PRICE_LEVEL_EXPENSIVE: 3, PRICE_LEVEL_VERY_EXPENSIVE: 4 };
/** A number to sort price by: a dollar figure when anyone states one, else Google's $ to $$$$ level. */
export function priceValue(r: Row): number | null {
  if (r.priceFrom != null) return r.priceFrom;
  const start = Number(r.priceRange?.startPrice?.units);
  if (start) return start;
  return r.priceLevel ? (LEVEL_DOLLARS[r.priceLevel] ?? null) : null;
}

export function applyFilters(rows: Row[], f: Filters, typeOf: (r: Row) => string | null): Row[] {
  const q = f.q.toLowerCase();
  const km = f.miles * 1.609;
  const out = rows.filter((r) =>
    r.distanceKm <= km &&
    (!q || r.name.toLowerCase().includes(q) || (r.town ?? "").toLowerCase().includes(q)) &&
    (!f.minRating || (r.rating ?? 0) >= f.minRating) &&
    (!f.type || typeOf(r) === f.type) &&
    (!f.weddings || r.weddings) && (!f.priced || priceValue(r) != null) && (!f.reviewed || r.reviews > 0) && (!f.website || r.website));
  const val = (r: Row): number | string | null =>
    f.sort === "distance" ? r.distanceKm : f.sort === "rating" ? r.rating : f.sort === "reviews" ? (r.reviews || null) : f.sort === "price" ? priceValue(r) : r.name.toLowerCase();
  const sign = f.dir === "asc" ? 1 : -1;
  // Unknown values always sink to the bottom, whichever way the column runs; distance breaks ties.
  return out.sort((a, b) => {
    const x = val(a), y = val(b);
    if (x == null && y == null) return a.distanceKm - b.distanceKm;
    if (x == null) return 1;
    if (y == null) return -1;
    const c = typeof x === "string" ? x.localeCompare(y as string) : (x as number) - (y as number);
    return c !== 0 ? c * sign : f.sort === "rating" ? b.reviews - a.reviews : a.distanceKm - b.distanceKm;
  });
}

/** A starting price set against the couple's plan for the category. Never alarming. */
export function priceFit(price: number | null, plan: number): "within" | "above" | null {
  if (price == null || plan <= 0 || price < 20) return null;
  return price <= plan ? "within" : "above";
}

/** What Google Maps is searched for, per budget category. */
export const GOOGLE_QUERY: Record<string, string> = {
  venue: "wedding venue", catering: "wedding caterer", photo: "wedding photographer", video: "wedding videographer", music: "wedding DJ or band",
  flowers: "wedding florist", attire: "bridal shop and suit store", beauty: "bridal hair and makeup", cake: "wedding cake bakery",
  stationery: "wedding invitations stationery", rings: "wedding rings jeweler", officiant: "wedding officiant", transport: "wedding limo and shuttle",
  rentals: "party and event rentals", planner: "wedding planner",
};
