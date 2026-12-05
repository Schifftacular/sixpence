// Real-wedding blogs, read from their public RSS/Atom feeds.
// An RSS feed is not a license to republish (ThriveAP v. ACI, 11th Cir. 2021), so we keep only
// the headline, blog name, date and link. No images, no excerpts, unless a blog gives written permission.
export type Blog = { key: string; name: string; feed: string; site: string; tags: string[] };

export const BLOGS: Blog[] = [
  { key: "gws", name: "Green Wedding Shoes", feed: "https://greenweddingshoes.com/feed/", site: "https://greenweddingshoes.com", tags: ["boho", "garden"] },
  { key: "junebug", name: "Junebug Weddings", feed: "https://junebugweddings.com/wedding-blog/feed/", site: "https://junebugweddings.com", tags: ["mountain", "modern"] },
  { key: "100lc", name: "100 Layer Cake", feed: "https://www.100layercake.com/blog/feed/", site: "https://www.100layercake.com", tags: ["modern", "boho"] },
  { key: "smp", name: "Style Me Pretty", feed: "https://feeds.feedburner.com/typepad/style_me_pretty", site: "https://www.stylemepretty.com", tags: ["classic", "garden"] },
  { key: "offbeat", name: "Offbeat Wed", feed: "https://offbeatwed.com/feed/", site: "https://offbeatwed.com", tags: ["modern", "boho"] },
  { key: "rnrb", name: "Rock n Roll Bride", feed: "https://feeds.feedburner.com/rocknrollbride/index", site: "https://www.rocknrollbride.com", tags: ["modern"] },
  { key: "chicks", name: "Wedding Chicks", feed: "https://www.weddingchicks.com/feed/rss/", site: "https://www.weddingchicks.com", tags: ["rustic", "classic"] },
  { key: "ead", name: "Elizabeth Anne Designs", feed: "https://elizabethannedesigns.com/feed/", site: "https://elizabethannedesigns.com", tags: ["classic", "garden"] },
  { key: "southern", name: "Southern Bride", feed: "https://www.southernbride.com/feed/", site: "https://www.southernbride.com", tags: ["classic", "rustic"] },
  { key: "intimate", name: "Intimate Weddings", feed: "https://www.intimateweddings.com/feed/", site: "https://www.intimateweddings.com", tags: ["garden", "rustic"] },
  { key: "emmaline", name: "Emmaline Bride", feed: "https://emmalinebride.com/feed/", site: "https://emmalinebride.com", tags: ["rustic", "boho"] },
  { key: "vintage", name: "Chic Vintage Brides", feed: "https://chicvintagebrides.com/feed/", site: "https://chicvintagebrides.com", tags: ["classic"] },
  { key: "belle", name: "Belle the Magazine", feed: "https://bellethemagazine.com/feed", site: "https://bellethemagazine.com", tags: ["classic", "modern"] },
  { key: "weddingbee", name: "Weddingbee", feed: "https://www.weddingbee.com/feed/", site: "https://www.weddingbee.com", tags: ["rustic", "classic"] },
  { key: "apw", name: "A Practical Wedding", feed: "https://apracticalwedding.com/feed/", site: "https://apracticalwedding.com", tags: ["modern", "rustic"] },
  { key: "equallywed", name: "Equally Wed", feed: "https://equallywed.com/feed/", site: "https://equallywed.com", tags: ["modern", "classic"] },
  { key: "munaluchi", name: "Munaluchi Bride", feed: "https://munaluchibridal.com/feed/", site: "https://munaluchibridal.com", tags: ["classic", "modern"] },
];

export type Post = { blog: string; blogKey: string; title: string; link: string; date: string | null };

const ENT: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", hellip: "…", rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“", ndash: "–", mdash: "—" };
export function decode(s: string): string {
  return s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/<[^>]*>/g, "")
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&([a-z]+);/gi, (m, n) => ENT[n.toLowerCase()] ?? m)
    .replace(/\s+/g, " ")
    .trim();
}

function tag(block: string, name: string): string | null {
  const m = block.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, "i"));
  return m ? m[1] : null;
}

/** Parse RSS 2.0 or Atom into headline + link + date. Ignores descriptions and images on purpose. */
export function parseFeed(xml: string, blog: Pick<Blog, "name" | "key">, max = 10): Post[] {
  const out: Post[] = [];
  const blocks = xml.match(/<item[\s>][\s\S]*?<\/item>/gi) ?? xml.match(/<entry[\s>][\s\S]*?<\/entry>/gi) ?? [];
  for (const b of blocks.slice(0, max)) {
    const title = decode(tag(b, "title") ?? "");
    let link = decode(tag(b, "link") ?? "");
    if (!link) link = b.match(/<link[^>]*rel=["']alternate["'][^>]*href=["']([^"']+)["']/i)?.[1] ?? b.match(/<link[^>]*href=["']([^"']+)["']/i)?.[1] ?? "";
    const rawDate = decode(tag(b, "pubDate") ?? tag(b, "published") ?? tag(b, "updated") ?? tag(b, "dc:date") ?? "");
    const t = Date.parse(rawDate);
    if (!title || !/^https?:\/\//.test(link)) continue;
    out.push({ blog: blog.name, blogKey: blog.key, title, link, date: Number.isNaN(t) ? null : new Date(t).toISOString() });
  }
  return out;
}

/** Newest first, at most `perBlog` from any one blog so a prolific blog can't crowd out the rest. */
export function mergePosts(lists: Post[][], perBlog = 4, max = 40): Post[] {
  return lists
    .flatMap((l) => l.slice(0, perBlog))
    .sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""))
    .slice(0, max);
}
