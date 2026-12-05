import "server-only";
import { getJson } from "./http";
import type { IdeaPhoto } from "./types";

const UTM = "utm_source=sixpence&utm_medium=referral";

/** Unsplash (main feed). Null when no key is set. Hotlinked; download tracked when a couple saves. */
export async function unsplash(query: string, perPage = 18): Promise<IdeaPhoto[] | null> {
  const key = process.env.UNSPLASH_ACCESS_KEY;
  if (!key) return null;
  type R = { results: { id: string; alt_description: string | null; width: number; height: number; urls: { regular: string; small: string }; links: { html: string; download_location: string }; user: { name: string; links: { html: string } } }[] };
  const json = await getJson<R>(`https://api.unsplash.com/search/photos?query=${encodeURIComponent(query)}&per_page=${perPage}&orientation=portrait&content_filter=high`, {
    headers: { Authorization: `Client-ID ${key}`, "Accept-Version": "v1" },
  });
  if (!json) return [];
  return json.results.map((r) => ({
    id: `unsplash:${r.id}`, source: "unsplash", url: r.urls.regular, thumb: r.urls.small, alt: r.alt_description ?? query,
    credit: `Photo by ${r.user.name} on Unsplash`, creditUrl: `${r.user.links.html}?${UTM}`, pageUrl: `${r.links.html}?${UTM}`,
    width: r.width, height: r.height,
  }));
}

/** Unsplash asks apps to hit the photo's download endpoint when a user "uses" it (here: saves it). */
export async function trackUnsplashSave(photoId: string): Promise<void> {
  const key = process.env.UNSPLASH_ACCESS_KEY;
  if (!key || !/^[\w-]+$/.test(photoId)) return;
  try {
    await fetch(`https://api.unsplash.com/photos/${photoId}/download`, { headers: { Authorization: `Client-ID ${key}`, "Accept-Version": "v1" }, cache: "no-store", signal: AbortSignal.timeout(5000) });
  } catch { /* tracking only */ }
}

/** Pexels (second main source). Null when no key is set. Needs a visible Pexels link wherever results show. */
export async function pexels(query: string, perPage = 18): Promise<IdeaPhoto[] | null> {
  const key = process.env.PEXELS_API_KEY;
  if (!key) return null;
  type R = { photos: { id: number; width: number; height: number; url: string; alt: string | null; photographer: string; photographer_url: string; src: { large: string; medium: string } }[] };
  const json = await getJson<R>(`https://api.pexels.com/v1/search?query=${encodeURIComponent(query)}&per_page=${perPage}&orientation=portrait`, { headers: { Authorization: key } });
  if (!json) return [];
  return json.photos.map((p) => ({
    id: `pexels:${p.id}`, source: "pexels", url: p.src.large, thumb: p.src.medium, alt: p.alt || query,
    credit: `Photo by ${p.photographer} on Pexels`, creditUrl: p.photographer_url, pageUrl: p.url, width: p.width, height: p.height,
  }));
}
