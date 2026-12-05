import "server-only";
import { getJson, USER_AGENT } from "./http";

// Song ideas. Lists are ours; MusicBrainz (CC0 metadata) powers search; Deezer gives 30-second
// previews (streamed only, never stored). Apple Music and Spotify get plain search links, no API.
export type Song = { title: string; artist: string; year?: string };
export type SongList = { key: string; name: string; note: string; songs: Song[] };

export const SONG_LISTS: SongList[] = [
  { key: "first-dance", name: "First dance", note: "Slow enough to sway to, and short is fine: most couples dance for about two minutes.", songs: [
    { title: "At Last", artist: "Etta James" }, { title: "Can't Help Falling in Love", artist: "Elvis Presley" }, { title: "Perfect", artist: "Ed Sheeran" },
    { title: "Make You Feel My Love", artist: "Adele" }, { title: "La Vie en rose", artist: "Louis Armstrong" }, { title: "Lucky", artist: "Jason Mraz" },
    { title: "Unchained Melody", artist: "The Righteous Brothers" }, { title: "Bloom", artist: "The Paper Kites" },
  ] },
  { key: "processional", name: "Walking down the aisle", note: "Pick one for the wedding party and a second for your own entrance.", songs: [
    { title: "Canon in D", artist: "Johann Pachelbel" }, { title: "A Thousand Years", artist: "Christina Perri" }, { title: "Here Comes the Sun", artist: "The Beatles" },
    { title: "Clair de lune", artist: "Claude Debussy" }, { title: "Marry Me", artist: "Train" }, { title: "Bridal Chorus", artist: "Richard Wagner" },
  ] },
  { key: "recessional", name: "Walking back up the aisle", note: "Something joyful and fast. This is the start of the party.", songs: [
    { title: "Signed, Sealed, Delivered I'm Yours", artist: "Stevie Wonder" }, { title: "You Make My Dreams", artist: "Daryl Hall & John Oates" },
    { title: "Home", artist: "Edward Sharpe & The Magnetic Zeros" }, { title: "Wedding March", artist: "Felix Mendelssohn" }, { title: "Best Day of My Life", artist: "American Authors" },
  ] },
  { key: "parents", name: "Parent dances", note: "Many couples now do one shared dance with both families instead of two.", songs: [
    { title: "My Girl", artist: "The Temptations" }, { title: "What a Wonderful World", artist: "Louis Armstrong" }, { title: "Isn't She Lovely", artist: "Stevie Wonder" },
    { title: "Forever Young", artist: "Rod Stewart" }, { title: "Simple Man", artist: "Lynyrd Skynyrd" },
  ] },
  { key: "dance-floor", name: "Get everyone dancing", note: "Songs every generation knows. Give your DJ a short must-play list and a do-not-play list.", songs: [
    { title: "September", artist: "Earth, Wind & Fire" }, { title: "Shout", artist: "The Isley Brothers" }, { title: "Uptown Funk", artist: "Mark Ronson" },
    { title: "Dancing Queen", artist: "ABBA" }, { title: "I Wanna Dance with Somebody", artist: "Whitney Houston" }, { title: "Mr. Brightside", artist: "The Killers" },
  ] },
];

export type Preview = { preview: string | null; link: string | null; cover: string | null };

/** 30-second Deezer preview for a song, or nulls. Cached a week. */
export async function deezerPreview(s: Song): Promise<Preview> {
  type R = { data?: { preview?: string; link?: string; album?: { cover_medium?: string } }[] };
  const q = `artist:"${s.artist}" track:"${s.title}"`;
  const json = await getJson<R>(`https://api.deezer.com/search?q=${encodeURIComponent(q)}&limit=1`, { revalidate: 604800 });
  const hit = json?.data?.[0];
  return { preview: hit?.preview || null, link: hit?.link || null, cover: hit?.album?.cover_medium || null };
}

/** MusicBrainz recording search. One request per search (their limit is ~1/s per IP), cached a day. */
export async function searchSongs(query: string): Promise<Song[]> {
  if (!query.trim()) return [];
  type R = { recordings?: { title: string; "first-release-date"?: string; "artist-credit"?: { name: string; joinphrase?: string }[]; score?: number }[] };
  const json = await getJson<R>(`https://musicbrainz.org/ws/2/recording?query=${encodeURIComponent(query)}&limit=15&fmt=json`, { headers: { "User-Agent": USER_AGENT, Accept: "application/json" } });
  const seen = new Set<string>();
  const out: Song[] = [];
  for (const r of json?.recordings ?? []) {
    const artist = (r["artist-credit"] ?? []).map((a) => a.name + (a.joinphrase ?? "")).join("").trim();
    const k = `${r.title.toLowerCase()}|${artist.toLowerCase()}`;
    if (!artist || seen.has(k)) continue;
    seen.add(k);
    out.push({ title: r.title, artist, year: r["first-release-date"]?.slice(0, 4) });
    if (out.length >= 8) break;
  }
  return out;
}

export function listenLinks(s: Song) {
  const q = encodeURIComponent(`${s.title} ${s.artist}`);
  return { apple: `https://music.apple.com/us/search?term=${q}`, spotify: `https://open.spotify.com/search/${q}`, youtube: `https://www.youtube.com/results?search_query=${q}` };
}
