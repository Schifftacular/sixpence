"use client";
// The tray contents for each step: 3 to 6 curated choices first, fine-tune and the full catalog behind a tap.
import { Check, Minus, Plus } from "lucide-react";
import { useState } from "react";
import {
  CHAIRS, CUSHIONS, DROPS, FABRICS, FOLDS, FRAMES, GUEST_PRESETS, LAYERS, LINEN_LOOKS, SHAPES, SIZE_PRESETS, SWATCHES, VENUES,
  clothPatch, colorName, comfort, resizeTable, setGuests, setSeats, setShape, setVenue, suggestSeats, tablePlan, venueSwatches,
  type Design, type ItemKind, type Mode, type Shape, type TableStyle,
} from "@/lib/studio/design";

export type PanelApi = {
  design: Design;
  /** The style of whatever the mode points at: every table, one table, or one chair. */
  style: TableStyle;
  /** Layout change (always applies to every table). */
  change: (next: Design, coalesce?: string) => void;
  /** Style change in the current mode. */
  setStyle: (patch: Partial<TableStyle>, coalesce?: string, opts?: { lock?: ("layerColor" | "napkinColor" | "glaze")[]; clearLocks?: boolean; lightLock?: ("overhead" | "dimmer" | "candles")[] }) => void;
  /** Lets a panel ask the camera to look closer (e.g. at the weave). */
  look: (where: "cloth" | "chair" | "room" | "table" | "linens" | "setting" | "centerpiece" | "candle" | "arrange" | "overheadLight") => void;
  mode: Mode;
  /** The placement tool's state: the armed item and the selected piece. */
  place: { arm: ItemKind | null; setArm: (k: ItemKind | null) => void; sel: string | null; setSel: (id: string | null) => void };
  sub: string;
  setSub: (s: string) => void;
  fromEstimate: boolean;
};

// ---------- Small parts ----------

export function SubTabs({ tabs, value, onChange }: { tabs: { key: string; label: string }[]; value: string; onChange: (k: string) => void }) {
  return (
    <div role="tablist" className="-mx-1 flex gap-1 overflow-x-auto px-1 pb-1">
      {tabs.map((t) => (
        <button key={t.key} role="tab" type="button" aria-selected={value === t.key} onClick={() => onChange(t.key)}
          className="shrink-0 rounded-pill px-3 py-1.5 text-sm font-medium text-text-muted transition aria-selected:bg-primary-soft aria-selected:text-text">
          {t.label}
        </button>
      ))}
    </div>
  );
}

/** A big option card in the tray. */
export function Option({ selected, onClick, children, label, sub, wide }: { selected: boolean; onClick: () => void; children?: React.ReactNode; label: string; sub?: string; wide?: boolean }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={selected}
      className={`relative flex shrink-0 snap-start flex-col items-start gap-2 rounded-md border bg-surface p-2.5 text-left transition lg:w-auto ${wide ? "w-40" : "w-28"} ${selected ? "border-primary ring-2 ring-primary/30" : "border-border hover:border-primary/50"}`}>
      {children}
      <span className="text-sm leading-tight font-medium text-text">{label}</span>
      {sub ? <span className="-mt-1.5 text-xs leading-tight text-text-muted">{sub}</span> : null}
      {selected ? <span className="absolute top-2 right-2 grid size-5 place-items-center rounded-full bg-primary text-on-primary"><Check size={12} /></span> : null}
    </button>
  );
}

export function Row({ children }: { children: React.ReactNode }) {
  return <div className="-mx-4 flex snap-x gap-2.5 overflow-x-auto px-4 pb-1 lg:mx-0 lg:grid lg:grid-cols-3 lg:overflow-visible lg:px-0">{children}</div>;
}

export function Swatches({ list, value, onPick, size = 36 }: { list: { name: string; hex: string | null }[]; value: string | null; onPick: (hex: string | null) => void; size?: number }) {
  return (
    <div className="flex flex-wrap gap-2">
      {list.map((s) => (
        <button key={s.name} type="button" onClick={() => onPick(s.hex)} aria-pressed={value === s.hex} title={s.name} aria-label={s.name}
          style={{ width: size, height: size, background: s.hex ?? "transparent" }}
          className={`grid place-items-center rounded-full border transition ${value === s.hex ? "border-primary ring-2 ring-primary/40" : "border-border"} ${s.hex ? "" : "text-xs text-text-muted"}`}>
          {s.hex ? null : "None"}
        </button>
      ))}
    </div>
  );
}

export function Chips<T extends string>({ list, value, onPick }: { list: { key: T; name: string }[]; value: T; onPick: (k: T) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {list.map((o) => (
        <button key={o.key} type="button" className="chip chip-toggle" aria-pressed={value === o.key} onClick={() => onPick(o.key)}>{o.name}</button>
      ))}
    </div>
  );
}

export function Stepper({ value, onChange, min = 1, max = 999, step = 1, label }: { value: number; onChange: (n: number) => void; min?: number; max?: number; step?: number; label: string }) {
  return (
    <div className="inline-flex items-center gap-1 rounded-pill border border-border bg-surface p-1" role="group" aria-label={label}>
      <button type="button" className="grid size-9 place-items-center rounded-full hover:bg-primary-soft" aria-label={`Fewer ${label}`} onClick={() => onChange(Math.max(min, value - step))}><Minus size={16} /></button>
      <span className="min-w-10 text-center font-medium tabular-nums">{value}</span>
      <button type="button" className="grid size-9 place-items-center rounded-full hover:bg-primary-soft" aria-label={`More ${label}`} onClick={() => onChange(Math.min(max, value + step))}><Plus size={16} /></button>
    </div>
  );
}

export function FineTune({ children, label = "Fine-tune" }: { children: React.ReactNode; label?: string }) {
  return (
    <details className="group rounded-md border border-border bg-surface">
      <summary className="cursor-pointer list-none px-3 py-2.5 text-sm font-medium text-primary">
        <span className="group-open:hidden">{label}</span><span className="hidden group-open:inline">Hide {label.toLowerCase()}</span>
      </summary>
      <div className="flex flex-col gap-4 border-t border-border p-3">{children}</div>
    </details>
  );
}

export function Field({ label, children, hint }: { label: string; children: React.ReactNode; hint?: string }) {
  return (
    <div>
      <p className="label">{label}</p>
      {children}
      {hint ? <p className="hint mt-1">{hint}</p> : null}
    </div>
  );
}

export function ColorInput({ value, onChange, label }: { value: string; onChange: (hex: string) => void; label: string }) {
  return (
    <label className="inline-flex items-center gap-2 text-sm">
      <input type="color" value={value} onChange={(e) => onChange(e.target.value.toUpperCase())} className="size-9 cursor-pointer rounded-full border border-border bg-transparent p-0.5" aria-label={label} />
      <span className="text-text-muted">{label}: {colorName(value)}</span>
    </label>
  );
}

// ---------- Venue ----------

const VENUE_THUMB: Record<string, string> = {
  ballroom: "linear-gradient(160deg,#efe6d6 0%,#d8c39c 55%,#8a6a3a 100%)",
  barn: "linear-gradient(160deg,#6e4b33 0%,#a4744c 50%,#ffcf7a 100%)",
  garden: "linear-gradient(160deg,#f7f4ee 0%,#dfe8f5 45%,#4c6b3a 100%)",
  loft: "linear-gradient(160deg,#1b2a46 0%,#8a4a3a 55%,#8d8b87 100%)",
  studio: "linear-gradient(160deg,#222 0%,#555 50%,#e8b66a 100%)",
};

export function VenuePanel({ design, change }: PanelApi) {
  const v = design.venue;
  return (
    <div className="flex flex-col gap-4">
      <Row>
        {VENUES.map((x) => (
          <Option key={x.key} selected={v.key === x.key} onClick={() => change(setVenue(design, x.key))} label={x.name} sub={x.blurb} wide>
            <span className="block h-16 w-full rounded-sm" style={{ background: VENUE_THUMB[x.key] }} />
          </Option>
        ))}
      </Row>
      <Field label={`House lights · ${Math.round(v.houseLights * 100)}%`} hint="Candles glow brighter as the room dims.">
        <input type="range" min={0.1} max={1} step={0.01} value={v.houseLights} className="w-full accent-[var(--primary)]"
          onChange={(e) => change({ ...design, venue: { ...v, houseLights: Number(e.target.value) }, lighting: { ...design.lighting, locked: { ...design.lighting.locked, dimmer: true } } }, "house")} aria-label="House lights" />
      </Field>
      {v.key === "studio" && (
        <FineTune>
          <ColorInput label="Floor" value={v.floor} onChange={(hex) => change({ ...design, venue: { ...v, floor: hex } }, "floor")} />
          <ColorInput label="Uplights" value={v.uplight} onChange={(hex) => change({ ...design, venue: { ...v, uplight: hex } }, "uplight")} />
        </FineTune>
      )}
    </div>
  );
}

// ---------- Table and seating ----------

function ShapeIcon({ shape }: { shape: Shape }) {
  const common = { fill: "var(--color-blush)", stroke: "var(--text)", strokeWidth: 1.5 };
  return (
    <svg viewBox="0 0 64 40" className="h-12 w-full" aria-hidden>
      {shape === "round" && <circle cx="32" cy="20" r="15" {...common} />}
      {shape === "square" && <rect x="17" y="5" width="30" height="30" rx="2" {...common} />}
      {shape === "rectangle" && <rect x="4" y="12" width="56" height="16" rx="2" {...common} />}
      {shape === "oval" && <ellipse cx="32" cy="20" rx="27" ry="13" {...common} />}
    </svg>
  );
}

export const TABLE_TABS = [
  { key: "guests", label: "Guests" },
  { key: "shape", label: "Shape" },
  { key: "size", label: "Size & seats" },
  { key: "chairs", label: "Chairs" },
];

export function TablePanel(api: PanelApi) {
  const { design, change, setStyle, style, sub, fromEstimate } = api;
  const t = design.table;
  const plan = tablePlan(t.guests, t.seats);
  return (
    <div className="flex flex-col gap-4">
      {sub === "guests" && (
        <>
          <div className="flex flex-wrap items-center gap-2">
            {GUEST_PRESETS.map((g) => (
              <button key={g} type="button" className="chip chip-toggle" aria-pressed={t.guests === g} onClick={() => change(setGuests(design, g))}>{g}</button>
            ))}
            <Stepper label="guests" value={t.guests} step={1} onChange={(n) => change(setGuests(design, n), "guests")} />
          </div>
          <p className="text-sm text-text-muted">{plan.text}.{fromEstimate ? " Starting from your guest estimate." : ""}</p>
        </>
      )}
      {sub === "shape" && (
        <Row>
          {SHAPES.map((s) => (
            <Option key={s.key} selected={t.shape === s.key} onClick={() => change(setShape(design, s.key))} label={s.name}>
              <ShapeIcon shape={s.key} />
            </Option>
          ))}
        </Row>
      )}
      {sub === "size" && (
        <>
          <Row>
            {SIZE_PRESETS[t.shape].map((p) => {
              const seats = suggestSeats(t.shape, p.length, p.width, !!p.seatEnds);
              const on = t.length === p.length && t.width === (t.shape === "round" || t.shape === "square" ? p.length : p.width) && !!p.seatEnds === t.seatEnds;
              return <Option key={p.label} selected={on} onClick={() => change(resizeTable({ ...design, table: { ...t, seatsByHand: false } }, p))} label={`${p.label} · ${seats}`} sub={`${tablePlan(t.guests, seats).tables} tables`} />;
            })}
          </Row>
          <p className="text-sm text-text-muted">Or drag the brass handle on the table edge.</p>
        </>
      )}
      {sub === "chairs" && (
        <>
          <Row>
            {CHAIRS.map((c) => (
              <Option key={c.key} selected={style.chair === c.key} onClick={() => { setStyle({ chair: c.key }); api.look("chair"); }} label={c.name}>
                <ChairIcon style={c.key} />
              </Option>
            ))}
          </Row>
          <Field label="Frame">
            <Swatches list={FRAMES.map((f) => ({ name: f.name, hex: f.hex }))} value={FRAMES.find((f) => f.key === style.frame)?.hex ?? null}
              onPick={(hex) => setStyle({ frame: FRAMES.find((f) => f.hex === hex)!.key })} />
          </Field>
          <Field label="Cushion">
            <Swatches list={CUSHIONS} value={style.cushion} onPick={(hex) => setStyle({ cushion: hex })} />
          </Field>
        </>
      )}
      <FineTune>
        <Field label={t.shape === "round" ? `Diameter · ${t.length} in` : `Length · ${t.length} in`}>
          <input type="range" min={t.shape === "rectangle" || t.shape === "oval" ? 60 : 36} max={t.shape === "rectangle" || t.shape === "oval" ? 144 : 84} step={1} value={t.length} className="w-full accent-[var(--primary)]"
            onChange={(e) => change(resizeTable(design, { length: Number(e.target.value), width: t.width, seatEnds: t.seatEnds }), "len")} aria-label="Table length" />
        </Field>
        {(t.shape === "rectangle" || t.shape === "oval") && (
          <Field label={`Width · ${t.width} in`}>
            <input type="range" min={24} max={60} step={1} value={t.width} className="w-full accent-[var(--primary)]"
              onChange={(e) => change(resizeTable(design, { length: t.length, width: Number(e.target.value), seatEnds: t.seatEnds }), "wid")} aria-label="Table width" />
          </Field>
        )}
        <Field label="Seats at each table" hint={t.seatsByHand ? "Set by hand, so resizing won't change it." : "Follows the table size."}>
          <Stepper label="seats" value={t.seats} min={2} max={24} onChange={(n) => change(setSeats(design, n), "seats")} />
        </Field>
        {t.shape === "rectangle" && (
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={t.seatEnds} onChange={(e) => change(resizeTable(design, { length: t.length, width: t.width, seatEnds: e.target.checked }))} />
            Seat the ends
          </label>
        )}
        <Field label="Exact guest count">
          <input type="number" inputMode="numeric" min={1} max={1000} className="input max-w-32" value={t.guests}
            onChange={(e) => e.target.value && change(setGuests(design, Number(e.target.value)), "guests")} />
        </Field>
      </FineTune>
    </div>
  );
}

function ChairIcon({ style }: { style: string }) {
  const s = { stroke: "var(--text)", strokeWidth: 2, fill: "none", strokeLinecap: "round" as const };
  return (
    <svg viewBox="0 0 40 44" className="h-12 w-full" aria-hidden>
      {style === "chiavari" && <><path d="M12 4v36M28 4v36M12 22h16M12 8h16M12 13h16M12 18h16" {...s} /></>}
      {style === "crossback" && <><path d="M11 4v36M29 4v36M11 22h18M11 6h18M12 7l16 14M28 7L12 21" {...s} /></>}
      {style === "ghost" && <><path d="M12 6q8-4 16 0v16H12zM12 22v18M28 22v18" {...s} strokeDasharray="3 2" /></>}
      {style === "folding" && <><path d="M12 6h16v9H12zM10 40l18-18M30 40L12 22M11 22h18" {...s} /></>}
    </svg>
  );
}

// ---------- Linens ----------

export const LINEN_TABS = [
  { key: "look", label: "Looks" },
  { key: "cloth", label: "Cloth" },
  { key: "layer", label: "Runner & overlay" },
  { key: "napkin", label: "Napkin" },
];

function LookThumb({ apply, base }: { apply: Partial<TableStyle>; base: TableStyle }) {
  const s = { ...base, ...apply };
  return (
    <span className="relative block h-16 w-full overflow-hidden rounded-sm" style={{ background: s.drop === "bare" ? "linear-gradient(90deg,#9a6a43,#b98a5e)" : s.cloth }}>
      {s.layer === "runner" && <span className="absolute inset-y-0 left-1/2 w-5 -translate-x-1/2 opacity-80" style={{ background: s.layerColor }} />}
      {s.layer === "overlay" && <span className="absolute top-1/2 left-1/2 size-12 -translate-1/2 rotate-45 opacity-85" style={{ background: s.layerColor, backgroundImage: s.layerFabric === "sequin" ? "radial-gradient(#fff6 1px, transparent 1.5px)" : undefined, backgroundSize: "4px 4px" }} />}
      <span className="absolute right-2 bottom-2 size-4 rounded-full border border-white/60" style={{ background: s.napkinColor }} />
    </span>
  );
}

export function LinensPanel(api: PanelApi) {
  const { design, style, setStyle, sub, look } = api;
  const [all, setAll] = useState(false);
  const curated = venueSwatches(design.venue.key);
  const list = all ? SWATCHES : curated;
  const sw = (arr: typeof SWATCHES) => arr.map((s) => ({ name: s.name, hex: s.hex }));
  return (
    <div className="flex flex-col gap-4">
      {sub === "look" && (
        <Row>
          {LINEN_LOOKS.map((l) => {
            const on = Object.entries(l.apply).every(([k, v]) => style[k as keyof TableStyle] === v);
            return (
              <Option key={l.key} wide selected={on} onClick={() => setStyle(l.apply, undefined, { clearLocks: true })} label={l.name}>
                <LookThumb apply={l.apply} base={style} />
              </Option>
            );
          })}
        </Row>
      )}
      {sub === "cloth" && (
        <>
          <Row>
            {DROPS.map((d) => (
              <Option key={d.key} selected={style.drop === d.key} onClick={() => setStyle({ drop: d.key })} label={d.name} sub={d.note} />
            ))}
          </Row>
          {style.drop !== "bare" && (
            <>
              <Field label="Fabric">
                <Chips list={FABRICS} value={style.fabric} onPick={(f) => { setStyle({ fabric: f }); look("cloth"); }} />
              </Field>
              <Field label={all ? "Every color" : "Colors for this venue"}>
                <Swatches list={sw(list)} value={style.cloth} onPick={(hex) => setStyle(clothPatch(design, style, hex!))} />
                <button type="button" className="btn-quiet mt-1 text-sm" onClick={() => setAll(!all)}>{all ? "Show fewer" : "See all 14"}</button>
              </Field>
            </>
          )}
          {style.drop === "bare" && <p className="text-sm text-text-muted">The wood shows. Add a runner or overlay under the next tab if you like.</p>}
        </>
      )}
      {sub === "layer" && (
        <>
          <Row>
            {LAYERS.map((x) => (
              <Option key={x.key} selected={style.layer === x.key} onClick={() => setStyle({ layer: x.key })} label={x.name} />
            ))}
          </Row>
          {style.layer !== "none" && (
            <>
              <Field label="Fabric">
                <Chips list={[{ key: "gauze", name: "Gauze" }, { key: "satin", name: "Satin" }, { key: "sequin", name: "Sequin" }, { key: "linen", name: "Linen" }] as const}
                  value={style.layerFabric} onPick={(f) => setStyle({ layerFabric: f })} />
              </Field>
              <Field label="Color" hint="Suggested from your cloth until you pick one yourself.">
                <Swatches list={sw(list)} value={style.layerColor} onPick={(hex) => setStyle({ layerColor: hex! }, undefined, { lock: ["layerColor"] })} />
              </Field>
            </>
          )}
        </>
      )}
      {sub === "napkin" && (
        <>
          <Row>
            {FOLDS.map((f) => (
              <Option key={f.key} selected={style.napkinFold === f.key} onClick={() => setStyle({ napkinFold: f.key })} label={f.name} />
            ))}
          </Row>
          <Field label="Color" hint="Suggested from your cloth until you pick one yourself.">
            <Swatches list={sw(list)} value={style.napkinColor} onPick={(hex) => setStyle({ napkinColor: hex! }, undefined, { lock: ["napkinColor"] })} />
          </Field>
        </>
      )}
      <FineTune>
        <ColorInput label="Cloth" value={style.cloth} onChange={(hex) => setStyle(clothPatch(design, style, hex), "cloth")} />
        <ColorInput label="Runner or overlay" value={style.layerColor} onChange={(hex) => setStyle({ layerColor: hex }, "layerc", { lock: ["layerColor"] })} />
        <ColorInput label="Napkin" value={style.napkinColor} onChange={(hex) => setStyle({ napkinColor: hex }, "napc", { lock: ["napkinColor"] })} />
        {style.layer === "runner" && (
          <Field label={`Runner width · ${style.runnerWidth} in`}>
            <input type="range" min={10} max={30} step={1} value={style.runnerWidth} className="w-full accent-[var(--primary)]"
              onChange={(e) => setStyle({ runnerWidth: Number(e.target.value) }, "runw")} aria-label="Runner width" />
          </Field>
        )}
      </FineTune>
    </div>
  );
}

// ---------- Summary line ----------

export function planChip(d: Design) {
  const plan = tablePlan(d.table.guests, d.table.seats);
  const c = comfort(d.table);
  return { text: `${d.table.guests} guests · ${plan.tables} tables · ${c.inchesEach} in each`, comfort: c, plan };
}
