import Link from "next/link";
import { Suspense } from "react";
import { SaveToBoard } from "@/components/boards/board-forms";
import { Credit, IdeasHeader, Unavailable } from "@/components/ideas/idea-bits";
import { Loading } from "@/components/shell/page-bits";
import { DRINK_SEASONS, drinksByName, mocktails, type Drink } from "@/lib/explore/feeds/drinks";
import { seasonOf } from "@/lib/explore/feeds/season";
import { loadWedding } from "@/lib/wedding";

export default function DrinksPage({ params, searchParams }: PageProps<"/w/[weddingId]/explore/ideas/drinks">) {
  return <Suspense fallback={<Loading />}><Drinks params={params} searchParams={searchParams} /></Suspense>;
}

async function Drinks({ params, searchParams }: { params: Promise<{ weddingId: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { weddingId } = await params;
  const sp = await searchParams;
  const ctx = await loadWedding(weddingId);
  const base = `/w/${weddingId}/explore/ideas/drinks`;
  const season = DRINK_SEASONS.find((s) => s.key === sp.season) ?? DRINK_SEASONS.find((s) => s.key === seasonOf(ctx.wedding.date)) ?? DRINK_SEASONS[0];
  const [drinks, zero] = await Promise.all([drinksByName(season.names), mocktails(4)]);
  return (
    <div className="page-wide">
      <IdeasHeader weddingId={weddingId} shelf="drinks" title="Signature drinks" sub="One or two signature cocktails can replace a full bar and save real money. Ask your caterer for their per-drink price." />
      <nav aria-label="Season" className="-mx-4 mb-4 flex gap-2 overflow-x-auto px-4 pb-1 @split:mx-0 @split:flex-wrap @split:overflow-visible @split:px-0">
        {DRINK_SEASONS.map((s) => <Link key={s.key} href={`${base}?season=${s.key}`} className={`chip chip-toggle shrink-0 ${s.key === season.key ? "chip-success" : ""}`}>{s.name}</Link>)}
      </nav>
      {drinks === null ? <Unavailable>Drink ideas need a TheCocktailDB key in this environment.</Unavailable> : (
        <>
          <DrinkGrid drinks={drinks} weddingId={weddingId} readOnly={ctx.readOnly} />
          {zero && zero.length > 0 && (
            <section className="mt-8">
              <h2 className="h-section mb-2">Alcohol-free, so everyone gets one</h2>
              <DrinkGrid drinks={zero} weddingId={weddingId} readOnly={ctx.readOnly} />
            </section>
          )}
        </>
      )}
      <Credit>Recipes and photos from <a className="underline" href="https://www.thecocktaildb.com" target="_blank" rel="noopener noreferrer">TheCocktailDB</a>.</Credit>
    </div>
  );
}

function DrinkGrid({ drinks, weddingId, readOnly }: { drinks: Drink[]; weddingId: string; readOnly: boolean }) {
  if (!drinks.length) return <p className="text-sm text-text-muted">No recipes came back just now.</p>;
  return (
    <ul className="grid gap-3 @xl:grid-cols-2 @5xl:grid-cols-3 @7xl:grid-cols-4">
      {drinks.map((d) => (
        <li key={d.id} className="card flex gap-3 overflow-hidden">
          {/* eslint-disable-next-line @next/next/no-img-element -- hotlinked from TheCocktailDB */}
          <img src={d.thumb} alt={d.name} width={112} height={112} loading="lazy" className="size-28 shrink-0 object-cover" />
          <div className="flex min-w-0 flex-1 flex-col gap-1 py-3 pr-3">
            <div className="flex items-start justify-between gap-2">
              <a href={d.pageUrl} target="_blank" rel="noopener noreferrer" className="font-medium hover:underline">{d.name}</a>
              {!readOnly && <SaveToBoard weddingId={weddingId} compact item={{ kind: "note", title: `Signature drink: ${d.name}`, note: `${d.ingredients.join(", ")}\n${d.instructions}`.slice(0, 2000), categoryKey: "catering" }} />}
            </div>
            <p className="text-xs text-text-muted">{d.ingredients.slice(0, 5).join(" · ")}</p>
            <p className="text-xs text-text-muted">{d.glass}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}
