import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { PostList } from "@/components/ideas/idea-bits";
import { advicePosts, latestPosts, musicPosts, styleIdeas, trendPosts } from "@/lib/explore/feeds/blogs";
import { ADVICE_TOPICS } from "@/lib/explore/feeds/rss";
import { TREND_SOURCE, TRENDS } from "@/lib/explore/feeds/trends";
import { STYLES } from "@/lib/explore/ideas";

// Development-only preview of the RSS-fed Explore shelves, without a wedding or sign-in.
// Point RSS_FIXTURE_DIR at saved feeds when the network is closed. ?shelf=ideas|advice|trends|music|real
export default function Page({ searchParams }: PageProps<"/dev/explore-feeds">) {
  if (process.env.NODE_ENV === "production") notFound();
  return <Suspense><Preview searchParams={searchParams} /></Suspense>;
}

async function Preview({ searchParams }: { searchParams: PageProps<"/dev/explore-feeds">["searchParams"] }) {
  await connection();
  const sp = await searchParams;
  const shelf = typeof sp.shelf === "string" ? sp.shelf : "ideas";
  const style = STYLES.find((s) => s.key === sp.style) ?? STYLES[0];
  const topic = ADVICE_TOPICS.find((t) => t.key === sp.topic);
  const w = "preview";
  return (
    <main className="mx-auto max-w-5xl px-4 py-6">
      {shelf === "ideas" && (
        <>
          <h1 className="h-page mb-1">Ideas</h1>
          <p className="mb-4 text-text-muted">Inspiration for your style, colors and season, from wedding blogs and photographers.</p>
          <nav className="-mx-4 mb-5 flex gap-2 overflow-x-auto px-4 pb-1">{STYLES.map((s) => <a key={s.key} href={`?shelf=ideas&style=${s.key}`} className={`chip chip-toggle shrink-0 ${s.key === style.key ? "chip-success" : ""}`}>{s.name}</a>)}</nav>
          <h2 className="h-section mb-2">{style.name} weddings from the blogs</h2>
          <PostList posts={await styleIdeas(style.key, 6)} weddingId={w} readOnly grid />
          <p className="mt-2 text-xs text-text-muted">Headlines and links from each blog&apos;s public RSS feed, picked by the blog&apos;s own tags. Read the story, photos and credits on their site.</p>
        </>
      )}
      {shelf === "advice" && (
        <>
          <h1 className="h-page mb-1">Planning advice</h1>
          <p className="mb-4 text-text-muted">The latest how-tos from wedding blogs. Tap one to read it on their site.</p>
          <nav className="-mx-4 mb-4 flex gap-2 overflow-x-auto px-4 pb-1">
            <a href="?shelf=advice" className={`chip chip-toggle shrink-0 ${!topic ? "chip-success" : ""}`}>Everything</a>
            {ADVICE_TOPICS.map((t) => <a key={t.key} href={`?shelf=advice&topic=${t.key}`} className={`chip chip-toggle shrink-0 ${topic?.key === t.key ? "chip-success" : ""}`}>{t.name}</a>)}
          </nav>
          <PostList posts={await advicePosts(topic?.key)} weddingId={w} readOnly />
        </>
      )}
      {shelf === "trends" && (
        <>
          <h1 className="h-page mb-1">Trends</h1>
          <h2 className="h-section mb-1">From the {TREND_SOURCE.name}</h2>
          <p className="mb-3 text-sm text-text-muted">Published {TREND_SOURCE.date}. <a className="underline" href={TREND_SOURCE.url}>Read the full report on Pinterest</a>.</p>
          <ul className="mb-8 grid gap-2 sm:grid-cols-2">{TRENDS.map((t) => <li key={t.key} className="card card-pad"><span className="font-medium">{t.name}</span><span className="block text-xs text-text-muted">See photos</span></li>)}</ul>
          <h2 className="h-section mb-2">Trend stories from wedding blogs</h2>
          <PostList posts={await trendPosts(8)} weddingId={w} readOnly />
        </>
      )}
      {shelf === "music" && (<><h2 className="h-section mb-2">Song lists from wedding blogs</h2><PostList posts={await musicPosts(6)} weddingId={w} readOnly /></>)}
      {shelf === "real" && (<><h1 className="h-page mb-3">Real weddings</h1><PostList posts={await latestPosts(style.key)} weddingId={w} readOnly /></>)}
    </main>
  );
}
