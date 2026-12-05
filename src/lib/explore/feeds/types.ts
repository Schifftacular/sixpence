// One shape for every picture in Ideas, whatever source it comes from.
// We store references (URL + credit + license), never copies of the image.
export type SourceKey = "unsplash" | "pexels" | "openverse" | "commons" | "met" | "smithsonian" | "loc";

export type IdeaPhoto = {
  id: string;            // unique across sources: "<source>:<id>"
  source: SourceKey;
  url: string;           // larger image, hotlinked
  thumb: string;         // grid image, hotlinked
  alt: string;
  credit: string;        // shown on the card, as the source requires
  creditUrl: string;     // where the credit links (photographer or object page)
  pageUrl: string;       // the image's own page
  license?: string;      // e.g. "CC BY 2.0", "CC0", "Public domain"
  licenseUrl?: string;
  width?: number;
  height?: number;
};

/** Interleave lists so no single source dominates the top of the feed. */
export function interleave<T>(...lists: T[][]): T[] {
  const out: T[] = [];
  const max = Math.max(0, ...lists.map((l) => l.length));
  for (let i = 0; i < max; i++) for (const l of lists) if (i < l.length) out.push(l[i]);
  return out;
}
