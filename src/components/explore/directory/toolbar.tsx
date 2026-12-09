"use client";
import { ArrowDownWideNarrow, ArrowUpNarrowWide, LayoutGrid, List as ListIcon, Map as MapIcon, Search, SlidersHorizontal } from "lucide-react";
import Form from "next/form";
import Link from "next/link";
import { useRef, useState } from "react";
import { STROKE } from "@/components/ui/symbols";
import { RADII, SORT_LABEL, SORTS, type Filters, type View } from "@/lib/explore/directory";

const VIEW_META: { key: View; label: string; Icon: typeof ListIcon }[] = [
  { key: "list", label: "List", Icon: ListIcon },
  { key: "cards", label: "Cards", Icon: LayoutGrid },
  { key: "map", label: "Map", Icon: MapIcon },
];

/**
 * Search, filters, sort and view for a directory page. A plain GET form: every change navigates,
 * so the page (and the link you share with your partner) always says exactly what you're looking at.
 */
export function Toolbar({ action, keep, f, types, active, viewHrefs, ratingsOn }: {
  action: string; keep: Record<string, string | null>; f: Filters; types: { key: string; label: string; n: number }[];
  active: number; viewHrefs: Record<View, string>; ratingsOn: boolean;
}) {
  const form = useRef<HTMLFormElement>(null);
  const dirInput = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(active > 0);
  const submit = () => form.current?.requestSubmit();
  const Dir = f.dir === "asc" ? ArrowUpNarrowWide : ArrowDownWideNarrow;
  const dirLabel = { distance: ["Nearest first", "Farthest first"], rating: ["Lowest first", "Highest first"], reviews: ["Fewest first", "Most first"], price: ["Lowest first", "Highest first"], name: ["A to Z", "Z to A"] }[f.sort][f.dir === "asc" ? 0 : 1];

  return (
    <div className="dir-toolbar mb-4">
      <Form ref={form} action={action} replace scroll={false} onChange={(e) => {
          const t = e.target as unknown as HTMLInputElement;
          if (t.type === "search") return; // search waits for Enter
          if (t.name === "sort" && dirInput.current) dirInput.current.value = ""; // a new column starts its natural way
          submit();
        }} className="flex flex-col gap-3">
        {/* Enter in the search box submits through this, not through the flip button below. */}
        <button type="submit" className="sr-only" tabIndex={-1} aria-hidden>Search</button>
        {Object.entries(keep).map(([k, v]) => v && <input key={k} type="hidden" name={k} value={v} />)}
        {f.view !== "list" && <input type="hidden" name="view" value={f.view} />}

        <div className="flex flex-wrap items-end gap-3">
          <label className="relative order-1 min-w-0 basis-full @split:basis-auto @split:flex-[1_1_14rem]">
            <span className="sr-only">Search by name or town</span>
            <Search size={16} strokeWidth={STROKE} aria-hidden className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-text-muted" />
            <input type="search" name="q" defaultValue={f.q} placeholder="Search by name or town" className="input pl-9" enterKeyHint="search" />
          </label>

          <button type="button" className="btn btn-secondary order-2 h-11 @split:hidden" aria-expanded={open} aria-controls="dir-filters" onClick={() => setOpen((o) => !o)}>
            <SlidersHorizontal size={15} strokeWidth={STROKE} aria-hidden />Filters{active > 0 && <span className="num">({active})</span>}
          </button>
          <div id="dir-filters" className={`dir-more-panel order-5 basis-full @split:contents ${open ? "" : "dir-more-closed"}`}>
              <Field label="Within" className="@split:order-2">
                <select name="mi" defaultValue={String(f.miles)} className="input @split:w-28">
                  {RADII.map((m) => <option key={m} value={m}>{m} miles</option>)}
                </select>
              </Field>
              {ratingsOn && (
                <Field label="Rating" className="@split:order-2">
                  <select name="rating" defaultValue={String(f.minRating)} className="input @split:w-32">
                    <option value="0">Any rating</option>
                    <option value="4">4 and up</option>
                    <option value="4.5">4.5 and up</option>
                  </select>
                </Field>
              )}
              {types.length > 1 && (
                <Field label="Kind" className="@split:order-2">
                  <select name="type" defaultValue={f.type ?? ""} className="input @split:w-48">
                    <option value="">All kinds</option>
                    {types.map((t) => <option key={t.key} value={t.key}>{t.label} ({t.n})</option>)}
                  </select>
                </Field>
              )}
              <fieldset className="flex flex-wrap gap-2 @split:order-5">
                <legend className="sr-only">Only show</legend>
                <Toggle name="weddings" on={f.weddings}>Mentions weddings</Toggle>
                <Toggle name="priced" on={f.priced}>Price listed</Toggle>
                {ratingsOn && <Toggle name="reviewed" on={f.reviewed}>Has reviews</Toggle>}
                <Toggle name="web" on={f.website}>Has a website</Toggle>
              </fieldset>
          </div>

          <Field label="Sort by" className="order-3" hideLabelOnPhone>
            <span className="flex items-center gap-1.5">
              <select name="sort" defaultValue={f.sort} className="input w-36" aria-label="Sort by">
                {SORTS.filter((s) => ratingsOn || (s !== "rating" && s !== "reviews")).map((s) => <option key={s} value={s}>{SORT_LABEL[s]}</option>)}
              </select>
              <button type="submit" name="dir" value={f.dir === "asc" ? "desc" : "asc"} className="btn-icon size-11 shrink-0" title={`${dirLabel}. Tap to flip.`}>
                <Dir size={17} strokeWidth={STROKE} aria-hidden />
                <span className="sr-only">{dirLabel}. Flip the order</span>
              </button>
              <input ref={dirInput} type="hidden" name="dir" defaultValue={f.dir} />
            </span>
          </Field>

          <span className="order-4 hidden basis-full @split:block" aria-hidden />

          <nav aria-label="View" className="seg order-6 ml-auto self-center">
            {VIEW_META.map(({ key, label, Icon }) => (
              <Link key={key} href={viewHrefs[key]} scroll={false} replace aria-current={f.view === key ? "page" : undefined} className="seg-item">
                <Icon size={15} strokeWidth={STROKE} aria-hidden />{label}
              </Link>
            ))}
          </nav>
        </div>
        <noscript><button type="submit" className="btn btn-secondary btn-sm self-start">Apply</button></noscript>
      </Form>
    </div>
  );
}

function Field({ label, className = "", hideLabelOnPhone, children }: { label: string; className?: string; hideLabelOnPhone?: boolean; children: React.ReactNode }) {
  return (
    <label className={`flex min-w-0 flex-col gap-1 ${className}`}>
      <span className={`label ${hideLabelOnPhone ? "sr-only @split:not-sr-only" : ""}`}>{label}</span>
      {children}
    </label>
  );
}

function Toggle({ name, on, children }: { name: string; on: boolean; children: React.ReactNode }) {
  return (
    <label className="chip chip-toggle chip-check">
      <input type="checkbox" name={name} value="1" defaultChecked={on} className="sr-only" />
      {children}
    </label>
  );
}
