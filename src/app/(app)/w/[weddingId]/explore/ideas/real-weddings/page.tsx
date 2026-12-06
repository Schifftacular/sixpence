import { ExternalLink } from "lucide-react";
import { Suspense } from "react";
import { SaveToBoard } from "@/components/boards/board-forms";
import { Credit, IdeasHeader } from "@/components/ideas/idea-bits";
import { Loading } from "@/components/shell/page-bits";
import { latestPosts } from "@/lib/explore/feeds/blogs";
import { BLOGS } from "@/lib/explore/feeds/rss";
import { loadWedding } from "@/lib/wedding";

// Real weddings from blogs. Headline, blog name, date and a link: their photos and words stay on their sites.
export default function RealWeddingsPage({ params }: PageProps<"/w/[weddingId]/explore/ideas/real-weddings">) {
  return <Suspense fallback={<Loading />}><RealWeddings params={params} /></Suspense>;
}

const fmt = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" });

async function RealWeddings({ params }: { params: Promise<{ weddingId: string }> }) {
  const { weddingId } = await params;
  const ctx = await loadWedding(weddingId);
  const posts = await latestPosts(ctx.wedding.style_tags?.[0]);
  return (
    <>
      <IdeasHeader weddingId={weddingId} shelf="real-weddings" title="Real weddings" sub="The latest from wedding blogs. Tap a story to see it on their site." />
      {posts.length === 0 ? (
        <p className="card card-pad text-sm text-text-muted">The blogs didn&apos;t answer just now. Try again in a bit.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {posts.map((p) => (
            <li key={p.link} className="card card-pad flex items-start gap-3">
              <a href={p.link} target="_blank" rel="noopener noreferrer" className="flex min-w-0 flex-1 flex-col gap-1 hover:underline">
                <span className="font-medium">{p.title}</span>
                <span className="flex items-center gap-1 text-xs text-text-muted">{p.blog}{p.date ? ` · ${fmt.format(new Date(p.date))}` : ""} <ExternalLink size={12} aria-hidden /></span>
              </a>
              {!ctx.readOnly && <SaveToBoard weddingId={weddingId} compact item={{ kind: "link", title: p.title.slice(0, 200), sourceUrl: p.link, credit: p.blog }} />}
            </li>
          ))}
        </ul>
      )}
      <Credit>From {BLOGS.length} wedding blogs&apos; public feeds. We show headlines and links only; the stories, photos and credits are on each blog. Blogs aren&apos;t paid or ranked: newest first.</Credit>
    </>
  );
}
