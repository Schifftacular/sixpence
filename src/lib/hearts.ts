// "You both loved it": shared pieces for hearts, usable on the server and in the browser.
// A heart belongs to one person; a match is a thing both partners have hearted.

export type HeartKind = "photo" | "place" | "note" | "link" | "embed" | "design";

export type HeartItem = {
  kind: HeartKind;
  title: string;
  imageUrl?: string;
  credit?: string;
  sourceUrl?: string;
  placeId?: string;
  categoryKey?: string;
  note?: string;
  photoId?: string;
  /** Overrides the derived key, e.g. "design:table:<id>". */
  matchKey?: string;
  payload?: HeartPayload;
};

export type HeartPayload =
  | { type: "palette"; colors: string[] }
  | { type: "table"; designId: string; thumb?: string }
  | { type: "attire"; attireKind: "gown" | "suit" | "bridesmaids" | "groomsmen"; room: unknown; thumb?: string };

/** The same thing gets the same key whichever partner taps it. */
export function matchKeyOf(i: Pick<HeartItem, "kind" | "title" | "imageUrl" | "placeId" | "sourceUrl" | "matchKey">): string {
  if (i.matchKey) return i.matchKey;
  if (i.kind === "photo" && i.imageUrl) return `photo:${i.imageUrl}`;
  if (i.kind === "place" && i.placeId) return `place:${i.placeId}`;
  if ((i.kind === "link" || i.kind === "embed") && i.sourceUrl) return `url:${i.sourceUrl}`;
  return `note:${i.title.trim().toLowerCase()}`;
}

/** A palette is the same palette wherever you heart it (Ideas or the palette maker). */
export function paletteKey(colors: string[]): string {
  return `palette:${colors.map((c) => c.trim().toLowerCase()).join(",")}`;
}

/** Short, stable fingerprint of a JSON-able value (for studio looks). Not for security. */
export function fingerprint(v: unknown): string {
  const s = JSON.stringify(v, (_k, val) => (val && typeof val === "object" && !Array.isArray(val) ? Object.fromEntries(Object.entries(val).sort(([a], [b]) => a.localeCompare(b))) : val));
  let h1 = 0x811c9dc5, h2 = 0x01000193;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 16777619);
    h2 = Math.imul(h2 ^ c, 2246822519);
  }
  return (h1 >>> 0).toString(36) + (h2 >>> 0).toString(36);
}

export type Lover = { userId: string; name: string; me: boolean };

/** Who loved it, from my point of view. */
export type HeartState = "none" | "me" | "partner" | "both";

export function heartState(hearts: { userId: string }[], me: string | null): HeartState {
  const mine = !!me && hearts.some((h) => h.userId === me);
  const others = hearts.some((h) => h.userId !== me);
  if (mine && others) return "both";
  if (mine) return "me";
  if (others) return "partner";
  return "none";
}

/** First name only, so cards stay short: "Ariel Smith" → "Ariel". */
export function firstName(name: string | null | undefined, fallback = "Your partner"): string {
  const n = (name ?? "").trim().split(/\s+/)[0];
  return n || fallback;
}

/** "Ariel loved this", "You both loved this", "You loved this". */
export function loversLine(state: HeartState, partnerName: string): string {
  switch (state) {
    case "both": return "You both loved this";
    case "me": return "You loved this";
    case "partner": return `${partnerName} loved this`;
    default: return "";
  }
}

/** Matches made since a time: an item counts when its second heart landed after `since`. */
export function newMatchesSince(items: { hearts: { userId: string; at: string }[] }[], since: string | null): number {
  if (!since) return 0;
  let n = 0;
  for (const i of items) {
    const people = new Set(i.hearts.map((h) => h.userId));
    if (people.size < 2) continue;
    const sorted = [...i.hearts].sort((a, b) => a.at.localeCompare(b.at));
    const matchedAt = sorted[1]?.at;
    if (matchedAt && matchedAt > since) n++;
  }
  return n;
}
