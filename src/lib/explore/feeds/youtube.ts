import "server-only";
import { getJson } from "./http";

// Curated video shelves from the YouTube Data API. Only ~100 searches/day on the free quota,
// so each shelf query is cached for a day (also inside the 30-day storage rule). Videos marked
// "made for kids" are dropped rather than embedded. Null without YOUTUBE_API_KEY.
export const VIDEO_SHELVES: { key: string; name: string; query: string }[] = [
  { key: "first-dance", name: "First dance lessons", query: "easy wedding first dance tutorial" },
  { key: "diy", name: "DIY decor", query: "diy wedding centerpieces budget" },
  { key: "florals", name: "Flowers how-to", query: "diy wedding bouquet tutorial" },
  { key: "films", name: "Real wedding films", query: "wedding highlight film" },
  { key: "speeches", name: "Toasts and speeches", query: "how to give a wedding toast" },
];

export type Video = { id: string; title: string; channel: string; thumb: string };

export async function videos(query: string, max = 8): Promise<Video[] | null> {
  const key = process.env.YOUTUBE_API_KEY;
  if (!key) return null;
  type S = { items?: { id: { videoId?: string }; snippet: { title: string; channelTitle: string; thumbnails: { medium?: { url: string } } } }[] };
  const s = await getJson<S>(`https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&videoEmbeddable=true&safeSearch=strict&maxResults=${max + 4}&q=${encodeURIComponent(query)}&key=${key}`);
  const items = (s?.items ?? []).filter((i) => i.id.videoId);
  if (!items.length) return [];
  type V = { items?: { id: string; status?: { madeForKids?: boolean; embeddable?: boolean } }[] };
  const st = await getJson<V>(`https://www.googleapis.com/youtube/v3/videos?part=status&id=${items.map((i) => i.id.videoId).join(",")}&key=${key}`);
  const ok = new Set((st?.items ?? []).filter((v) => !v.status?.madeForKids && v.status?.embeddable !== false).map((v) => v.id));
  return items.filter((i) => ok.has(i.id.videoId!)).slice(0, max).map((i) => ({
    id: i.id.videoId!, title: i.snippet.title.replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, "&"), channel: i.snippet.channelTitle, thumb: i.snippet.thumbnails.medium?.url ?? `https://i.ytimg.com/vi/${i.id.videoId}/mqdefault.jpg`,
  }));
}
