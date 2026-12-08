import { describe, expect, it } from "vitest";
import { extractPalette } from "../explore/color";
import { parseEmbed } from "../explore/feeds/embeds";
import { commonsLicenseOk, licenseName } from "../explore/feeds/licenses";
import { ADVICE_TOPICS, decode, fresh, inTopic, isAdvice, isRealWedding, isTrend, matchesStyle, mergePosts, OLD_GUIDE_TOPIC, parseFeed, type Post } from "../explore/feeds/rss";
import { seasonOf } from "../explore/feeds/season";
import { interleave } from "../explore/feeds/types";

describe("parseEmbed", () => {
  const ok = (u: string) => { const e = parseEmbed(u); if ("error" in e) throw new Error(e.error); return e; };
  it("handles YouTube watch, short and shorts links", () => {
    expect(ok("https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=10").src).toBe("https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ");
    expect(ok("https://youtu.be/dQw4w9WgXcQ?si=abc").url).toBe("https://www.youtube.com/watch?v=dQw4w9WgXcQ");
    expect(ok("https://youtube.com/shorts/dQw4w9WgXcQ").aspect).toBe("portrait");
  });
  it("handles Instagram posts and reels, dropping tracking params", () => {
    expect(ok("https://www.instagram.com/p/C1a2B3c4D5e/?igsh=xyz").src).toBe("https://www.instagram.com/p/C1a2B3c4D5e/embed/");
    expect(ok("https://instagram.com/reel/C9x8Y7z6/").label).toBe("Instagram reel");
  });
  it("handles TikTok full links and rejects short links", () => {
    expect(ok("https://www.tiktok.com/@someone/video/7234567890123456789?lang=en").src).toBe("https://www.tiktok.com/player/v1/7234567890123456789");
    expect("error" in parseEmbed("https://vm.tiktok.com/ZMabc/")).toBe(true);
  });
  it("handles Pinterest pins and boards on any country domain", () => {
    expect(ok("https://www.pinterest.com/pin/123456789012345678/").src).toBe("https://assets.pinterest.com/ext/embed.html?id=123456789012345678");
    const b = ok("https://www.pinterest.co.uk/somebody/fall-wedding-ideas/");
    expect(b.provider).toBe("pinterest-board");
    expect(b.src).toBeNull();
    expect("error" in parseEmbed("https://pin.it/abc")).toBe(true);
  });
  it("handles Facebook posts and rejects unknown sites", () => {
    expect(ok("https://www.facebook.com/somepage/posts/12345").src).toContain("plugins/post.php?href=");
    expect("error" in parseEmbed("https://example.com/idea")).toBe(true);
    expect("error" in parseEmbed("not a link")).toBe(true);
    expect("error" in parseEmbed("javascript:alert(1)")).toBe(true);
  });
});

describe("blog feeds", () => {
  const rss = `<?xml version="1.0"?><rss><channel><title>Blog</title>
    <item><title><![CDATA[A Fall Barn Wedding &amp; Picnic]]></title><link>https://blog.example/fall-barn</link><pubDate>Tue, 01 Dec 2026 10:00:00 +0000</pubDate>
      <description><![CDATA[<img src="x.jpg"> Long excerpt we must not show]]></description></item>
    <item><title>Second &#8211; Post</title><link>https://blog.example/second</link></item>
    <item><title>No link</title></item>
  </channel></rss>`;
  it("keeps only headline, link and date", () => {
    const posts = parseFeed(rss, { name: "Blog", key: "b" });
    expect(posts).toHaveLength(2);
    expect(posts[0]).toEqual({ blog: "Blog", blogKey: "b", title: "A Fall Barn Wedding & Picnic", link: "https://blog.example/fall-barn", date: "2026-12-01T10:00:00.000Z", categories: [] });
    expect(posts[1].title).toBe("Second – Post");
    expect(JSON.stringify(posts)).not.toContain("excerpt");
  });
  it("reads Atom feeds", () => {
    const atom = `<feed><entry><title>Atom post</title><link rel="alternate" href="https://a.example/p"/><published>2026-11-30T08:00:00Z</published></entry></feed>`;
    expect(parseFeed(atom, { name: "A", key: "a" })[0]).toMatchObject({ title: "Atom post", link: "https://a.example/p" });
  });
  it("caps each blog and sorts newest first", () => {
    const mk = (blog: string, n: number) => Array.from({ length: n }, (_, i) => ({ blog, blogKey: blog, title: `${blog}${i}`, link: `https://${blog}/${i}`, categories: [], date: `2026-11-${String(10 + i).padStart(2, "0")}T00:00:00.000Z` }));
    const merged = mergePosts([mk("x", 10), mk("y", 2)], 3);
    expect(merged.filter((p) => p.blog === "x")).toHaveLength(3);
    expect(merged[0].date! >= merged[1].date!).toBe(true);
  });
  it("reads the blog's own category tags", () => {
    const xml = `<rss><channel><item><title>Garden party</title><link>https://b.example/g</link><category><![CDATA[Real Weddings]]></category><category>Garden</category></item></channel></rss>`;
    expect(parseFeed(xml, { name: "B", key: "b" })[0].categories).toEqual(["Real Weddings", "Garden"]);
  });
  it("decodes entities and strips tags", () => {
    expect(decode("<b>Rose</b> &amp; Vine &rsquo;26")).toBe("Rose & Vine ’26");
  });
});

describe("sorting blog posts onto shelves", () => {
  const post = (title: string, categories: string[] = [], date: string | null = "2026-12-01T00:00:00.000Z"): Post => ({ blog: "B", blogKey: "b", title, link: "https://b.example/x", date, categories });
  it("tells real weddings from advice", () => {
    const real = post("A Whimsical Wisteria Garden Wedding in Dallas", ["Real Weddings"]);
    const howTo = post("How to Build a Wedding Outfit Around a Piece You Already Love", ["Wedding Planning Advice"]);
    expect(isRealWedding(real)).toBe(true);
    expect(isAdvice(real)).toBe(false);
    expect(isAdvice(howTo)).toBe(true);
    expect(isAdvice(post("The Best Gifts for Travelers", ["Gift Guides", "Shopping Guides"]))).toBe(false);
  });
  it("matches styles and topics from the headline and tags only", () => {
    expect(matchesStyle(post("A Whimsical Wisteria Garden Wedding"), "garden")).toBe(true);
    expect(matchesStyle(post("Castle wedding in Scotland"), "boho")).toBe(false);
    expect(inTopic(post("The Wedding Budget & Free Budgeting Spreadsheet", ["Advice"]), "budget")).toBe(true);
    expect(isTrend(post("5 Design Trends Shaping Modern Engagement Rings"))).toBe(true);
    expect(isTrend(post("Six Wedding Sales Worth Shopping", ["Trending"]))).toBe(false);
  });
  it("drops posts from feeds that stopped updating", () => {
    const now = Date.parse("2026-12-08T00:00:00Z");
    expect(fresh(post("Old", [], "2022-04-21T11:30:00.000Z"), now)).toBe(false);
    expect(fresh(post("New"), now)).toBe(true);
  });
  it("keeps every old guide link pointing at a real topic", () => {
    const keys = new Set(ADVICE_TOPICS.map((t) => t.key));
    for (const t of Object.values(OLD_GUIDE_TOPIC)) expect(keys.has(t)).toBe(true);
  });
});

describe("licenses", () => {
  it("accepts only commercial-safe Commons licenses", () => {
    expect(commonsLicenseOk("CC BY-SA 4.0")).toBe(true);
    expect(commonsLicenseOk("CC0")).toBe(true);
    expect(commonsLicenseOk("Public domain")).toBe(true);
    expect(commonsLicenseOk("CC BY-NC 2.0")).toBe(false);
    expect(commonsLicenseOk("GFDL")).toBe(false);
  });
  it("names Openverse licenses", () => {
    expect(licenseName("by-sa", "2.0")).toBe("CC BY-SA 2.0");
    expect(licenseName("pdm")).toBe("Public domain");
  });
});

describe("helpers", () => {
  it("interleaves sources", () => expect(interleave<string | number>([1, 2, 3], ["a"])).toEqual([1, "a", 2, 3]));
  it("finds the season", () => {
    expect(seasonOf("2027-10-02")).toBe("fall");
    expect(seasonOf("2027-01-15")).toBe("winter");
    expect(seasonOf(null)).toBeNull();
  });
  it("extracts distinct colors", () => {
    const px: number[] = [];
    for (let i = 0; i < 60; i++) px.push(200, 30, 30, 255);
    for (let i = 0; i < 40; i++) px.push(20, 40, 200, 255);
    const c = extractPalette(px, 5);
    expect(c[0]).toBe("#c81e1e");
    expect(c).toHaveLength(2);
  });
});
