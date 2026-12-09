import "server-only";
import { cache } from "react";

// Where else a business is reviewed or shows its work. We store none of it: the profile links out.
// Direct links come from the business's own website (its footer usually links its Knot, Instagram and
// Facebook pages). Where the site doesn't link one, the profile offers a search on that site instead.

export type Elsewhere = { key: string; name: string; kind: "reviews" | "portfolio"; href: string; direct: boolean };

const SITES: { key: string; name: string; kind: Elsewhere["kind"]; match: RegExp; search: (q: string, town: string) => string }[] = [
  { key: "knot", name: "The Knot", kind: "reviews", match: /^https?:\/\/(www\.)?theknot\.com\/marketplace\//i, search: (q, t) => g(`site:theknot.com/marketplace ${q} ${t}`) },
  { key: "weddingwire", name: "WeddingWire", kind: "reviews", match: /^https?:\/\/(www\.)?weddingwire\.com\/(biz|reviews)\//i, search: (q, t) => g(`site:weddingwire.com ${q} ${t}`) },
  { key: "zola", name: "Zola", kind: "reviews", match: /^https?:\/\/(www\.)?zola\.com\/wedding-vendors\//i, search: (q, t) => g(`site:zola.com/wedding-vendors ${q} ${t}`) },
  { key: "yelp", name: "Yelp", kind: "reviews", match: /^https?:\/\/(www\.)?yelp\.com\/biz\//i, search: (q, t) => `https://www.yelp.com/search?find_desc=${encodeURIComponent(q)}&find_loc=${encodeURIComponent(t)}` },
  { key: "facebook", name: "Facebook", kind: "reviews", match: /^https?:\/\/(www\.|m\.)?facebook\.com\/(?!sharer|share|dialog|plugins|tr\b)[^/?#]+/i, search: (q, t) => g(`site:facebook.com ${q} ${t}`) },
  { key: "bbb", name: "Better Business Bureau", kind: "reviews", match: /^https?:\/\/(www\.)?bbb\.org\/us\//i, search: (q, t) => `https://www.bbb.org/search?find_text=${encodeURIComponent(q)}&find_loc=${encodeURIComponent(t)}` },
  { key: "instagram", name: "Instagram", kind: "portfolio", match: /^https?:\/\/(www\.)?instagram\.com\/(?!p\/|reel\/|explore\/|share)[^/?#]+/i, search: (q, t) => g(`site:instagram.com ${q} ${t}`) },
  { key: "pinterest", name: "Pinterest", kind: "portfolio", match: /^https?:\/\/(www\.)?pinterest\.com\/(?!pin\/)[^/?#]+/i, search: (q) => `https://www.pinterest.com/search/users/?q=${encodeURIComponent(q)}` },
  { key: "tiktok", name: "TikTok", kind: "portfolio", match: /^https?:\/\/(www\.)?tiktok\.com\/@[^/?#]+/i, search: (q) => `https://www.tiktok.com/search/user?q=${encodeURIComponent(q)}` },
  { key: "youtube", name: "YouTube", kind: "portfolio", match: /^https?:\/\/(www\.)?youtube\.com\/(@|c\/|channel\/|user\/)[^/?#]+/i, search: (q) => `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}` },
  { key: "vimeo", name: "Vimeo", kind: "portfolio", match: /^https?:\/\/(www\.)?vimeo\.com\/(?!\d)[^/?#]+/i, search: (q) => `https://vimeo.com/search/people?q=${encodeURIComponent(q)}` },
];
/** Only ordinary public web addresses: no IP literals, localhost or internal names. */
function publicHost(url: string): boolean {
  try {
    const u = new URL(url);
    if (u.protocol !== "https:" && u.protocol !== "http:") return false;
    const h = u.hostname.toLowerCase();
    return h.includes(".") && !/^[\d.]+$/.test(h) && !h.includes(":") && !/(^|\.)(localhost|local|internal|lan|home)$/.test(h);
  } catch {
    return false;
  }
}
const g = (q: string) => `https://www.google.com/search?q=${encodeURIComponent(q)}`;

/** Links the business's own home page makes to its other profiles. Facts only; nothing else is kept. */
export const siteLinks = cache(async (website: string | null): Promise<Map<string, string>> => {
  const found = new Map<string, string>();
  if (!website || !publicHost(website)) return found;
  try {
    const res = await fetch(website, {
      headers: { "User-Agent": "SixpenceBot/0.1 (wedding planner; reads public links only)", Accept: "text/html" },
      signal: AbortSignal.timeout(4000), redirect: "follow", cache: "no-store",
    });
    if (!res.ok || !(res.headers.get("content-type") ?? "").includes("html")) return found;
    const html = (await res.text()).slice(0, 600_000);
    for (const m of html.matchAll(/href\s*=\s*["']([^"'#\s]+)["']/gi)) {
      const href = m[1].replace(/&amp;/g, "&");
      for (const s of SITES) if (!found.has(s.key) && s.match.test(href)) found.set(s.key, href.split("?")[0]);
    }
  } catch {
    // A slow or unreachable site just means search links instead.
  }
  return found;
});

export async function elsewhere(name: string, town: string | null, website: string | null): Promise<Elsewhere[]> {
  const direct = await siteLinks(website);
  return SITES.map((s) => ({ key: s.key, name: s.name, kind: s.kind, direct: direct.has(s.key), href: direct.get(s.key) ?? s.search(name, town ?? "") }));
}
