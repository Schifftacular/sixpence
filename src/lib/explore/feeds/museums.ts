import "server-only";
import { getJson } from "./http";
import type { IdeaPhoto } from "./types";

// Open museum collections for the Traditions shelf. Only public-domain / CC0 images are shown.

/** The Met: v1.1 search (v1 retired Oct 2026), then object lookups. No key; stay well under 80 req/s. */
export async function met(query: string, limit = 12): Promise<IdeaPhoto[]> {
  const s = await getJson<{ total: number; objectIDs: number[] | null }>(`https://collectionapi.metmuseum.org/public/collection/v1.1/search?q=${encodeURIComponent(query)}&hasImages=true&limit=${limit * 3}`, { revalidate: 604800 });
  const ids = (s?.objectIDs ?? []).slice(0, limit * 3);
  type O = { objectID: number; title: string; objectDate: string; culture: string; department: string; objectURL: string; isPublicDomain: boolean; primaryImage: string; primaryImageSmall: string; artistDisplayName: string };
  const objs = await Promise.all(ids.map((id) => getJson<O>(`https://collectionapi.metmuseum.org/public/collection/v1/objects/${id}`, { revalidate: 604800 })));
  return objs
    .filter((o): o is O => !!o && o.isPublicDomain && !!o.primaryImageSmall)
    .slice(0, limit)
    .map((o) => ({
      id: `met:${o.objectID}`, source: "met", url: o.primaryImage || o.primaryImageSmall, thumb: o.primaryImageSmall,
      alt: [o.title, o.objectDate].filter(Boolean).join(", "),
      credit: `${o.title}${o.objectDate ? `, ${o.objectDate}` : ""}. The Metropolitan Museum of Art, public domain`, creditUrl: o.objectURL, pageUrl: o.objectURL,
      license: "Public domain (CC0)",
    }));
}

/** Smithsonian Open Access via api.data.gov. Null without a key. Only media marked CC0. */
export async function smithsonian(query: string, rows = 12): Promise<IdeaPhoto[] | null> {
  const key = process.env.SMITHSONIAN_API_KEY ?? process.env.DATA_GOV_API_KEY;
  if (!key) return null;
  type Media = { type?: string; thumbnail?: string; content?: string; usage?: { access?: string } };
  type Row = { id: string; title: string; content?: { descriptiveNonRepeating?: { record_link?: string; guid?: string; data_source?: string; online_media?: { media?: Media[] } }; indexedStructured?: { date?: string[] } } };
  const q = `${query} AND online_media_type:"Images"`;
  const json = await getJson<{ response?: { rows?: Row[] } }>(`https://api.si.edu/openaccess/api/v1.0/search?q=${encodeURIComponent(q)}&rows=${rows * 2}&api_key=${encodeURIComponent(key)}`, { revalidate: 604800 });
  const out: IdeaPhoto[] = [];
  for (const r of json?.response?.rows ?? []) {
    const d = r.content?.descriptiveNonRepeating;
    const m = d?.online_media?.media?.find((x) => x.usage?.access === "CC0" && (x.thumbnail || x.content));
    if (!m) continue;
    const page = d?.record_link || d?.guid || "https://www.si.edu/openaccess";
    const date = r.content?.indexedStructured?.date?.[0];
    out.push({
      id: `smithsonian:${r.id}`, source: "smithsonian", url: m.content || m.thumbnail!, thumb: m.thumbnail || m.content!,
      alt: [r.title, date].filter(Boolean).join(", "), credit: `${r.title}. ${d?.data_source ?? "Smithsonian Institution"}, CC0`, creditUrl: page, pageUrl: page, license: "CC0",
    });
    if (out.length >= rows) break;
  }
  return out;
}

/** Library of Congress "Free to Use and Reuse: Weddings" set (public domain or no known restrictions). */
export async function locWeddings(): Promise<IdeaPhoto[]> {
  type Item = { image?: string; link?: string; title?: string };
  type R = { content?: { components?: { masonry_gallery?: { items?: Item[] }[] }[] } };
  const json = await getJson<R>("https://www.loc.gov/free-to-use/weddings/?fo=json", { revalidate: 604800 });
  const items = (json?.content?.components ?? []).flatMap((c) => (c.masonry_gallery ?? []).flatMap((g) => g.items ?? []));
  const abs = (p: string) => (p.startsWith("http") ? p : `https://www.loc.gov${p}`);
  return items.filter((i) => i.image && i.title).map((i, n) => ({
    id: `loc:${i.link ?? n}`, source: "loc", url: abs(i.image!), thumb: abs(i.image!), alt: i.title!,
    credit: `${i.title}. Library of Congress, free to use and reuse`, creditUrl: i.link ? abs(i.link) : "https://www.loc.gov/free-to-use/weddings/",
    pageUrl: i.link ? abs(i.link) : "https://www.loc.gov/free-to-use/weddings/", license: "No known restrictions",
  }));
}
