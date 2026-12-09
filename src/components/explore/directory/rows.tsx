import { ArrowDown, ArrowUp, ArrowUpDown, Check, ExternalLink, Star } from "lucide-react";
import Link from "next/link";
import { HeartButton, LoversLine } from "@/components/hearts/hearts";
import { CategoryIcon, STROKE } from "@/components/ui/symbols";
import { SaveFromPlace } from "@/components/vendors/vendor-forms";
import { priceFit, type Filters, type Row, type SortKey } from "@/lib/explore/directory";
import { photoSrc, priceLevelText } from "@/lib/explore/google";
import { distanceText } from "@/lib/explore/places";
import { formatMoney } from "@/lib/money";

export type RowCtx = { weddingId: string; saved: Map<string, string>; readOnly: boolean; plan: number; ratingsOn: boolean };

export const placeHref = (weddingId: string, id: string) => `/w/${weddingId}/explore/place/${encodeURIComponent(id)}`;

/** "Google Maps", exactly as Google asks for it beside their content. */
export function GoogleMaps({ className = "" }: { className?: string }) {
  return <span translate="no" className={`gmaps-credit ${className}`}>Google Maps</span>;
}

export function Rating({ r, size = "sm" }: { r: Pick<Row, "rating" | "reviews">; size?: "sm" | "lg" }) {
  if (r.rating == null) return <span className="text-sm text-text-muted">No reviews yet</span>;
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap ${size === "lg" ? "text-lg" : "text-sm"}`}>
      <Star size={size === "lg" ? 18 : 14} strokeWidth={STROKE} fill="currentColor" aria-hidden className="text-primary" />
      <span className="num font-bold">{r.rating.toFixed(1)}</span>
      <span className="num text-text-muted">({r.reviews.toLocaleString("en-US")})<span className="sr-only"> reviews</span></span>
    </span>
  );
}

/** Price as anyone states it: the vendor's own site first, then Google's range or $ level. */
export function Price({ r, plan, detail = true }: { r: Row; plan: number; detail?: boolean }) {
  const range = r.priceRange?.startPrice?.units ? `${formatMoney(Number(r.priceRange.startPrice.units))}${r.priceRange.endPrice?.units ? `–${formatMoney(Number(r.priceRange.endPrice.units))}` : "+"}` : null;
  const level = priceLevelText(r.priceLevel);
  if (r.priceFrom == null && !range && !level) return <span className="text-sm text-text-muted">Ask them</span>;
  const fit = priceFit(r.priceFrom ?? (Number(r.priceRange?.startPrice?.units) || null), plan);
  return (
    <span className="flex flex-col">
      <span className="money text-sm font-bold">{r.priceFrom != null ? `From ${formatMoney(r.priceFrom)}` : range ?? level}</span>
      {detail && <span className="text-xs text-text-muted">{r.priceFrom != null ? "on their website" : <>on <GoogleMaps /></>}</span>}
      {detail && fit && <span className={`text-xs ${fit === "within" ? "text-success" : "text-[var(--over-plan)]"}`}>{fit === "within" ? "Within your plan" : "Above your plan"}</span>}
    </span>
  );
}

function Facts({ r }: { r: Row }) {
  const bits: React.ReactNode[] = [];
  if (r.weddings) bits.push(<span key="w" className="inline-flex items-center gap-1 text-success"><Check size={13} strokeWidth={2.25} aria-hidden />Mentions weddings</span>);
  if (r.capacity) bits.push(<span key="c">Up to <span className="num">{r.capacity}</span> guests</span>);
  if (r.googleOnly) bits.push(<span key="g">Listed on <GoogleMaps /></span>);
  return bits.length ? <span className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-text-muted">{bits}</span> : null;
}

function Actions({ r, ctx }: { r: Row; ctx: RowCtx }) {
  return (
    <span className="flex items-center gap-2">
      {r.website && (
        <a href={r.website} target="_blank" rel="noopener noreferrer" className="btn-icon btn-icon-quiet" aria-label={`${r.name} website (opens in a new tab)`} title="Their website">
          <ExternalLink size={16} strokeWidth={STROKE} aria-hidden />
        </a>
      )}
      {!r.googleOnly && !ctx.readOnly && <HeartButton compact className="shrink-0 shadow-none ring-1 ring-border" item={{ kind: "place", title: r.name, placeId: r.id, categoryKey: r.categoryKey }} />}
      {!r.googleOnly && <SaveFromPlace weddingId={ctx.weddingId} placeId={r.id} categoryKey={r.categoryKey} saved={ctx.saved.has(r.id)} vendorId={ctx.saved.get(r.id)} readOnly={ctx.readOnly} />}
    </span>
  );
}

function SortHead({ k, label, f, href, className = "" }: { k: SortKey; label: React.ReactNode; f: Filters; href: (k: SortKey) => string; className?: string }) {
  const on = f.sort === k;
  const Icon = !on ? ArrowUpDown : f.dir === "asc" ? ArrowUp : ArrowDown;
  return (
    <div role="columnheader" aria-sort={on ? (f.dir === "asc" ? "ascending" : "descending") : "none"} className={className}>
      <Link href={href(k)} scroll={false} replace className={`dir-sort ${on ? "dir-sort-on" : ""}`}>
        {label}
        <Icon size={13} strokeWidth={STROKE} aria-hidden className="shrink-0" />
        <span className="sr-only">{on ? `, sorted ${f.dir === "asc" ? "ascending" : "descending"}. Tap to reverse` : ". Tap to sort"}</span>
      </Link>
    </div>
  );
}

/** The table: every column sorts both ways. On a phone each row folds into two lines. */
export function TableView({ rows, f, sortHref, ctx, numbered }: { rows: Row[]; f: Filters; sortHref: (k: SortKey) => string; ctx: RowCtx; numbered?: boolean }) {
  return (
    <div role="table" aria-label="Vendors" aria-rowcount={rows.length + 1} className={`card dir-table ${ctx.ratingsOn ? "" : "dir-no-ratings"} ${ctx.readOnly ? "dir-read-only" : ""}`}>
      <div role="rowgroup" className="dir-head">
        <div role="row" className="dir-row">
          <SortHead k="name" label="Name" f={f} href={sortHref} className="dir-c-name" />
          {ctx.ratingsOn && <SortHead k="rating" label={<>Rating</>} f={f} href={sortHref} className="dir-c-rating" />}
          {ctx.ratingsOn && <SortHead k="reviews" label="Reviews" f={f} href={sortHref} className="dir-c-reviews" />}
          <SortHead k="price" label="Price" f={f} href={sortHref} className="dir-c-price" />
          <SortHead k="distance" label="Distance" f={f} href={sortHref} className="dir-c-dist" />
          <div role="columnheader" className="dir-c-act"><span className="sr-only">Actions</span></div>
        </div>
      </div>
      <div role="rowgroup" className="divide-rows">
        {rows.map((r, i) => (
          <div role="row" key={r.id} className="dir-row dir-body-row" data-place={r.id}>
            <div role="cell" className="dir-c-name min-w-0">
              <span className="flex min-w-0 items-start gap-3">
                {numbered && <span className="dir-num num" aria-hidden>{i + 1}</span>}
                <span className="min-w-0">
                  <Link href={placeHref(ctx.weddingId, r.id)} className="block font-semibold hover:text-primary hover:underline">{r.name}</Link>
                  <span className="block truncate text-sm text-text-muted">{[r.type, r.town].filter(Boolean).join(" · ")}</span>
                  <Facts r={r} />
                  {!r.googleOnly && <LoversLine matchKey={`place:${r.id}`} className="mt-1" />}
                </span>
              </span>
            </div>
            {ctx.ratingsOn && <div role="cell" className="dir-c-rating"><Rating r={r} /></div>}
            {ctx.ratingsOn && <div role="cell" className="dir-c-reviews num text-sm">{r.reviews ? r.reviews.toLocaleString("en-US") : <span className="text-text-muted">0</span>}</div>}
            <div role="cell" className="dir-c-price"><Price r={r} plan={ctx.plan} /></div>
            <div role="cell" className="dir-c-dist num text-sm">{distanceText(r.distanceKm)}</div>
            <div role="cell" className="dir-c-act"><Actions r={r} ctx={ctx} /></div>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Cards: the cover photo leads. A business without one shows its category mark on linen. */
export function CardsView({ rows, ctx }: { rows: Row[]; ctx: RowCtx }) {
  return (
    <ul className="grid grid-cols-1 gap-4 min-[480px]:grid-cols-2 @3xl:grid-cols-3 @6xl:grid-cols-4 @[100rem]:grid-cols-5">
      {rows.map((r) => (
        <li key={r.id} className="card dir-card flex flex-col overflow-hidden">
          <Link href={placeHref(ctx.weddingId, r.id)} className="dir-cover" tabIndex={-1} aria-hidden>
            {r.photo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={photoSrc(r.photo, 640)} alt="" loading="lazy" decoding="async" />
            ) : (
              <span className="dir-cover-empty"><CategoryIcon k={r.categoryKey} size={28} /></span>
            )}
          </Link>
          <div className="flex flex-1 flex-col gap-2 p-4">
            <div className="min-w-0">
              <Link href={placeHref(ctx.weddingId, r.id)} className="block font-semibold leading-snug hover:text-primary hover:underline">{r.name}</Link>
              <span className="block truncate text-sm text-text-muted">{[r.type, r.town].filter(Boolean).join(" · ")}</span>
            </div>
            <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
              {ctx.ratingsOn && <Rating r={r} />}
              <span className="num text-sm text-text-soft">{distanceText(r.distanceKm)}</span>
            </div>
            <Price r={r} plan={ctx.plan} />
            <Facts r={r} />
            {!r.googleOnly && <LoversLine matchKey={`place:${r.id}`} />}
            <div className="mt-auto pt-2"><Actions r={r} ctx={ctx} /></div>
          </div>
        </li>
      ))}
    </ul>
  );
}
