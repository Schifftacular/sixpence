import { Suspense } from "react";
import { IdeasHeader } from "@/components/ideas/idea-bits";
import { Loading } from "@/components/shell/page-bits";
import { SOURCES, sourceOn } from "@/lib/explore/feeds/sources";

// Where Ideas comes from, with each source's license. Required credits live here and on each card.
export default function SourcesPage({ params }: PageProps<"/w/[weddingId]/explore/ideas/sources">) {
  return <Suspense fallback={<Loading />}><Sources params={params} /></Suspense>;
}

async function Sources({ params }: { params: Promise<{ weddingId: string }> }) {
  const { weddingId } = await params;
  return (
    <>
      <IdeasHeader weddingId={weddingId} shelf="sources" title="Sources and licenses" sub="Everything in Ideas comes from these places. None of them pays to appear, and nothing is ranked for money." />
      <ul className="flex flex-col gap-2">
        {SOURCES.map((s) => (
          <li key={s.key} className="card card-pad">
            <div className="flex items-baseline justify-between gap-2">
              <a href={s.url} target="_blank" rel="noopener noreferrer" className="font-medium hover:underline">{s.name}</a>
              <span className={`chip ${sourceOn(s) ? "chip-success" : "chip-muted"}`}>{sourceOn(s) ? "On" : "Needs a key"}</span>
            </div>
            <p className="text-sm text-text-muted">{s.gives} · {s.shelf}</p>
            <p className="text-xs text-text-muted">{s.license}</p>
          </li>
        ))}
      </ul>
    </>
  );
}
