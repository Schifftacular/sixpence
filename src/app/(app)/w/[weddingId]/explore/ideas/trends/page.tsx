import Link from "next/link";
import { Suspense } from "react";
import { SaveToBoard } from "@/components/boards/board-forms";
import { Credit, IdeasHeader, PostList } from "@/components/ideas/idea-bits";
import { Loading } from "@/components/shell/page-bits";
import { trendPosts } from "@/lib/explore/feeds/blogs";
import { TREND_SOURCE, TRENDS } from "@/lib/explore/feeds/trends";
import { loadWedding } from "@/lib/wedding";

// Trends: the names come from Pinterest's report (cited), the stories from wedding blogs (linked).
export default function TrendsPage({ params }: PageProps<"/w/[weddingId]/explore/ideas/trends">) {
  return <Suspense fallback={<Loading />}><Trends params={params} /></Suspense>;
}

async function Trends({ params }: { params: Promise<{ weddingId: string }> }) {
  const { weddingId } = await params;
  const ctx = await loadWedding(weddingId);
  const base = `/w/${weddingId}/explore/ideas`;
  return (
    <div className="page-wide">
      <IdeasHeader weddingId={weddingId} shelf="trends" title="Trends" sub="What couples are choosing this year. Tap a trend to see photos of it." />
      <section className="mb-8">
        <h2 className="h-section mb-1">From the {TREND_SOURCE.name}</h2>
        <p className="mb-3 text-sm text-text-muted">
          Published {TREND_SOURCE.date}. <a className="underline" href={TREND_SOURCE.url} target="_blank" rel="noopener noreferrer">Read the full report on Pinterest</a>.
        </p>
        <ul className="grid gap-2 @xl:grid-cols-2 @5xl:grid-cols-3 @7xl:grid-cols-4">
          {TRENDS.map((t) => (
            <li key={t.key} className="card card-pad flex items-center justify-between gap-2">
              <Link href={`${base}?q=${encodeURIComponent(t.query)}&label=${encodeURIComponent(t.name)}`} className="min-w-0 flex-1 hover:underline">
                <span className="font-medium">{t.name}</span>
                <span className="block text-xs text-text-muted">See photos</span>
              </Link>
              {!ctx.readOnly && <SaveToBoard weddingId={weddingId} compact item={{ kind: "link", title: t.name, sourceUrl: TREND_SOURCE.url, credit: TREND_SOURCE.name }} />}
            </li>
          ))}
        </ul>
      </section>
      <section>
        <h2 className="h-section mb-2">Trend stories from wedding blogs</h2>
        <Suspense fallback={<p className="text-sm text-text-muted">Reading the blogs…</p>}>
          <Stories weddingId={weddingId} readOnly={ctx.readOnly} />
        </Suspense>
      </section>
      <Credit>Trend names from the <a className="underline" href={TREND_SOURCE.url} target="_blank" rel="noopener noreferrer">{TREND_SOURCE.name}</a>. Stories are headlines and links from blogs&apos; public RSS feeds. Photos come from licensed sources, each with its own credit.</Credit>
    </div>
  );
}

async function Stories({ weddingId, readOnly }: { weddingId: string; readOnly: boolean }) {
  const posts = await trendPosts(8);
  if (!posts.length) return <p className="text-sm text-text-muted">No trend stories in the blogs&apos; feeds right now.</p>;
  return <PostList posts={posts} weddingId={weddingId} readOnly={readOnly} />;
}
