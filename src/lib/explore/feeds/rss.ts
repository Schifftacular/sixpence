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
  { key: "intimate", name: "Intimate Weddings", feed: "https://www.intimateweddings.com/feed/", site: "https://www.intimateweddings.com", tags: ["garden", "rustic"] },
  { key: "emmaline", name: "Emmaline Bride", feed: "https://emmalinebride.com/feed/", site: "https://emmalinebride.com", tags: ["rustic", "boho"] },
  { key: "vintage", name: "Chic Vintage Brides", feed: "https://chicvintagebrides.com/feed/", site: "https://chicvintagebrides.com", tags: ["classic"] },
  { key: "belle", name: "Belle the Magazine", feed: "https://bellethemagazine.com/feed", site: "https://bellethemagazine.com", tags: ["classic", "modern"] },
  { key: "weddingbee", name: "Weddingbee", feed: "https://www.weddingbee.com/feed/", site: "https://www.weddingbee.com", tags: ["rustic", "classic"] },
  { key: "equallywed", name: "Equally Wed", feed: "https://equallywed.com/feed/", site: "https://equallywed.com", tags: ["modern", "classic"] },
  { key: "onefabday", name: "One Fab Day", feed: "https://www.onefabday.com/feed/", site: "https://www.onefabday.com", tags: ["classic", "modern"] },
  { key: "munaluchi", name: "Munaluchi Bride", feed: "https://munaluchibridal.com/feed/", site: "https://munaluchibridal.com", tags: ["classic", "modern"] },
];

// `categories` are the blog's own tags for the post. We use them only to sort posts onto the right
// shelf (real weddings, advice, trends, a style); they are never shown as our words.
export type Post = { blog: string; blogKey: string; title: string; link: string; date: string | null; categories: string[] };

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
export function parseFeed(xml: string, blog: Pick<Blog, "name" | "key">, max = 20): Post[] {
  const out: Post[] = [];
  const blocks = xml.match(/<item[\s>][\s\S]*?<\/item>/gi) ?? xml.match(/<entry[\s>][\s\S]*?<\/entry>/gi) ?? [];
  for (const b of blocks.slice(0, max)) {
    const title = decode(tag(b, "title") ?? "");
    let link = decode(tag(b, "link") ?? "");
    if (!link) link = b.match(/<link[^>]*rel=["']alternate["'][^>]*href=["']([^"']+)["']/i)?.[1] ?? b.match(/<link[^>]*href=["']([^"']+)["']/i)?.[1] ?? "";
    const rawDate = decode(tag(b, "pubDate") ?? tag(b, "published") ?? tag(b, "updated") ?? tag(b, "dc:date") ?? "");
    const t = Date.parse(rawDate);
    if (!title || !/^https?:\/\//.test(link)) continue;
    const categories = [...b.matchAll(/<category(?:\s[^>]*)?>([\s\S]*?)<\/category>/gi)].map((m) => decode(m[1])).filter(Boolean)
      .concat([...b.matchAll(/<category[^>]*term=["']([^"']+)["'][^>]*\/?>/gi)].map((m) => decode(m[1])));
    out.push({ blog: blog.name, blogKey: blog.key, title, link, date: Number.isNaN(t) ? null : new Date(t).toISOString(), categories });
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

// ---- Sorting posts onto shelves. Matching uses the blog's headline and its own tags only. ----

const has = (p: Post, re: RegExp) => re.test(p.title) || p.categories.some((c) => re.test(c));
const tagged = (p: Post, re: RegExp) => p.categories.some((c) => re.test(c));

/** Posts older than this are dropped, so a blog whose feed stopped updating fades out by itself. */
export function fresh(p: Post, now = Date.now(), days = 540): boolean {
  return !p.date || now - Date.parse(p.date) < days * 86400000;
}

export const isRealWedding = (p: Post) => tagged(p, /real (lgbtq\+ )?wedding|elopement|real weddings/i) || /\bwedding (at|in)\b/i.test(p.title);
const ADVICE_TAG = /advice|planning|tips|etiquette|how to|budget|guide|checklist|logistics|plan\b/i;
const ADVICE_TITLE = /^(how to|how much|what to|when to|why |should|do you|tips|\d+ (questions|things|tips|ways|mistakes))|\bquestions to ask\b|\bchecklist\b|\betiquette\b|\bbudget\b|\bguide\b/i;
const NOT_ADVICE = /gift guide|shopping guide|nails?\b|gifts? for|styled (photo)?shoot|editorial|photoshoot/i;
export const isAdvice = (p: Post) => !isRealWedding(p) && !has(p, NOT_ADVICE) && (tagged(p, ADVICE_TAG) || ADVICE_TITLE.test(p.title));
// "Trending" is a popularity tag on many blogs, not a trend, so only a headline or a "Trends" tag counts.
export const isTrend = (p: Post) => (/\btrends?\b/i.test(p.title) || tagged(p, /^(wedding )?trends?$/i)) && !isRealWedding(p);

/** Words that put a post on a style shelf (headline or the blog's own tags). */
export const STYLE_WORDS: Record<string, RegExp> = {
  garden: /garden|botanical|greenhouse|floral|orchard|wisteria|conservatory/i,
  rustic: /rustic|barn|farm|ranch|countryside|cabin|vineyard|winery/i,
  mountain: /mountain|alpine|lodge|glacier|lake|forest|national park|elopement/i,
  modern: /modern|minimal|contemporary|industrial|city hall|urban|loft/i,
  classic: /classic|elegant|timeless|black tie|ballroom|castle|hotel|traditional/i,
  boho: /boho|bohemian|whimsical|desert|pampas|free.?spirit|festival/i,
};
export const matchesStyle = (p: Post, style: string) => !!STYLE_WORDS[style] && has(p, STYLE_WORDS[style]);

/** Advice topics. Old in-house guide slugs map onto these so existing links keep working. */
export const ADVICE_TOPICS: { key: string; name: string; re: RegExp }[] = [
  { key: "budget", name: "Budget", re: /budget|cost|money|price|afford|save|saving|spreadsheet|who pays|deposit/i },
  { key: "guests", name: "Guests", re: /guest|rsvp|plus.?one|invit|seating|kids|family/i },
  { key: "venue", name: "Venues", re: /venue|location|ceremony site/i },
  { key: "vendors", name: "Vendors", re: /vendor|photographer|florist|\bdj\b|band|caterer|catering|planner|hire|book(ing)?\b/i },
  { key: "style", name: "Style and attire", re: /dress|gown|suit|attire|outfit|shoes|veil|hair|makeup|decor|flowers|bouquet/i },
  { key: "etiquette", name: "Etiquette", re: /etiquette|thank.?you|tipping|tip\b|speech|toast|vows/i },
  { key: "timeline", name: "Timeline", re: /timeline|checklist|month|countdown|schedule|week|day.?of/i },
];
export const OLD_GUIDE_TOPIC: Record<string, string> = {
  "first-month": "budget", "venue-questions": "venue", "compare-caterer-quotes": "vendors", "payment-schedules": "budget", "guest-list": "guests", "final-month": "timeline",
};
export const inTopic = (p: Post, topic: string) => { const t = ADVICE_TOPICS.find((x) => x.key === topic); return !!t && has(p, t.re); };
