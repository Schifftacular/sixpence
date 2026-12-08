import { Search } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { AddLink } from "@/components/boards/board-forms";
import { IdeasHeader, PhotoGrid, PostList, Unavailable } from "@/components/ideas/idea-bits";
import { Loading } from "@/components/shell/page-bits";
import { styleIdeas } from "@/lib/explore/feeds/blogs";
import { commons, openverse } from "@/lib/explore/feeds/open";
import { seasonOf } from "@/lib/explore/feeds/season";
import { pexels, unsplash } from "@/lib/explore/feeds/stock";
import { interleave, type IdeaPhoto } from "@/lib/explore/feeds/types";
import { paletteQuery } from "@/lib/explore/color";
import { STYLES } from "@/lib/explore/ideas";
import { createClient } from "@/lib/supabase/server";
import { loadWedding } from "@/lib/wedding";

// Ideas: inspiration tied to the couple's style, colors and season. Nothing here is written by us:
// photos are hotlinked from licensed sources with their credit, stories are headlines and links from
// wedding blogs' public RSS feeds. Nothing is ranked for money.
export default function IdeasPage({ params, searchParams }: PageProps<"/w/[weddingId]/explore/ideas">) {
  return (
    <Suspense fallback={<Loading />}>
      <Ideas params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Ideas({ params, searchParams }: { params: Promise<{ weddingId: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { weddingId } = await params;
  const sp = await searchParams;
  const ctx = await loadWedding(weddingId);
  const base = `/w/${weddingId}/explore/ideas`;
  const mine = ctx.wedding.style_tags ?? [];
  const style = STYLES.find((s) => s.key === sp.style) ?? STYLES.find((s) => mine.includes(s.key)) ?? STYLES[0];
  const season = seasonOf(ctx.wedding.date);
  const custom = typeof sp.q === "string" ? sp.q.trim().slice(0, 80) : "";
  // Your palette tints the feed until you pick a style or search.
  const pal = !custom && !sp.style ? ctx.wedding.palette : null;
  const query = custom || (pal ? paletteQuery(pal.colors) : [season, style.query].filter(Boolean).join(" "));
  const label = typeof sp.label === "string" ? sp.label.slice(0, 80) : custom || (pal ? pal.name : "");

  return (
    <div className="page-wide">
      <IdeasHeader weddingId={weddingId} shelf="" title="Ideas" sub="Inspiration for your style, colors and season, from wedding blogs and photographers. Heart what you love to keep it in Saved." />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <nav aria-label="Style" className="-mx-4 flex flex-1 gap-2 overflow-x-auto px-4 pb-1">
          {STYLES.map((s) => (
            <Link key={s.key} href={`${base}?style=${s.key}`} className={`chip chip-toggle shrink-0 ${!custom && s.key === style.key ? "chip-success" : ""}`} aria-current={!custom && s.key === style.key ? "page" : undefined}>{s.name}</Link>
          ))}
        </nav>
        {!ctx.readOnly && <AddLink weddingId={weddingId} />}
      </div>
      <form action={base} className="mb-6 flex gap-2" role="search">
        <label htmlFor="ideas-q" className="sr-only">Search ideas</label>
        <input id="ideas-q" name="q" defaultValue={custom} className="input flex-1" placeholder="Search: “fall centerpieces”, “dusty blue bouquet”…" maxLength={80} />
        <button className="btn-icon btn-icon-primary size-11" aria-label="Search" title="Search"><Search size={18} strokeWidth={2} aria-hidden /></button>
      </form>

      {!custom && (
        <section className="mb-8">
          <div className="mb-2 flex items-baseline justify-between gap-2">
            <h2 className="h-section">{style.name} weddings from the blogs</h2>
            <Link href={`${base}/real-weddings`} className="text-sm text-primary hover:underline">All real weddings</Link>
          </div>
          <Suspense fallback={<p className="text-sm text-text-muted">Reading the blogs…</p>}>
            <StyleStories styleKey={style.key} styleName={style.name} weddingId={weddingId} readOnly={ctx.readOnly} />
          </Suspense>
        </section>
      )}

      <section className="mb-8">
        <h2 className="h-section mb-2">{custom || pal ? `Photos for “${label}”` : `Photos${season ? ` for a ${season} ${style.name.toLowerCase()} wedding` : ""}`}</h2>
        <Suspense fallback={<p className="text-sm text-text-muted">Finding photos…</p>}>
          <StockPhotos query={query} weddingId={weddingId} readOnly={ctx.readOnly} />
        </Suspense>
      </section>

      {!custom && (
        <Suspense fallback={null}>
          <Popular weddingId={weddingId} readOnly={ctx.readOnly} />
        </Suspense>
      )}

      <section className="mb-4">
        <h2 className="h-section mb-1">From open collections</h2>
        <p className="mb-2 text-sm text-text-muted">Openly licensed photos from Openverse and Wikimedia Commons. Each shows its own license.</p>
        <Suspense fallback={<p className="text-sm text-text-muted">Loading…</p>}>
          <OpenPhotos query={custom || style.query} weddingId={weddingId} readOnly={ctx.readOnly} />
        </Suspense>
      </section>
      <p className="mt-6 text-xs text-text-muted">
        Photos stay on their original sites with their photographers&apos; credit. Nobody pays to appear here. <Link href={`${base}/sources`} className="underline">Sources and licenses</Link>
      </p>
    </div>
  );
}

async function StockPhotos({ query, weddingId, readOnly }: { query: string; weddingId: string; readOnly: boolean }) {
  const [u, p] = await Promise.all([unsplash(query), pexels(query)]);
  if (u === null && p === null) return <Unavailable>Photo ideas appear here once a free Unsplash or Pexels key is added to this app. Until then, the open collections below and your own pasted links work the same way.</Unavailable>;
  const photos = interleave(u ?? [], p ?? []);
  if (!photos.length) return <p className="text-sm text-text-muted">No photos came back just now. Try another style or search.</p>;
  return (
    <>
      <PhotoGrid photos={photos} weddingId={weddingId} readOnly={readOnly} />
      <p className="text-xs text-text-muted">
        {u !== null && <>Photos from <a className="underline" href="https://unsplash.com/?utm_source=sixpence&utm_medium=referral" target="_blank" rel="noopener noreferrer">Unsplash</a></>}
        {u !== null && p !== null && " and "}
        {p !== null && <>{u === null && "Photos from "}<a className="underline" href="https://www.pexels.com" target="_blank" rel="noopener noreferrer">Pexels</a></>}.
      </p>
    </>
  );
}

async function OpenPhotos({ query, weddingId, readOnly }: { query: string; weddingId: string; readOnly: boolean }) {
  const [o, c] = await Promise.all([openverse(query, 12), commons(query.replace(/^(spring|summer|fall|winter) /, ""), 12)]);
  const photos = interleave(o, c);
  if (!photos.length) return <p className="text-sm text-text-muted">Nothing from the open collections for this one right now.</p>;
  return (
    <>
      <PhotoGrid photos={photos} weddingId={weddingId} readOnly={readOnly} />
      <p className="text-xs text-text-muted">This product uses Openverse but is not endorsed or certified by Openverse.</p>
    </>
  );
}

async function Popular({ weddingId, readOnly }: { weddingId: string; readOnly: boolean }) {
  const supabase = await createClient();
  const { data } = await supabase.rpc("popular_saved_photos", { p_limit: 9 });
  const rows = (data ?? []) as { image_url: string; title: string; credit: string | null; source_url: string | null; weddings: number }[];
  if (rows.length < 3) return null;
  const photos: IdeaPhoto[] = rows.map((r) => ({
    id: `popular:${r.image_url}`, source: "unsplash", url: r.image_url, thumb: r.image_url, alt: r.title, credit: r.credit ?? "", creditUrl: r.source_url ?? r.image_url, pageUrl: r.source_url ?? r.image_url,
  }));
  return (
    <section className="mb-8">
      <h2 className="h-section mb-1">Popular with Sixpence couples</h2>
      <p className="mb-2 text-sm text-text-muted">Saved by at least three couples. Ordered by saves, never by payment.</p>
      <PhotoGrid photos={photos} weddingId={weddingId} readOnly={readOnly} />
    </section>
  );
}

async function StyleStories({ styleKey, styleName, weddingId, readOnly }: { styleKey: string; styleName: string; weddingId: string; readOnly: boolean }) {
  const posts = await styleIdeas(styleKey, 6);
  if (!posts.length) return <p className="text-sm text-text-muted">No recent {styleName.toLowerCase()} stories in the blogs&apos; feeds right now. Real weddings has everything that&apos;s new.</p>;
  return (
    <>
      <PostList posts={posts} weddingId={weddingId} readOnly={readOnly} grid />
      <p className="mt-2 text-xs text-text-muted">Headlines and links from each blog&apos;s public RSS feed, picked by the blog&apos;s own tags. Read the story, photos and credits on their site.</p>
    </>
  );
}
