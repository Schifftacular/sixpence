"use client";
import { useState } from "react";
import { HeartButton, HeartsProvider, TwoHearts } from "@/components/hearts/hearts";
import { BothShelf, SavedCard, type SavedItem } from "@/components/hearts/saved-bits";
import { heartState, matchKeyOf, type HeartItem } from "@/lib/hearts";
import type { HeartsData } from "@/lib/hearts-server";

// Fictional couple and pictures drawn here (no network, no real data).
const ME = "dev-me", SAM = "dev-sam";
const pic = (a: string, b: string, h = 420) =>
  `data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="320" height="${h}"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><rect width="100%" height="100%" fill="url(#g)"/><circle cx="230" cy="110" r="60" fill="#fff" fill-opacity=".25"/></svg>`)}`;

const PHOTOS: HeartItem[] = [
  { kind: "photo", title: "Long table under string lights", imageUrl: pic("#E8C9A0", "#8A5F12", 460), credit: "Photo by a photographer on Unsplash" },
  { kind: "photo", title: "Dusty blue bouquet", imageUrl: pic("#DCE3FA", "#3550C4", 380), credit: "Photo by a photographer on Unsplash" },
  { kind: "photo", title: "Barn doors at dusk", imageUrl: pic("#F3D9CF", "#B5523B", 420), credit: "Photo by a photographer on Unsplash" },
  { kind: "photo", title: "Sage and cream place setting", imageUrl: pic("#E2EDE4", "#4F7A5C", 360), credit: "Photo by a photographer on Unsplash" },
];

const at = (d: number) => new Date(Date.UTC(2026, 11, d, 15)).toISOString();
const SEED: Record<string, { userId: string; at: string }[]> = {
  [matchKeyOf(PHOTOS[0])]: [{ userId: ME, at: at(2) }, { userId: SAM, at: at(4) }],
  [matchKeyOf(PHOTOS[1])]: [{ userId: SAM, at: at(3) }],
  [matchKeyOf(PHOTOS[3])]: [{ userId: ME, at: at(5) }],
  "palette:#2f3e46,#84a98c,#cad2c5,#f6f1e9": [{ userId: SAM, at: at(1) }, { userId: ME, at: at(5) }],
  "place:dev-barn": [{ userId: ME, at: at(1) }, { userId: SAM, at: at(6) }],
  "note:signature drink: lavender lemonade": [{ userId: SAM, at: at(5) }],
};

const ROWS: Omit<SavedItem, "state" | "matchedAt">[] = [
  { id: "1", kind: "photo", title: PHOTOS[0].title, image_url: PHOTOS[0].imageUrl!, credit: PHOTOS[0].credit!, source_url: null, place_id: null, category_key: "venue", note: null, match_key: matchKeyOf(PHOTOS[0]), payload: null },
  { id: "2", kind: "note", title: "Palette: Sage and slate", image_url: null, credit: null, source_url: null, place_id: null, category_key: null, note: null, match_key: "palette:#2f3e46,#84a98c,#cad2c5,#f6f1e9", payload: { type: "palette", colors: ["#2f3e46", "#84a98c", "#cad2c5", "#f6f1e9"] } },
  { id: "3", kind: "place", title: "The Hay Loft at Cedar Hill", image_url: null, credit: null, source_url: null, place_id: "dev-barn", category_key: "venue", note: null, match_key: "place:dev-barn", payload: null },
  { id: "4", kind: "photo", title: PHOTOS[1].title, image_url: PHOTOS[1].imageUrl!, credit: PHOTOS[1].credit!, source_url: null, place_id: null, category_key: "flowers", note: null, match_key: matchKeyOf(PHOTOS[1]), payload: null },
  { id: "5", kind: "note", title: "Signature drink: Lavender lemonade", image_url: null, credit: null, source_url: null, place_id: null, category_key: "catering", note: "Lavender syrup, lemon, sparkling water", match_key: "note:signature drink: lavender lemonade", payload: null },
  { id: "6", kind: "photo", title: PHOTOS[3].title, image_url: PHOTOS[3].imageUrl!, credit: PHOTOS[3].credit!, source_url: null, place_id: null, category_key: "decor", note: null, match_key: matchKeyOf(PHOTOS[3]), payload: null },
];

export function DevHearts() {
  const [store, setStore] = useState(SEED);
  const data: HeartsData = {
    me: ME,
    partners: [{ userId: ME, name: "You", me: true }, { userId: SAM, name: "Sam", me: false }],
    items: Object.entries(store).map(([key, hearts], i) => ({ id: String(i), key, hearts })),
  };
  // Stand-in for the server action: same answer shape, nothing saved.
  const act = async (input: unknown) => {
    const { item, on } = input as { item: HeartItem; on: boolean };
    const key = matchKeyOf(item);
    await new Promise((r) => setTimeout(r, 250));
    const before = store[key] ?? [];
    const hearts = on ? [...before.filter((h) => h.userId !== ME), { userId: ME, at: new Date().toISOString() }] : before.filter((h) => h.userId !== ME);
    setStore((s) => ({ ...s, [key]: hearts }));
    return { ok: true as const, data: { id: key, hearts, matched: on && hearts.some((h) => h.userId === SAM) } };
  };
  const items: SavedItem[] = ROWS.map((r) => {
    const hs = store[r.match_key!] ?? [];
    const sorted = [...hs].sort((a, b) => a.at.localeCompare(b.at));
    return { ...r, state: heartState(hs, ME), matchedAt: hs.length >= 2 ? sorted[1].at : null };
  });
  const matches = items.filter((i) => i.state === "both");
  return (
    <HeartsProvider weddingId="dev" data={data} act={act}>
      <main className="mx-auto max-w-3xl px-4 py-6">
        <h1 className="mb-1 font-display text-3xl">Saved</h1>
        <p className="mb-6 text-text-muted">Everything either of you loved. You see Sam&apos;s hearts and Sam sees yours.</p>
        <BothShelf items={matches} base="/dev" partnerName="Sam" />
        <nav className="-mx-4 mb-4 flex gap-2 overflow-x-auto px-4 pb-1" aria-label="Filter">
          <span className="chip chip-toggle chip-success shrink-0">Everything</span>
          <span className="chip chip-toggle shrink-0">You loved <span className="opacity-70">4</span></span>
          <span className="chip chip-toggle shrink-0">Sam loved <span className="opacity-70">5</span></span>
          <span className="chip chip-toggle inline-flex shrink-0 items-center gap-1.5"><TwoHearts size={15} className="text-[var(--accent)]" /> Both <span className="opacity-70">{matches.length}</span></span>
        </nav>
        <h2 className="h-section mb-3">Everything else</h2>
        <ul className="columns-2 gap-3 sm:columns-3">
          {items.filter((i) => i.state !== "both").map((i) => <SavedCard key={i.id} i={i} base="/dev" canHeart />)}
        </ul>

        <h2 className="h-section mt-10 mb-3">Ideas (tap to love)</h2>
        <ul id="ideas" className="columns-2 gap-3 sm:columns-3">
          {PHOTOS.map((ph) => (
            <li key={ph.title} className="relative mb-3 break-inside-avoid overflow-hidden rounded-[var(--radius-md)]">
              {/* eslint-disable-next-line @next/next/no-img-element -- drawn here */}
              <img src={ph.imageUrl} alt={ph.title} className="block w-full" />
              <div className="absolute top-2 right-2"><HeartButton compact item={ph} /></div>
            </li>
          ))}
        </ul>
        <div id="place" className="card card-pad mt-6 flex flex-col gap-3">
          <p className="font-medium">The Hay Loft at Cedar Hill</p>
          <HeartButton item={{ kind: "place", title: "Old Mill Florist", placeId: "dev-florist" }} />
          <HeartButton item={{ kind: "note", title: "Signature drink: Lavender lemonade" }} />
        </div>
      </main>
    </HeartsProvider>
  );
}
