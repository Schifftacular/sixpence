import Link from "next/link";
import { SaveToBoard } from "@/components/boards/board-forms";
import type { IdeaPhoto } from "@/lib/explore/feeds/types";

export const SHELVES = [
  { key: "", name: "Photos" },
  { key: "real-weddings", name: "Real weddings" },
  { key: "trends", name: "Trends" },
  { key: "traditions", name: "Traditions" },
  { key: "videos", name: "Videos" },
  { key: "palettes", name: "Colors and fonts" },
  { key: "music", name: "Music" },
  { key: "readings", name: "Readings" },
  { key: "drinks", name: "Drinks" },
  { key: "honeymoon", name: "Honeymoon" },
] as const;

export function ShelfNav({ weddingId, current }: { weddingId: string; current: string }) {
  const base = `/w/${weddingId}/explore/ideas`;
  return (
    <nav aria-label="Kinds of ideas" className="-mx-4 mb-5 flex gap-2 overflow-x-auto px-4 pb-1">
      {SHELVES.map((s) => (
        <Link key={s.key} href={s.key ? `${base}/${s.key}` : base} className={`chip chip-toggle shrink-0 ${s.key === current ? "chip-success" : ""}`} aria-current={s.key === current ? "page" : undefined}>{s.name}</Link>
      ))}
    </nav>
  );
}

/** Masonry grid of hotlinked photos, each with its required credit and a save button. */
export function PhotoGrid({ photos, weddingId, readOnly, categoryKey }: { photos: IdeaPhoto[]; weddingId: string; readOnly: boolean; categoryKey?: string }) {
  return (
    <ul className="columns-2 gap-3 sm:columns-3">
      {photos.map((ph) => (
        <li key={ph.id} className="relative mb-3 break-inside-avoid overflow-hidden rounded-[var(--radius-md)] bg-surface-sunken">
          <a href={ph.pageUrl} target="_blank" rel="noopener noreferrer">
            {/* eslint-disable-next-line @next/next/no-img-element -- hotlinked from the source, as their terms require */}
            <img src={ph.thumb} alt={ph.alt} loading="lazy" className="block w-full" width={ph.width} height={ph.height} style={{ height: "auto" }} />
          </a>
          {!readOnly && (
            <div className="absolute top-2 right-2">
              <SaveToBoard weddingId={weddingId} compact item={{ kind: "photo", title: ph.alt.slice(0, 200), imageUrl: ph.thumb, credit: ph.credit.slice(0, 200), sourceUrl: ph.pageUrl, categoryKey, photoId: ph.id }} />
            </div>
          )}
          <a href={ph.creditUrl} target="_blank" rel="noopener noreferrer" className="absolute right-0 bottom-0 left-0 bg-gradient-to-t from-black/70 px-2 pt-4 pb-1 text-[11px] leading-tight text-white">
            {ph.credit}
          </a>
        </li>
      ))}
    </ul>
  );
}

export function Unavailable({ children }: { children: React.ReactNode }) {
  return <p className="card card-pad text-sm text-text-muted">{children}</p>;
}

export function Credit({ children }: { children: React.ReactNode }) {
  return <p className="mt-4 text-xs text-text-muted">{children}</p>;
}

export function IdeasHeader({ title, sub, weddingId, shelf }: { title: string; sub: string; weddingId: string; shelf: string }) {
  return (
    <>
      <Link href={`/w/${weddingId}/explore`} className="btn btn-quiet -ml-2 mb-2">← Explore</Link>
      <h1 className="h-page mb-1">{title}</h1>
      <p className="mb-4 text-text-muted">{sub}</p>
      <ShelfNav weddingId={weddingId} current={shelf} />
    </>
  );
}
