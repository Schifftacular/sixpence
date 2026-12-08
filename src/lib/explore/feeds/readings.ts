import "server-only";
import { getJson } from "./http";

// Ceremony readings from PoetryDB (public-domain poems; database CC BY 4.0, credit required).
export type Poem = { title: string; author: string; lines: string[] };
export const POETRYDB_CREDIT = "Poetry data from PoetryDB (poetrydb.org), licensed under CC BY 4.0";

// Picked by us; looked up by author + a line so a title mismatch doesn't break it.
export const READINGS: { author: string; line: string }[] = [
  { author: "William Shakespeare", line: "marriage of true minds" },
  { author: "Elizabeth Barrett Browning", line: "How do I love thee" },
  { author: "Anne Bradstreet", line: "If ever two were one" },
  { author: "Christina Rossetti", line: "My heart is like a singing bird" },
  { author: "Percy Bysshe Shelley", line: "The fountains mingle with the river" },
  { author: "Emily Dickinson", line: "Wild nights" },
  { author: "George Gordon, Lord Byron", line: "She walks in beauty" },
];

type R = { title: string; author: string; lines: string[] }[] | { status: number };

async function lookup(path: string): Promise<Poem[]> {
  const json = await getJson<R>(`https://poetrydb.org/${path}`, { revalidate: 2592000 });
  return Array.isArray(json) ? json.map((p) => ({ title: p.title, author: p.author, lines: p.lines })) : [];
}

export async function curatedReadings(): Promise<Poem[]> {
  const found = await Promise.all(READINGS.map(async (r) => {
    const short = r.author.split(",")[0].split(" ").pop()!;
    const hits = await lookup(`author,lines/${encodeURIComponent(short)};${encodeURIComponent(r.line)}`);
    return hits[0] ?? null;
  }));
  return found.filter((p): p is Poem => !!p && p.lines.length <= 60);
}

/** Poems with a word in them, shortest first (readings should take under two minutes). */
export async function searchReadings(word: string): Promise<Poem[]> {
  const w = word.trim();
  if (!w || w.length > 40) return [];
  const hits = await lookup(`lines,poemcount/${encodeURIComponent(w)};40`);
  return hits.filter((p) => p.lines.length >= 4 && p.lines.length <= 40).sort((a, b) => a.lines.length - b.lines.length).slice(0, 10);
}
