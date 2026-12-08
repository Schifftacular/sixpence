import Link from "next/link";
import { Suspense } from "react";
import { AddLink, SaveToBoard } from "@/components/boards/board-forms";
import { Credit, IdeasHeader, Unavailable } from "@/components/ideas/idea-bits";
import { Loading } from "@/components/shell/page-bits";
import { VIDEO_SHELVES, videos } from "@/lib/explore/feeds/youtube";
import { loadWedding } from "@/lib/wedding";

export default function VideosPage({ params, searchParams }: PageProps<"/w/[weddingId]/explore/ideas/videos">) {
  return <Suspense fallback={<Loading />}><Videos params={params} searchParams={searchParams} /></Suspense>;
}

async function Videos({ params, searchParams }: { params: Promise<{ weddingId: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { weddingId } = await params;
  const sp = await searchParams;
  const ctx = await loadWedding(weddingId);
  const shelf = VIDEO_SHELVES.find((s) => s.key === sp.shelf) ?? VIDEO_SHELVES[0];
  const base = `/w/${weddingId}/explore/ideas/videos`;
  const list = await videos(shelf.query);
  return (
    <div className="page-wide">
      <IdeasHeader weddingId={weddingId} shelf="videos" title="Videos" sub="How-tos and real wedding films. Found a video or reel you love elsewhere? Paste its link onto your board." />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <nav aria-label="Video shelf" className="-mx-4 flex flex-1 gap-2 overflow-x-auto px-4 pb-1">
          {VIDEO_SHELVES.map((s) => <Link key={s.key} href={`${base}?shelf=${s.key}`} className={`chip chip-toggle shrink-0 ${s.key === shelf.key ? "chip-success" : ""}`}>{s.name}</Link>)}
        </nav>
        {!ctx.readOnly && <AddLink weddingId={weddingId} label="+ Paste a video link" />}
      </div>
      {list === null ? (
        <Unavailable>Video shelves appear once a free YouTube key is added to this app. You can still paste YouTube, TikTok or Instagram links onto your board.</Unavailable>
      ) : list.length === 0 ? (
        <p className="text-sm text-text-muted">No videos came back just now.</p>
      ) : (
        <ul className="grid gap-4 @xl:grid-cols-2 @5xl:grid-cols-3 @7xl:grid-cols-4">
          {list.map((v) => (
            <li key={v.id} className="card overflow-hidden">
              <iframe src={`https://www.youtube-nocookie.com/embed/${v.id}`} title={v.title} className="block aspect-video w-full border-0" loading="lazy" allow="encrypted-media; picture-in-picture; fullscreen" referrerPolicy="strict-origin-when-cross-origin" allowFullScreen />
              <div className="flex items-start gap-2 p-3">
                <div className="min-w-0 flex-1"><p className="text-sm font-medium">{v.title}</p><p className="text-xs text-text-muted">{v.channel}</p></div>
                {!ctx.readOnly && <SaveToBoard weddingId={weddingId} compact item={{ kind: "embed", title: v.title.slice(0, 200), sourceUrl: `https://www.youtube.com/watch?v=${v.id}` }} />}
              </div>
            </li>
          ))}
        </ul>
      )}
      <Credit>Videos play from YouTube. We don&apos;t store them, and the list refreshes daily.</Credit>
    </div>
  );
}
