import "server-only";
import { getText } from "./http";
import { BLOGS, mergePosts, parseFeed, type Post } from "./rss";

/** Read every blog feed (cached 3 hours, polite) and merge. Blogs that fail just drop out. */
export async function latestPosts(styleKey?: string): Promise<Post[]> {
  const blogs = styleKey ? [...BLOGS].sort((a, b) => Number(b.tags.includes(styleKey)) - Number(a.tags.includes(styleKey))) : BLOGS;
  const lists = await Promise.all(blogs.map(async (b) => {
    const xml = await getText(b.feed, { revalidate: 10800, headers: { Accept: "application/rss+xml, application/atom+xml, application/xml;q=0.9, */*;q=0.5" } });
    return xml ? parseFeed(xml, b) : [];
  }));
  return mergePosts(lists);
}
