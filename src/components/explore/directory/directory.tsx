import Link from "next/link";
import { Suspense } from "react";
import { DirectoryNav, NoLocation } from "@/components/explore/explore-bits";
import { EmptyState } from "@/components/ui/status";
import { activeFilterCount, applyFilters, GOOGLE_QUERY, mergeRows, query, readFilters, SORT_LABEL, sortChange, type Filters, type Row, type View } from "@/lib/explore/directory";
import { googleConfigured, googleSearch } from "@/lib/explore/google";
import { placesNear, savedPlaces } from "@/lib/explore/load";
import { distanceText, SUBTYPE_LABEL, VENUE_TYPES, venueTypeOf } from "@/lib/explore/places";
import { formatMoney } from "@/lib/money";
import { categoryBenchmark } from "@/lib/plan/benchmarks";
import { CATEGORIES } from "@/lib/plan/templates";
import { createClient } from "@/lib/supabase/server";
import type { WeddingContext } from "@/lib/wedding";
import { DirectoryMap } from "./map-view";
import { CardsView, GoogleMaps, placeHref, TableView, type RowCtx } from "./rows";
import { Toolbar } from "./toolbar";

const DIR_TEXT: Record<string, [string, string]> = {
  distance: ["nearest first", "farthest first"], rating: ["lowest first", "highest first"], reviews: ["fewest first", "most first"],
  price: ["lowest first", "highest first"], name: ["A to Z", "Z to A"],
};

/** One category of Explore > Vendors & venues: search, filter, sort, and see it as a table, cards or a map. */
export async function Directory({ ctx, categoryKey, sp, path, keep, extra }: {
  ctx: WeddingContext; categoryKey: string; sp: Record<string, string | string[] | undefined>;
  path: string; keep: Record<string, string | null>; extra?: React.ReactNode;
}) {
  const weddingId = ctx.wedding.id;
  const base = `/w/${weddingId}`;
  const f = readFilters(sp);
  const cat = CATEGORIES.find((c) => c.key === categoryKey)!;
  const isVenue = categoryKey === "venue";
  const { lat, lng } = ctx.wedding;
  const booked = new Set(Object.keys(ctx.byCategory).filter((k) => ctx.byCategory[k].committed > 0));
  const where = ctx.wedding.location_text ?? "your wedding";

  let plan = 0;
  if (ctx.money) {
    const { data: bc } = await (await createClient()).from("budget_category").select("target_amount").eq("wedding_id", weddingId).eq("key", categoryKey).maybeSingle();
    plan = Number(bc?.target_amount ?? 0);
  }
  const bench = ctx.money ? categoryBenchmark(categoryKey, ctx.wedding.guest_estimate ?? 100) : null;

  const header = (
    <>
      <h1 className="h-page mb-1">{isVenue ? "Venues" : cat.name}</h1>
      <p className="mb-4 max-w-[60ch] text-text-soft">
        {booked.has(categoryKey) ? <>You&apos;ve booked {isVenue ? "your venue" : cat.name.toLowerCase()}. </> : null}
        {plan > 0 ? <>Your plan is <Link href={`${base}/c/${categoryKey}`} className="money font-bold text-primary hover:underline">{formatMoney(plan)}</Link>{bench ? <>; typical for your size is <span className="money whitespace-nowrap">{formatMoney(bench.low)}–{formatMoney(bench.high)}</span> (<Link href={`${base}/explore/cost`} className="text-primary hover:underline">what things cost</Link>)</> : null}.</> : `Around ${where}.`}
      </p>
      <DirectoryNav weddingId={weddingId} current={categoryKey} booked={booked} />
    </>
  );

  if (lat == null || lng == null) return <div className="page-wide">{header}<NoLocation weddingId={weddingId} /></div>;

  const [places, saved, google] = await Promise.all([
    placesNear({ lat, lng, category: categoryKey, kind: isVenue ? "venue" : "vendor", radiusKm: f.miles * 1.609, limit: 200 }),
    savedPlaces(weddingId),
    GOOGLE_QUERY[categoryKey] ? googleSearch(GOOGLE_QUERY[categoryKey], lat, lng, f.miles * 1.609) : Promise.resolve(null),
  ]);
  const ratingsOn = google != null;
  const home = { lat, lng };
  const all = mergeRows(places, google, home, categoryKey, SUBTYPE_LABEL).filter((r) => r.distanceKm <= f.miles * 1.609);
  const typeOf = (r: Row) => (isVenue ? venueTypeOf(r.subtype) : r.type);
  const typeCounts = new Map<string, number>();
  for (const r of all) { const t = typeOf(r); if (t) typeCounts.set(t, (typeCounts.get(t) ?? 0) + 1); }
  const types = [...typeCounts].map(([key, n]) => ({ key, n, label: isVenue ? VENUE_TYPES.find((t) => t.key === key)?.label ?? key : key })).sort((a, b) => b.n - a.n);
  const rows = applyFilters(all, f, typeOf);

  const href = (change: Partial<Filters>) => `${path}${query(f, change, keep)}`;
  const viewHrefs = Object.fromEntries((["list", "cards", "map"] as View[]).map((v) => [v, href({ view: v })])) as Record<View, string>;
  const ctxRow: RowCtx = { weddingId, saved, readOnly: ctx.readOnly, plan, ratingsOn };
  const active = activeFilterCount(f);
  const listId = "dir-list";

  let body: React.ReactNode;
  if (all.length === 0) {
    body = <EmptyState title={`No ${cat.vendorNoun}s listed within ${f.miles} miles yet`}>Public listings are thin for some categories. {f.miles < 50 ? <Link className="underline" href={href({ miles: 50 })}>Look within 50 miles</Link> : null}{f.miles < 50 ? ", or add" : "Add"} one you know in <Link className="underline" href={`${base}/c/${categoryKey}`}>your plan</Link>.</EmptyState>;
  } else if (rows.length === 0) {
    body = <EmptyState title="Nothing matches all of that" action={<Link href={`${path}${query(readFilters({}), { view: f.view }, keep)}`} className="btn btn-secondary btn-sm">Clear filters</Link>}>{all.length} {all.length === 1 ? "listing is" : "listings are"} nearby, but none pass every filter you picked.</EmptyState>;
  } else if (f.view === "cards") {
    body = <CardsView rows={rows} ctx={ctxRow} />;
  } else if (f.view === "map") {
    const plotted = rows.filter((r) => !r.googleOnly);
    body = (
      <div className="grid gap-4 @split:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] @split:items-start">
        <div className="@split:sticky @split:top-6 @split:order-2">
          <DirectoryMap listId={listId} home={home} homeLabel={`Your wedding: ${where}`}
            points={plotted.map((r) => ({ id: r.id, n: rows.indexOf(r) + 1, name: r.name, lat: r.lat, lng: r.lng, dist: distanceText(r.distanceKm), href: placeHref(weddingId, r.id) }))} />
          <p className="mt-2 text-xs text-text-muted">The brass pin is {where}. Numbers match the list.{rows.length > plotted.length ? ` ${rows.length - plotted.length} found only on Google Maps aren't pinned.` : ""} Map © OpenStreetMap contributors, OpenFreeMap.</p>
        </div>
        <div id={listId} className="dir-map-list min-w-0 @split:order-1"><TableView rows={rows} f={f} ctx={{ ...ctxRow }} numbered sortHref={(k) => href(sortChange(f, k))} /></div>
      </div>
    );
  } else {
    body = <div id={listId}><TableView rows={rows} f={f} ctx={ctxRow} sortHref={(k) => href(sortChange(f, k))} /></div>;
  }

  return (
    <div className="page-wide">
      {header}
      <Toolbar action={path} keep={keep} f={f} types={types} active={active} viewHrefs={viewHrefs} ratingsOn={ratingsOn} />
      {all.length > 0 && (
        <p className="mb-3 flex flex-wrap items-baseline gap-x-3 gap-y-1 text-sm text-text-muted" aria-live="polite">
          <span><span className="num font-bold text-text">{rows.length}</span> of <span className="num">{all.length}</span> within <span className="num">{f.miles}</span> miles, {SORT_LABEL[f.sort].toLowerCase()} {DIR_TEXT[f.sort][f.dir === "asc" ? 0 : 1]}</span>
          {active > 0 && <Link href={`${path}${query(readFilters({}), { view: f.view }, keep)}`} scroll={false} className="text-primary hover:underline">Clear filters</Link>}
        </p>
      )}
      {body}
      {extra}
      <SourceLine ratingsOn={ratingsOn} />
    </div>
  );
}

function SourceLine({ ratingsOn }: { ratingsOn: boolean }) {
  return (
    <p className="mt-6 max-w-[80ch] text-xs text-text-muted">
      Listings come from public business data (Overture Maps){ratingsOn ? <> and <GoogleMaps />. Ratings, review counts, photos and $ levels are Google&apos;s, shown live and not stored</> : ""}. A price marked &ldquo;on their website&rdquo; was read from the business&apos;s own site. You pick the order; nobody pays to be listed or ranked here. Saving never contacts anyone.
      {!ratingsOn && googleConfigured === false ? " Ratings and photos appear once Google Maps reviews are connected." : ""}
    </p>
  );
}

export function DirectorySuspense({ children }: { children: React.ReactNode }) {
  return <Suspense fallback={<p className="text-sm text-text-muted">Looking nearby…</p>}>{children}</Suspense>;
}
