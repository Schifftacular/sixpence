import { ExternalLink, MapPin, StickyNote } from "lucide-react";
import Link from "next/link";
import { HeartButton, LoversLine, TwoHearts } from "@/components/hearts/hearts";
import { EmbedFrame } from "@/components/ideas/embed-frame";
import { PaletteFromPhoto } from "@/components/ideas/palette-from-photo";
import type { HeartItem, HeartPayload, HeartState } from "@/lib/hearts";
import { categoryName } from "@/lib/plan/templates";

// The pieces of Saved: the "You both loved" shelf and the cards. No data loading here.

export type SavedKind = "photo" | "place" | "note" | "link" | "embed" | "design";
export type SavedRow = {
  id: string; kind: SavedKind; title: string; image_url: string | null; credit: string | null; source_url: string | null;
  place_id: string | null; category_key: string | null; note: string | null; match_key: string | null; payload: HeartPayload | null;
};
export type SavedItem = SavedRow & { state: HeartState; matchedAt: string | null };

const dayFmt = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

/** The shelf at the top of Saved: things you both loved, newest match first. */
export function BothShelf({ items, base, partnerName }: { items: SavedItem[]; base: string; partnerName: string }) {
  return (
    <section id="both" aria-labelledby="both-h" className="relative -mx-4 mb-7 scroll-mt-24 overflow-hidden bg-[var(--color-ink)] px-4 pt-5 pb-5 text-[var(--color-linen)] sm:mx-0 sm:rounded-[var(--radius-md)] sm:px-5">
      <div aria-hidden className="pointer-events-none absolute -top-24 -right-16 size-64 rounded-full bg-[radial-gradient(circle,color-mix(in_srgb,var(--color-brass)_38%,transparent),transparent_70%)]" />
      <div className="relative mb-4 flex items-end justify-between gap-3">
        <div>
          <h2 id="both-h" className="flex items-center gap-2.5 font-display text-2xl leading-tight">
            <TwoHearts size={26} className="text-[var(--color-brass)]" /> You both loved
          </h2>
          <p className="mt-1 text-sm text-[color-mix(in_srgb,var(--color-linen)_70%,transparent)]">
            {items.length === 1 ? `One thing you and ${partnerName} agree on.` : `${items.length} things you and ${partnerName} agree on. Good places to start deciding.`}
          </p>
        </div>
      </div>
      <ul className="relative -mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-1 [scrollbar-width:thin] sm:-mx-5 sm:px-5">
        {items.map((i, n) => (
          <li key={i.id} className="w-[11.5rem] shrink-0 snap-start sm:w-52" style={{ animationDelay: `${n * 60}ms` }}>
            <div className="match-card group relative flex h-full flex-col overflow-hidden rounded-[14px] bg-[linear-gradient(110deg,transparent_40%,color-mix(in_srgb,var(--color-brass)_22%,transparent)_50%,transparent_60%)] bg-[length:250%_100%] p-[1.5px]">
              <div className="flex h-full flex-col overflow-hidden rounded-[13px] bg-surface text-text ring-1 ring-[color-mix(in_srgb,var(--color-brass)_55%,transparent)]">
                <Visual i={i} base={base} tall={false} />
                <div className="mt-auto flex items-center justify-between gap-2 px-3 py-2">
                  <span className="text-[11px] text-text-muted tabular-nums">Matched {i.matchedAt ? dayFmt.format(new Date(i.matchedAt)) : ""}</span>
                  {i.category_key && <span className="truncate text-[11px] text-[var(--accent-text)]">{categoryName(i.category_key)}</span>}
                </div>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

function heartItem(i: SavedItem): HeartItem {
  return {
    kind: i.kind, title: i.title, imageUrl: i.image_url ?? undefined, sourceUrl: i.source_url ?? undefined, placeId: i.place_id ?? undefined,
    categoryKey: i.category_key ?? undefined, credit: i.credit ?? undefined, note: i.note ?? undefined, matchKey: i.match_key ?? undefined,
  };
}

export function SavedCard({ i, base, canHeart }: { i: SavedItem; base: string; canHeart: boolean }) {
  const both = i.state === "both";
  return (
    <li className={`card relative mb-3 break-inside-avoid overflow-hidden ${both ? "ring-1 ring-[color-mix(in_srgb,var(--accent)_60%,transparent)]" : ""}`}>
      <Visual i={i} base={base} tall />
      <div className="flex min-h-11 items-center justify-between gap-2 border-t border-border px-3 py-1.5">
        {i.match_key ? <LoversLine matchKey={i.match_key} /> : <span />}
        {canHeart && <HeartButton compact quiet className="size-9 shrink-0 shadow-none" item={heartItem(i)} />}
      </div>
    </li>
  );
}

/** What the saved thing looks like: a photo, a palette, a studio picture, a place or a note. */
function Visual({ i, base, tall }: { i: SavedItem; base: string; tall: boolean }) {
  const p = i.payload;
  if (p?.type === "palette") {
    return (
      <div className="flex flex-col gap-2 p-3">
        <div className={`flex overflow-hidden rounded-[10px] ${tall ? "h-16" : "aspect-[4/3]"}`} aria-hidden>
          {p.colors.map((c, n) => <span key={`${c}${n}`} className="flex-1" style={{ background: c }} />)}
        </div>
        <Link href={`${base}/explore/tools/palette`} className="text-sm font-medium hover:underline">{i.title.replace(/^Palette:\s*/, "")}</Link>
      </div>
    );
  }
  if (i.kind === "design" && p && (p.type === "table" || p.type === "attire")) {
    const href = p.type === "table" ? `${base}/studio` : `${base}/attire/${p.attireKind}`;
    const label = p.type === "table" ? "Table design" : "Attire look";
    return (
      <Link href={href} className="block">
        {p.thumb ? (
          // eslint-disable-next-line @next/next/no-img-element -- a small picture made in the studio
          <img src={p.thumb} alt={`${label}: ${i.title}`} loading="lazy" className={`block w-full object-cover ${tall ? "aspect-[4/5]" : "aspect-square"}`} />
        ) : <span className={`grid w-full place-items-center bg-[var(--color-blush)]/40 text-text-muted ${tall ? "aspect-[4/5]" : "aspect-square"}`}><TwoHearts size={28} filled={false} /></span>}
        <span className="block px-3 pt-2 text-sm font-medium hover:underline">{i.title}</span>
        <span className="block px-3 text-xs text-text-muted">{label}</span>
      </Link>
    );
  }
  if (i.kind === "photo" && i.image_url) {
    return (
      <>
        {/* eslint-disable-next-line @next/next/no-img-element -- hotlinked per Unsplash guidelines */}
        <img src={i.image_url} alt={i.title} loading="lazy" className={tall ? "block w-full" : "block aspect-square w-full object-cover"} />
        {tall && i.credit && <a href={i.source_url ?? "#"} target="_blank" rel="noopener noreferrer" className="block px-3 py-2 text-[11px] text-text-muted">{i.credit}</a>}
        {tall && <PaletteFromPhoto src={i.image_url} />}
      </>
    );
  }
  if (i.kind === "embed" && i.source_url) {
    return tall ? <EmbedFrame url={i.source_url} title={i.title} /> : (
      <a href={i.source_url} target="_blank" rel="noopener noreferrer" className="flex flex-col gap-1 p-3 hover:underline">
        <span className="text-text-muted"><ExternalLink size={16} /></span>
        <span className="line-clamp-3 text-sm font-medium">{i.title}</span>
      </a>
    );
  }
  if (i.kind === "link" && i.source_url) {
    return (
      <a href={i.source_url} target="_blank" rel="noopener noreferrer" className="flex flex-col gap-1 p-3 hover:underline">
        <span className="text-text-muted"><ExternalLink size={16} /></span>
        <span className="line-clamp-3 font-medium">{i.title}</span>
        {i.credit && <span className="text-xs text-text-muted">{i.credit}</span>}
      </a>
    );
  }
  if (!tall) {
    const inner = (
      <span className="flex aspect-square w-full flex-col justify-between bg-[color-mix(in_srgb,var(--color-blush)_45%,var(--surface))] p-3">
        <span className="text-[var(--color-brass-deep)]">{i.kind === "place" ? <MapPin size={18} /> : <StickyNote size={18} />}</span>
        <span className="line-clamp-4 font-display text-lg leading-snug text-text">{i.title}</span>
      </span>
    );
    return i.kind === "place" && i.place_id ? <Link href={`${base}/explore/place/${encodeURIComponent(i.place_id)}`} className="block hover:opacity-95">{inner}</Link> : inner;
  }
  return (
    <div className="flex flex-col gap-1 p-3">
      <span className="text-text-muted">{i.kind === "place" ? <MapPin size={16} /> : <StickyNote size={16} />}</span>
      {i.kind === "place" && i.place_id ? (
        <Link href={`${base}/explore/place/${encodeURIComponent(i.place_id)}`} className="font-medium hover:underline">{i.title}</Link>
      ) : <p className={`font-medium ${tall ? "" : "line-clamp-3 text-sm"}`}>{i.title}</p>}
      {tall && i.note && <p className="text-sm whitespace-pre-wrap text-text-muted">{i.note}</p>}
      {tall && i.category_key && <span className="chip chip-muted mt-1 self-start">{categoryName(i.category_key)}</span>}
    </div>
  );
}
