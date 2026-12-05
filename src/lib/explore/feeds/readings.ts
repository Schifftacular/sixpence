import "server-only";
import { getJson } from "./http";

// Ceremony readings from PoetryDB (public-domain poems; database CC BY 4.0, credit required).
export type Poem = { title: string; author: string; lines: string[] };
export const POETRYDB_CREDIT = "Poetry data from PoetryDB (poetrydb.org), licensed under CC BY 4.0";

// Picked by us; looked up by author + a line so a title mismatch doesn't break it.
export const READINGS: { author: string; line: string; why: string }[] = [
  { author: "William Shakespeare", line: "marriage of true minds", why: "The classic on love that doesn't change." },
  { author: "Elizabeth Barrett Browning", line: "How do I love thee", why: "Short, warm and easy to read aloud." },
  { author: "Anne Bradstreet", line: "If ever two were one", why: "Written by a wife to her husband in 1678." },
  { author: "Christina Rossetti", line: "My heart is like a singing bird", why: "Pure joy; good for a spring or garden wedding." },
  { author: "Percy Bysshe Shelley", line: "The fountains mingle with the river", why: "Playful, with a nature theme." },
  { author: "Emily Dickinson", line: "Wild nights", why: "Very short, for a couple who wants something unexpected." },
  { author: "George Gordon, Lord Byron", line: "She walks in beauty", why: "Romantic and familiar to many guests." },
];

type R = { title: string; author: string; lines: string[] }[] | { status: number };

async function lookup(path: string): Promise<Poem[]> {
  const json = await getJson<R>(`https://poetrydb.org/${path}`, { revalidate: 2592000 });
  return Array.isArray(json) ? json.map((p) => ({ title: p.title, author: p.author, lines: p.lines })) : [];
}

export async function curatedReadings(): Promise<(Poem & { why: string })[]> {
  const found = await Promise.all(READINGS.map(async (r) => {
    const short = r.author.split(",")[0].split(" ").pop()!;
    const hits = await lookup(`author,lines/${encodeURIComponent(short)};${encodeURIComponent(r.line)}`);
    return hits[0] ? { ...hits[0], why: r.why } : null;
  }));
  return found.filter((p): p is Poem & { why: string } => !!p && p.lines.length <= 60);
}

/** Poems with a word in them, shortest first (readings should take under two minutes). */
export async function searchReadings(word: string): Promise<Poem[]> {
  const w = word.trim();
  if (!w || w.length > 40) return [];
  const hits = await lookup(`lines,poemcount/${encodeURIComponent(w)};40`);
  return hits.filter((p) => p.lines.length >= 4 && p.lines.length <= 40).sort((a, b) => a.lines.length - b.lines.length).slice(0, 10);
}
