import { Search } from "lucide-react";
import { Suspense } from "react";
import { SaveToBoard } from "@/components/boards/board-forms";
import { Credit, IdeasHeader } from "@/components/ideas/idea-bits";
import { Loading } from "@/components/shell/page-bits";
import { HONEYMOONS, sights, wikivoyage } from "@/lib/explore/feeds/travel";
import { loadWedding } from "@/lib/wedding";

export default function HoneymoonPage({ params, searchParams }: PageProps<"/w/[weddingId]/explore/ideas/honeymoon">) {
  return <Suspense fallback={<Loading />}><Honeymoon params={params} searchParams={searchParams} /></Suspense>;
}

async function Honeymoon({ params, searchParams }: { params: Promise<{ weddingId: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { weddingId } = await params;
  const sp = await searchParams;
  const ctx = await loadWedding(weddingId);
  const base = `/w/${weddingId}/explore/ideas/honeymoon`;
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 60) : "";
  const titles = q ? [q] : HONEYMOONS.map((h) => h.title);
  const [places, near] = await Promise.all([wikivoyage(titles), q ? sights(q) : Promise.resolve(null)]);
  const vibe = (t: string) => HONEYMOONS.find((h) => h.title.toLowerCase() === t.toLowerCase())?.vibe;
  return (
    <>
      <IdeasHeader weddingId={weddingId} shelf="honeymoon" title="Honeymoon ideas" sub="Places to dream about, from close to home to far away. Search any destination." />
      <form action={base} className="mb-4 flex gap-2" role="search">
        <label htmlFor="hm-q" className="sr-only">Search a destination</label>
        <input id="hm-q" name="q" defaultValue={q} className="input flex-1" placeholder="Search a place: “Tuscany”, “Hawaii”, “Banff”" maxLength={60} />
        <button className="btn-icon btn-icon-primary size-11" aria-label="Search" title="Search"><Search size={18} strokeWidth={2} aria-hidden /></button>
      </form>
      {places.length === 0 ? <p className="text-sm text-text-muted">No guide found{q ? ` for “${q}”` : " just now"}.</p> : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {places.map((p) => (
            <li key={p.title} className="card card-pad flex flex-col gap-2">
              <div className="flex items-start justify-between gap-2">
                <div><a href={p.url} target="_blank" rel="noopener noreferrer" className="font-medium hover:underline">{p.title}</a>{vibe(p.title) && <p className="text-xs text-text-muted">{vibe(p.title)}</p>}</div>
                {!ctx.readOnly && <SaveToBoard weddingId={weddingId} compact item={{ kind: "link", title: `Honeymoon: ${p.title}`, sourceUrl: p.url, credit: "Wikivoyage" }} />}
              </div>
              <p className="text-sm text-text-muted">{p.extract}</p>
              <p className="mt-auto text-[11px] text-text-muted">From <a className="underline" href={p.url} target="_blank" rel="noopener noreferrer">Wikivoyage</a>, CC BY-SA 4.0</p>
            </li>
          ))}
        </ul>
      )}
      {q && near && near.length > 0 && (
        <section className="mt-6">
          <h2 className="h-section mb-2">Things to see near {q}</h2>
          <ul className="flex flex-col gap-1">
            {near.map((s) => <li key={s.url}><a className="hover:underline" href={s.url} target="_blank" rel="noopener noreferrer">{s.name}</a> <span className="text-xs text-text-muted">{s.kinds}</span></li>)}
          </ul>
          <p className="mt-2 text-[11px] text-text-muted">Data © OpenTripMap, © OpenStreetMap contributors (ODbL).</p>
        </section>
      )}
      <Credit>Destination text from <a className="underline" href="https://en.wikivoyage.org" target="_blank" rel="noopener noreferrer">Wikivoyage</a> under <a className="underline" href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener noreferrer">CC BY-SA 4.0</a>.</Credit>
    </>
  );
}
