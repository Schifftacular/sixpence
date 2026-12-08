import Link from "next/link";
import { Suspense } from "react";
import { Back } from "@/components/explore/explore-bits";
import { Credit, PostList } from "@/components/ideas/idea-bits";
import { Loading } from "@/components/shell/page-bits";
import { advicePosts } from "@/lib/explore/feeds/blogs";
import { ADVICE_TOPICS } from "@/lib/explore/feeds/rss";
import { loadWedding } from "@/lib/wedding";

// Planning advice: headlines and links from wedding blogs' public RSS feeds, sorted into topics by the
// blogs' own tags and headlines. We don't write the advice; the people who wrote it get the click.
export default function GuidesPage({ params, searchParams }: PageProps<"/w/[weddingId]/explore/guides">) {
  return (
    <Suspense fallback={<Loading />}>
      <Inner params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Inner({ params, searchParams }: Pick<PageProps<"/w/[weddingId]/explore/guides">, "params" | "searchParams">) {
  const { weddingId } = await params;
  const sp = await searchParams;
  const ctx = await loadWedding(weddingId);
  const base = `/w/${weddingId}`;
  const topic = ADVICE_TOPICS.find((t) => t.key === sp.topic) ?? null;
  return (
    <div className="page-wide">
      <Back href={`${base}/explore`} />
      <h1 className="h-page mb-1">Planning advice</h1>
      <p className="mb-4 text-text-muted">The latest how-tos from wedding blogs. Tap one to read it on their site.</p>
      <nav aria-label="Topic" className="-mx-4 mb-4 flex gap-2 overflow-x-auto px-4 pb-1 @split:mx-0 @split:flex-wrap @split:overflow-visible @split:px-0">
        <Link href={`${base}/explore/guides`} className={`chip chip-toggle shrink-0 ${!topic ? "chip-success" : ""}`} aria-current={!topic ? "page" : undefined}>Everything</Link>
        {ADVICE_TOPICS.map((t) => (
          <Link key={t.key} href={`${base}/explore/guides?topic=${t.key}`} className={`chip chip-toggle shrink-0 ${topic?.key === t.key ? "chip-success" : ""}`} aria-current={topic?.key === t.key ? "page" : undefined}>{t.name}</Link>
        ))}
      </nav>
      <Suspense fallback={<p className="text-sm text-text-muted">Reading the blogs…</p>}>
        <Advice topic={topic?.key} topicName={topic?.name} weddingId={weddingId} readOnly={ctx.readOnly} />
      </Suspense>
      <Credit>Headlines and links from wedding blogs&apos; public RSS feeds, newest first. Nobody pays to appear here. <Link href={`${base}/explore/ideas/sources`} className="underline">Sources</Link></Credit>
    </div>
  );
}

async function Advice({ topic, topicName, weddingId, readOnly }: { topic?: string; topicName?: string; weddingId: string; readOnly: boolean }) {
  const posts = await advicePosts(topic);
  if (!posts.length) return <p className="card card-pad text-sm text-text-muted">No recent {topicName ? `${topicName.toLowerCase()} ` : ""}advice in the blogs&apos; feeds right now. Try Everything, or check back soon.</p>;
  return <PostList posts={posts} weddingId={weddingId} readOnly={readOnly} />;
}
