import { List as ListIcon, Map as MapIcon } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { DirectoryNav, NoLocation, SourceNote } from "@/components/explore/explore-bits";
import { PlaceList, PlaceMap } from "@/components/explore/place-bits";
import { Loading } from "@/components/shell/page-bits";
import { EmptyState } from "@/components/ui/status";
import { placesNear, savedPlaces } from "@/lib/explore/load";
import { formatMoney } from "@/lib/money";
import { categoryBenchmark } from "@/lib/plan/benchmarks";
import { CATEGORIES } from "@/lib/plan/templates";
import { createClient } from "@/lib/supabase/server";
import { loadWedding } from "@/lib/wedding";

export default function ExploreVendorsPage({ params, searchParams }: PageProps<"/w/[weddingId]/explore/vendors">) {
  return (
    <Suspense fallback={<Loading />}>
      <ExploreVendors params={params} searchParams={searchParams} />
    </Suspense>
  );
}

const VENDOR_CATS = CATEGORIES.filter((c) => !["venue", "other", "favors"].includes(c.key));

async function ExploreVendors({ params, searchParams }: { params: Promise<{ weddingId: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { weddingId } = await params;
  const sp = await searchParams;
  if (sp.cat === "venue") redirect(`/w/${weddingId}/explore/venues${sp.view === "map" ? "?view=map" : ""}`);
  const ctx = await loadWedding(weddingId);
  const base = `/w/${weddingId}`;
  const cat = VENDOR_CATS.find((c) => c.key === sp.cat) ?? VENDOR_CATS.find((c) => !ctx.byCategory[c.key]?.committed) ?? VENDOR_CATS[0];
  const view = sp.view === "map" ? "map" : "list";
  const { lat, lng } = ctx.wedding;
  const href = (k: string, v = view) => `${base}/explore/vendors?cat=${k}${v === "map" ? "&view=map" : ""}`;

  let body: React.ReactNode;
  if (lat == null || lng == null) body = <NoLocation weddingId={weddingId} />;
  else {
    const [places, saved] = await Promise.all([placesNear({ lat, lng, category: cat.key, kind: "vendor", limit: 40 }), savedPlaces(weddingId)]);
    if (places.length === 0) body = <EmptyState title={`No ${cat.vendorNoun}s listed near you yet`}>Public listings are thin for some categories. You can still add one you know in <Link className="underline" href={`${base}/c/${cat.key}`}>Your vendors</Link>.</EmptyState>;
    else body = (
      <div className={view === "map" ? "grid gap-4 @3xl:grid-cols-2" : ""}>
        {view === "map" && <PlaceMap places={places.slice(0, 20)} home={{ lat, lng }} homeLabel={ctx.wedding.location_text ?? "your wedding"} />}
        <PlaceList places={view === "map" ? places.slice(0, 20) : places} weddingId={weddingId} saved={saved} readOnly={ctx.readOnly} numbered={view === "map"} />
      </div>
    );
  }

  // Budget fit: the couple's plan next to the typical range for their size.
  let fit: React.ReactNode = null;
  if (ctx.money) {
    const supabase = await createClient();
    const { data: bc } = await supabase.from("budget_category").select("target_amount").eq("wedding_id", weddingId).eq("key", cat.key).maybeSingle();
    const b = categoryBenchmark(cat.key, ctx.wedding.guest_estimate ?? 100);
    const committed = ctx.byCategory[cat.key]?.committed ?? 0;
    fit = (
      <p className="card card-pad mb-4 text-sm">
        {committed > 0 ? <>You&apos;ve already booked {cat.name.toLowerCase()} for <span className="money">{formatMoney(committed)}</span>. </> : null}
        <Link href={`${base}/c/${cat.key}`} className="text-primary hover:underline">Your plan</Link>: <strong className="money">{formatMoney(Number(bc?.target_amount ?? 0))}</strong>
        {b ? <> · typical for your size <span className="money">{formatMoney(b.low)}–{formatMoney(b.high)}</span></> : null}.{" "}
        <Link href={`${base}/explore/cost`} className="text-primary hover:underline">What things cost</Link>
      </p>
    );
  }

  return (
    <div className="page-wide">
      <h1 className="h-page mb-1">{cat.name}</h1>
      <p className="mb-4 text-text-muted">{ctx.wedding.location_text ? `Around ${ctx.wedding.location_text}, closest first.` : "Closest first."}</p>
      <DirectoryNav weddingId={weddingId} current={cat.key} view={view} booked={new Set(Object.keys(ctx.byCategory).filter((k) => ctx.byCategory[k].committed > 0))} />
      {fit}
      <div className="mb-3 flex gap-2" role="group" aria-label="View">
        <Link href={href(cat.key, "list")} className={`chip chip-toggle ${view === "list" ? "chip-on" : ""}`} aria-current={view === "list" ? "page" : undefined}><ListIcon size={15} strokeWidth={1.75} aria-hidden />List</Link>
        <Link href={href(cat.key, "map")} className={`chip chip-toggle ${view === "map" ? "chip-on" : ""}`} aria-current={view === "map" ? "page" : undefined}><MapIcon size={15} strokeWidth={1.75} aria-hidden />Map</Link>
      </div>
      {body}
      <SourceNote />
    </div>
  );
}
