import { Search } from "lucide-react";
import { Suspense } from "react";
import { SaveToBoard } from "@/components/boards/board-forms";
import { Credit, IdeasHeader } from "@/components/ideas/idea-bits";
import { Loading } from "@/components/shell/page-bits";
import { curatedReadings, POETRYDB_CREDIT, searchReadings, type Poem } from "@/lib/explore/feeds/readings";
import { loadWedding } from "@/lib/wedding";

export default function ReadingsPage({ params, searchParams }: PageProps<"/w/[weddingId]/explore/ideas/readings">) {
  return <Suspense fallback={<Loading />}><Readings params={params} searchParams={searchParams} /></Suspense>;
}

async function Readings({ params, searchParams }: { params: Promise<{ weddingId: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { weddingId } = await params;
  const sp = await searchParams;
  const ctx = await loadWedding(weddingId);
  const base = `/w/${weddingId}/explore/ideas/readings`;
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 40) : "";
  const poems: Poem[] = q ? await searchReadings(q) : await curatedReadings();
  return (
    <div className="page-wide">
      <IdeasHeader weddingId={weddingId} shelf="readings" title="Readings" sub="Poems for the ceremony, all in the public domain. Most take under two minutes to read aloud." />
      <form action={base} className="mb-4 flex gap-2" role="search">
        <label htmlFor="poem-q" className="sr-only">Find a poem with a word</label>
        <input id="poem-q" name="q" defaultValue={q} className="input flex-1" placeholder="Find poems with a word: “forever”, “home”, “rose”" maxLength={40} />
        <button className="btn-icon btn-icon-primary size-11" aria-label="Search" title="Search"><Search size={18} strokeWidth={2} aria-hidden /></button>
      </form>
      {poems.length === 0 ? <p className="text-sm text-text-muted">No poems found{q ? ` with “${q}”` : " just now"}.</p> : (
        <ul className="grid items-start gap-3 @3xl:grid-cols-2 @6xl:grid-cols-3 @[90rem]:grid-cols-4">
          {poems.map((p) => (
            <li key={`${p.author}|${p.title}`} className="card card-pad">
              <div className="mb-2 flex items-start justify-between gap-2">
                <div><p className="font-medium">{p.title}</p><p className="text-xs text-text-muted">{p.author}</p></div>
                {!ctx.readOnly && <SaveToBoard weddingId={weddingId} compact item={{ kind: "note", title: `${p.title}, ${p.author}`.slice(0, 200), note: p.lines.join("\n").slice(0, 2000), categoryKey: "officiant" }} />}
              </div>
              <details>
                <summary className="disc text-sm text-primary">Read it ({p.lines.length} lines)</summary>
                <p className="mt-2 font-serif text-sm whitespace-pre-line">{p.lines.join("\n")}</p>
              </details>
            </li>
          ))}
        </ul>
      )}
      <Credit>{POETRYDB_CREDIT}. The poems themselves are in the public domain.</Credit>
    </div>
  );
}
