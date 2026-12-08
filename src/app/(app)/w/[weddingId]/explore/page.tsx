import { CategoryIcon, Go } from "@/components/ui/symbols";
import { CalendarSearch, Palette, Shirt, Sofa } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { NoLocation, SourceNote } from "@/components/explore/explore-bits";
import { PlaceList } from "@/components/explore/place-bits";
import { PhotoGrid, PostList } from "@/components/ideas/idea-bits";
import { Loading } from "@/components/shell/page-bits";
import { paletteQuery } from "@/lib/explore/color";
import { seasonOf } from "@/lib/explore/feeds/season";
import { pexels, unsplash } from "@/lib/explore/feeds/stock";
import { interleave } from "@/lib/explore/feeds/types";
import { advicePosts } from "@/lib/explore/feeds/blogs";
import { STYLES } from "@/lib/explore/ideas";
import { placesNear, savedPlaces } from "@/lib/explore/load";
import { CATEGORIES, PRIORITY_CATEGORIES, type Priority } from "@/lib/plan/templates";
import { createClient } from "@/lib/supabase/server";
import { loadWedding } from "@/lib/wedding";

// Explore "For you": a feed shaped by your style, palette, season and what you haven't booked.
// Your style travels: it shapes the photos here, the Ideas tab and the vendor picks.
// No paid ranking, no sponsored results, no lead forms. Saving never contacts anyone.
export default function ExplorePage({ params }: PageProps<"/w/[weddingId]/explore">) {
  return (
    <Suspense fallback={<Loading />}>
      <Explore params={params} />
    </Suspense>
  );
}

const STAGE_TOPIC: Record<string, string> = { just_engaged: "budget", venue_booked: "vendors", some_vendors: "budget", final_stretch: "timeline" };

async function Explore({ params }: { params: Promise<{ weddingId: string }> }) {
  const { weddingId } = await params;
  const ctx = await loadWedding(weddingId);
  const base = `/w/${weddingId}`;
  const w = ctx.wedding;
  const supabase = await createClient();
  const { data: vendors } = await supabase.from("vendor").select("category_key,status").eq("wedding_id", weddingId);
  const covered = new Set((vendors ?? []).filter((v) => v.status === "booked").map((v) => v.category_key as string));

  const season = seasonOf(w.date);
  const style = STYLES.find((s) => (w.style_tags ?? []).includes(s.key)) ?? null;
  const pal = w.palette;
  // The feed's search: palette colors win, then your style, then a seasonal default.
  const query = pal ? paletteQuery(pal.colors) : [season, (style ?? STYLES[0]).query].filter(Boolean).join(" ");

  // Picked for you: categories still open, your priorities first, then the usual booking order.
  const prio = (w.priorities ?? []).flatMap((p) => PRIORITY_CATEGORIES[p as Priority] ?? []);
  const order = [...new Set([...prio, ...CATEGORIES.map((c) => c.key)])].filter((k) => !["other", "favors", "rings", "officiant"].includes(k) && !covered.has(k));
  const picks = order.slice(0, 2);
  const topic = STAGE_TOPIC[w.planning_stage ?? ""] ?? "budget";

  const tools = [
    { href: `${base}/studio`, icon: Sofa, title: "Table Studio", what: "Design a table in 3D" },
    { href: `${base}/attire`, icon: Shirt, title: "Attire Studio", what: "Gown, suit, the party" },
    { href: `${base}/explore/tools/palette`, icon: Palette, title: "Palette maker", what: pal ? pal.name : "Find your colors" },
    { href: `${base}/explore/tools/dates`, icon: CalendarSearch, title: "Date finder", what: "Weather, sunset, holidays" },
  ];

  return (
    <div className="page-wide">
      <header className="mb-5">
        <h1 className="h-page">Explore</h1>
        <p className="mt-2 text-text-soft">Dream, play, shop. Nothing here changes your plan until you say so.</p>
      </header>

      {/* Your style travels */}
      <section className="stitched mb-8 flex flex-wrap items-center gap-3 px-4 py-3.5">
        {pal ? (
          <span className="flex h-11 w-24 shrink-0 border-4 border-white shadow-paper" aria-hidden>{pal.colors.map((c) => <span key={c} className="flex-1" style={{ background: c }} />)}</span>
        ) : null}
        <span className="min-w-0 flex-1">
          <span className="eyebrow block">Your style</span>
          <span className="font-medium">{[style?.name, pal?.name, season ? `${season} wedding` : null].filter(Boolean).join(" · ") || "Not picked yet"}</span>
        </span>
        <span className="flex flex-wrap gap-2">
          <Link href={`${base}/explore/tools/palette`} className="btn btn-secondary btn-sm">{pal ? "Change colors" : "Pick your colors"}</Link>
          <Link href={`${base}/explore/ideas`} className="btn btn-quiet">Styles</Link>
        </span>
      </section>

      {/* Photo feed */}
      <section className="mb-8">
        <div className="mb-2 flex items-baseline justify-between gap-2">
          <h2 className="h-section">Ideas for you</h2>
          <Link href={`${base}/explore/ideas?q=${encodeURIComponent(query)}&label=${encodeURIComponent(pal?.name ?? style?.name ?? "your style")}`} className="shrink-0 text-sm font-medium text-primary hover:underline">More ideas<Go /></Link>
        </div>
        <Suspense fallback={<p className="text-sm text-text-muted">Finding photos…</p>}>
          <Feed query={query} weddingId={weddingId} readOnly={ctx.readOnly} ideasHref={`${base}/explore/ideas`} />
        </Suspense>
      </section>

      {/* Tools */}
      <section className="mb-8">
        <div className="mb-2 flex items-baseline justify-between gap-2">
          <h2 className="h-section">Play</h2>
          <Link href={`${base}/explore/tools`} className="shrink-0 text-sm font-medium text-primary hover:underline">All tools<Go /></Link>
        </div>
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {tools.map((t, i) => (
            <li key={t.title}>
              <Link href={t.href} className={`card card-pad flex h-full flex-col gap-1 transition ${i === 0 ? "cloth border-transparent hover:brightness-110" : "card-link"}`}>
                <t.icon size={22} strokeWidth={1.75} className={i === 0 ? "text-[#F6DC9F]" : "text-primary"} aria-hidden />
                <span className="font-semibold">{t.title}</span>
                <span className={`text-xs ${i === 0 ? "text-on-cloth-muted" : "text-text-muted"}`}>{t.what}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {/* Shop and read: side by side on a wide page */}
      <div className="@split:grid @split:grid-cols-2 @split:items-start @split:gap-x-10">
      {/* Shop: what you haven't booked */}
      <section className="@container mb-6 min-w-0">
        <div className="mb-1 flex items-baseline justify-between gap-2">
          <h2 className="h-section">Still to find</h2>
          <Link href={`${base}/explore/vendors`} className="shrink-0 text-sm font-medium text-primary hover:underline">All vendors & venues<Go /></Link>
        </div>
        <p className="mb-3 text-sm text-text-muted">What you haven&apos;t booked yet{prio.length ? ", what matters most to you first" : ""}. Closest first. Heart one to add it to your shortlist.</p>
        {w.lat == null || w.lng == null ? <NoLocation weddingId={weddingId} /> : (
          <Suspense fallback={<p className="text-sm text-text-muted">Looking nearby…</p>}>
            <Picks picks={picks} lat={w.lat} lng={w.lng} weddingId={weddingId} readOnly={ctx.readOnly} />
          </Suspense>
        )}
      </section>

      <section className="@container mb-6 min-w-0">
        <div className="mb-2 flex items-baseline justify-between gap-2">
          <h2 className="h-section">Advice for where you are</h2>
          <Link href={`${base}/explore/guides?topic=${topic}`} className="text-sm text-primary hover:underline">More advice</Link>
        </div>
        <Suspense fallback={<p className="text-sm text-text-muted">Reading the blogs…</p>}>
          <StageAdvice topic={topic} weddingId={weddingId} readOnly={ctx.readOnly} />
        </Suspense>
      </section>
      </div>
      <SourceNote />
    </div>
  );
}

async function Feed({ query, weddingId, readOnly, ideasHref }: { query: string; weddingId: string; readOnly: boolean; ideasHref: string }) {
  const [u, p] = await Promise.all([unsplash(query, 9), pexels(query, 9)]);
  const photos = interleave(u ?? [], p ?? []).slice(0, 12);
  if (!photos.length) {
    return (
      <p className="card card-pad text-sm text-text-muted">
        Photos show up here once a photo source is connected. Meanwhile, <Link className="text-primary hover:underline" href={ideasHref}>Ideas</Link> has trends, real weddings, music, readings and more.
      </p>
    );
  }
  return <PhotoGrid photos={photos} weddingId={weddingId} readOnly={readOnly} />;
}

async function Picks({ picks, lat, lng, weddingId, readOnly }: { picks: string[]; lat: number; lng: number; weddingId: string; readOnly: boolean }) {
  const base = `/w/${weddingId}`;
  const [lists, saved] = await Promise.all([Promise.all(picks.map((k) => placesNear({ lat, lng, category: k, kind: k === "venue" ? "venue" : "vendor", limit: 3 }))), savedPlaces(weddingId)]);
  return (
    <div className="flex flex-col gap-5">
      {picks.map((k, i) => {
        const c = CATEGORIES.find((x) => x.key === k)!;
        const list = lists[i] ?? [];
        return (
          <section key={k}>
            <div className="mb-2 flex items-baseline justify-between">
              <h3 className="flex items-center gap-2 font-semibold"><CategoryIcon k={k} className="text-text-muted" />{c.name}</h3>
              <Link href={k === "venue" ? `${base}/explore/venues` : `${base}/explore/vendors?cat=${k}`} className="shrink-0 text-sm font-medium text-primary hover:underline">See all<Go /></Link>
            </div>
            {list.length ? <PlaceList places={list} weddingId={weddingId} saved={saved} readOnly={readOnly} /> : <p className="text-sm text-text-muted">No public listings nearby yet.</p>}
          </section>
        );
      })}
    </div>
  );
}

async function StageAdvice({ topic, weddingId, readOnly }: { topic: string; weddingId: string; readOnly: boolean }) {
  const onTopic = await advicePosts(topic, 3);
  const posts = onTopic.length ? onTopic : await advicePosts(undefined, 3);
  if (!posts.length) return <p className="text-sm text-text-muted">No new advice in the blogs&apos; feeds right now.</p>;
  return <PostList posts={posts} weddingId={weddingId} readOnly={readOnly} />;
}
