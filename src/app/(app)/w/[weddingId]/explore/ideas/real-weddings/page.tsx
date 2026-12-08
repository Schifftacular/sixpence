import { Suspense } from "react";
import { Credit, IdeasHeader, PostList } from "@/components/ideas/idea-bits";
import { Loading } from "@/components/shell/page-bits";
import { latestPosts } from "@/lib/explore/feeds/blogs";
import { BLOGS } from "@/lib/explore/feeds/rss";
import { loadWedding } from "@/lib/wedding";

// Real weddings from blogs. Headline, blog name, date and a link: their photos and words stay on their sites.
export default function RealWeddingsPage({ params }: PageProps<"/w/[weddingId]/explore/ideas/real-weddings">) {
  return <Suspense fallback={<Loading />}><RealWeddings params={params} /></Suspense>;
}

async function RealWeddings({ params }: { params: Promise<{ weddingId: string }> }) {
  const { weddingId } = await params;
  const ctx = await loadWedding(weddingId);
  const posts = await latestPosts(ctx.wedding.style_tags?.[0]);
  return (
    <div className="page-wide">
      <IdeasHeader weddingId={weddingId} shelf="real-weddings" title="Real weddings" sub="The latest from wedding blogs. Tap a story to see it on their site." />
      {posts.length === 0 ? (
        <p className="card card-pad text-sm text-text-muted">The blogs didn&apos;t answer just now. Try again in a bit.</p>
      ) : (
        <PostList posts={posts} weddingId={weddingId} readOnly={ctx.readOnly} />
      )}
      <Credit>From {BLOGS.length} wedding blogs&apos; public feeds. We show headlines and links only; the stories, photos and credits are on each blog. Blogs aren&apos;t paid or ranked: newest first.</Credit>
    </div>
  );
}
