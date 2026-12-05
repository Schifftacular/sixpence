import "server-only";
import { getJson, plain } from "./http";
import { commonsLicenseOk, licenseName } from "./licenses";
import type { IdeaPhoto } from "./types";

// Openverse and Wikimedia Commons: openly licensed images. We keep only licenses that allow
// commercial use and changes (CC0, public domain, CC BY, CC BY-SA), because cards are cropped
// and a paid agent planner may come later. Every card carries creator + license.

export const OPENVERSE_LICENSES = "cc0,pdm,by,by-sa";

export async function openverse(query: string, pageSize = 18): Promise<IdeaPhoto[]> {
  type R = { results: { id: string; title: string | null; foreign_landing_url: string; url: string; thumbnail: string; creator: string | null; creator_url: string | null; license: string; license_version: string | null; license_url: string | null; provider: string | null; width: number | null; height: number | null }[] };
  const json = await getJson<R>(`https://api.openverse.org/v1/images/?q=${encodeURIComponent(query)}&license=${OPENVERSE_LICENSES}&page_size=${pageSize}&mature=false`);
  if (!json) return [];
  return json.results.map((r) => {
    const license = licenseName(r.license, r.license_version);
    return {
      id: `openverse:${r.id}`, source: "openverse" as const, url: r.url, thumb: r.thumbnail, alt: r.title || query,
      credit: `${r.title ? `“${r.title}” ` : ""}by ${r.creator || "unknown"}, ${license}`, creditUrl: r.creator_url || r.foreign_landing_url,
      pageUrl: r.foreign_landing_url, license, licenseUrl: r.license_url ?? undefined, width: r.width ?? undefined, height: r.height ?? undefined,
    };
  });
}

export async function commons(query: string, limit = 18): Promise<IdeaPhoto[]> {
  type Meta = Record<string, { value: string } | undefined>;
  type R = { query?: { pages: Record<string, { pageid: number; title: string; imageinfo?: { url: string; thumburl?: string; descriptionurl: string; mime: string; width: number; height: number; extmetadata?: Meta }[] }> } };
  const u = new URL("https://commons.wikimedia.org/w/api.php");
  Object.entries({ action: "query", format: "json", generator: "search", gsrnamespace: "6", gsrsearch: `${query} filetype:bitmap`, gsrlimit: String(limit), prop: "imageinfo", iiprop: "url|mime|size|extmetadata", iiurlwidth: "600", iiextmetadatafilter: "LicenseShortName|LicenseUrl|Artist|ObjectName|ImageDescription" }).forEach(([k, v]) => u.searchParams.set(k, v));
  const json = await getJson<R>(u.toString());
  const pages = Object.values(json?.query?.pages ?? {});
  const out: IdeaPhoto[] = [];
  for (const p of pages) {
    const ii = p.imageinfo?.[0];
    const m = ii?.extmetadata ?? {};
    const license = m.LicenseShortName?.value ?? "";
    if (!ii || !/^image\/(jpeg|png|webp)$/.test(ii.mime) || !commonsLicenseOk(license)) continue;
    const artist = plain(m.Artist?.value) || "unknown";
    const title = plain(m.ObjectName?.value) || p.title.replace(/^File:/, "").replace(/\.\w+$/, "");
    out.push({
      id: `commons:${p.pageid}`, source: "commons", url: ii.url, thumb: ii.thumburl ?? ii.url, alt: plain(m.ImageDescription?.value).slice(0, 160) || title,
      credit: `${title} by ${artist}, ${license}, via Wikimedia Commons`, creditUrl: ii.descriptionurl, pageUrl: ii.descriptionurl,
      license, licenseUrl: m.LicenseUrl?.value, width: ii.width, height: ii.height,
    });
  }
  return out;
}
