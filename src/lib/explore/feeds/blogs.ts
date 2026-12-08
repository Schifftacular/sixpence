import "server-only";
import { readFile } from "node:fs/promises";
import { cache } from "react";
import { getText } from "./http";
import { BLOGS, fresh, isAdvice, isRealWedding, isTrend, matchesStyle, mergePosts, parseFeed, inTopic, type Post } from "./rss";

/** Every blog's recent posts, one list per blog (feeds cached 3 hours, polite). Blogs that fail just drop out. */
const allFeeds = cache(async (): Promise<Post[][]> => {
  const now = Date.now();
  return Promise.all(BLOGS.map(async (b) => {
    // Development only: read saved copies of the feeds (for previews where the network is closed).
    const fixtures = process.env.NODE_ENV !== "production" ? process.env.RSS_FIXTURE_DIR : undefined;
    const xml = fixtures ? await readFile(`${fixtures}/${b.key}.xml`, "utf8").catch(() => null) : await getText(b.feed, { revalidate: 10800, headers: { Accept: "application/rss+xml, application/atom+xml, application/xml;q=0.9, */*;q=0.5" } });
    return xml ? parseFeed(xml, b).filter((p) => fresh(p, now)) : [];
  }));
});

const pick = async (keep: (p: Post) => boolean, perBlog: number, max: number) =>
  mergePosts((await allFeeds()).map((l) => l.filter(keep)), perBlog, max);

/** Real weddings, newest first. With a style, the posts that match it come first. */
export async function latestPosts(styleKey?: string): Promise<Post[]> {
  const posts = await pick(isRealWedding, 4, 40);
  if (!styleKey) return posts;
  return [...posts.filter((p) => matchesStyle(p, styleKey)), ...posts.filter((p) => !matchesStyle(p, styleKey))];
}

/** Stories that match a style (real weddings and inspiration), for the Ideas page. */
export async function styleIdeas(styleKey: string, max = 6): Promise<Post[]> {
  return pick((p) => !isAdvice(p) && matchesStyle(p, styleKey), 2, max);
}

/** Planning advice from the blogs, optionally on one topic. */
export async function advicePosts(topic?: string, max = 30): Promise<Post[]> {
  return pick((p) => isAdvice(p) && (!topic || inTopic(p, topic)), topic ? 4 : 3, max);
}

/** Posts about trends, for the Trends shelf. */
export async function trendPosts(max = 8): Promise<Post[]> {
  return pick(isTrend, 2, max);
}

/** Song-list articles (first dance, processional, playlists), for the Music shelf. */
export async function musicPosts(max = 6): Promise<Post[]> {
  const re = /\bsongs?\b|playlist|first dance|processional|recessional|\bmusic\b/i;
  return pick((p) => !isRealWedding(p) && (re.test(p.title) || p.categories.some((c) => /playlist|music|songs/i.test(c))), 2, max);
}
