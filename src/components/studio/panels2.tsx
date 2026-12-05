"use client";
// Trays for the later steps: place setting, centerpieces, lighting, and the placement strip they share.
import { Link2, Link2Off } from "lucide-react";
import {
  BLOOMS, CANDLES, CHARGERS, CP_HEIGHT, CP_TYPES, DIMMER_FLOOR, FLAMES, FLATWARE, GLASSES, GLAZES, METALS, METAL_SLOTS, OVERHEADS, PALETTES, PIECES,
  SETTING_LOOKS, TINTS, VESSELS, blocksConversation, bloomColors, centerpieceCount, isLong, metalHex, metalsOf, recipesFor,
  type Design, type Metal, type TableStyle,
} from "@/lib/studio/design";
import { ITEM_KINDS } from "@/lib/studio/items";
import { applyRecipe } from "@/lib/studio/looks";
import { Chips, Field, FineTune, Option, Row, Swatches, type PanelApi } from "./panels";

const metalList = METALS.map((m) => ({ name: m.name, hex: m.hex }));
const metalByHex = (hex: string | null) => METALS.find((m) => m.hex === hex)!.key;
function Toggle({ checked, onChange, children }: { checked: boolean; onChange: (v: boolean) => void; children: React.ReactNode }) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-md border border-border bg-surface px-3 text-sm">
      <input type="checkbox" className="size-4 accent-[var(--primary)]" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span>{children}</span>
    </label>
  );
}

// ---------- Place setting ----------

export const SETTING_TABS = [
  { key: "look", label: "Looks" },
  { key: "metal", label: "Metal" },
  { key: "flatware", label: "Flatware" },
  { key: "plates", label: "Charger & plate" },
  { key: "glasses", label: "Glasses" },
  { key: "paper", label: "Menu & cards" },
];

function SettingThumb({ s }: { s: TableStyle }) {
  const m = metalsOf(s);
  const glaze = GLAZES.find((g) => g.key === s.glaze)!.hex;
  const charger = s.charger === "none" ? "transparent" : s.charger === "metal" ? metalHex(m.chargerMetal) : s.charger === "rattan" ? "#B58B5A" : s.charger === "wood" ? "#8A5A36" : "#DCE6EA";
  return (
    <span className="relative grid h-16 w-full place-items-center rounded-sm bg-[#EFE9DD]">
      <span className="grid size-13 place-items-center rounded-full" style={{ background: charger }}>
        <span className="size-10 rounded-full border" style={{ background: glaze, borderColor: s.plateRim ? metalHex(m.rimMetal) : "transparent", borderWidth: 2 }} />
      </span>
      <span className="absolute top-3 bottom-3 left-3 w-1 rounded-full" style={{ background: metalHex(m.flatwareMetal) }} />
      <span className="absolute top-3 right-3 bottom-3 w-1 rounded-full" style={{ background: metalHex(m.flatwareMetal) }} />
    </span>
  );
}

export function SettingPanel({ style, setStyle, sub, look }: PanelApi) {
  const m = metalsOf(style);
  return (
    <div className="flex flex-col gap-4">
      {sub === "look" && (
        <Row>
          {SETTING_LOOKS.map((l) => {
            const on = Object.entries(l.apply).every(([k, v]) => style[k as keyof TableStyle] === v);
            return (
              <Option key={l.key} wide selected={on} onClick={() => { setStyle(l.apply, undefined, { lock: ["glaze"] }); look("setting"); }} label={l.name}>
                <SettingThumb s={{ ...style, ...l.apply }} />
              </Option>
            );
          })}
        </Row>
      )}
      {sub === "metal" && (
        <>
          <Field label="One metal for everything" hint="Flatware, charger, plate rim and glass rim follow it.">
            <Swatches list={metalList} value={metalHex(style.metal)} onPick={(hex) => setStyle({ metal: metalByHex(hex) })} size={40} />
          </Field>
          <div className="flex flex-col gap-2">
            {METAL_SLOTS.map((slot) => {
              const own = style[slot.key];
              return (
                <div key={slot.key} className="flex flex-wrap items-center gap-2 rounded-md border border-border bg-surface px-3 py-2">
                  <span className="min-w-20 text-sm font-medium">{slot.name}</span>
                  <button type="button" className="chip chip-toggle" aria-pressed={own === null}
                    aria-label={own === null ? `${slot.name} follows the shared metal. Tap to choose its own.` : `${slot.name} has its own metal. Tap to follow the shared metal.`}
                    onClick={() => setStyle({ [slot.key]: own === null ? m[slot.key] : null } as Partial<TableStyle>)}>
                    {own === null ? <><Link2 size={14} /> Linked</> : <><Link2Off size={14} /> Its own</>}
                  </button>
                  {own !== null && <Swatches list={metalList} value={metalHex(own)} size={28} onPick={(hex) => setStyle({ [slot.key]: metalByHex(hex) } as Partial<TableStyle>)} />}
                </div>
              );
            })}
          </div>
        </>
      )}
      {sub === "flatware" && (
        <>
          <Row>
            {FLATWARE.map((f) => <Option key={f.key} selected={style.flatware === f.key} onClick={() => { setStyle({ flatware: f.key }); look("setting"); }} label={f.name} />)}
          </Row>
          <Row>
            {PIECES.map((p) => <Option key={p.key} selected={style.pieces === p.key} onClick={() => setStyle({ pieces: p.key })} label={p.name} sub={p.note} />)}
          </Row>
        </>
      )}
      {sub === "plates" && (
        <>
          <Field label="Charger"><Chips list={CHARGERS} value={style.charger} onPick={(c) => setStyle({ charger: c })} /></Field>
          <Field label="Plate glaze" hint="Picked to stand out from your linen until you choose one.">
            <Swatches list={GLAZES.map((g) => ({ name: g.name, hex: g.hex }))} value={GLAZES.find((g) => g.key === style.glaze)!.hex}
              onPick={(hex) => setStyle({ glaze: GLAZES.find((g) => g.hex === hex)!.key }, undefined, { lock: ["glaze"] })} />
          </Field>
          <Toggle checked={style.plateRim} onChange={(v) => setStyle({ plateRim: v })}>Metal rim on the plate</Toggle>
        </>
      )}
      {sub === "glasses" && (
        <>
          <Row>
            {GLASSES.map((g) => <Option key={g.key} selected={style.glasses === g.key} onClick={() => setStyle({ glasses: g.key })} label={g.name} sub={g.note} />)}
          </Row>
          <Field label="Tint">
            <Swatches list={TINTS.map((t) => ({ name: t.name, hex: t.hex }))} value={TINTS.find((t) => t.key === style.glassTint)!.hex} onPick={(hex) => setStyle({ glassTint: TINTS.find((t) => t.hex === hex)!.key })} />
          </Field>
          <Toggle checked={style.glassRim} onChange={(v) => setStyle({ glassRim: v })}>Metal rim on the glasses</Toggle>
        </>
      )}
      {sub === "paper" && (
        <>
          <Toggle checked={style.menuCard} onChange={(v) => setStyle({ menuCard: v })}>Menu card at each seat</Toggle>
          <Toggle checked={style.placeCard} onChange={(v) => setStyle({ placeCard: v })}>Place card above each plate</Toggle>
        </>
      )}
    </div>
  );
}

// ---------- Centerpieces ----------

export const CP_TABS = [
  { key: "type", label: "Type" },
  { key: "flowers", label: "Flowers" },
  { key: "arrange", label: "Place by hand" },
];
const FULLNESS = [{ key: "1", name: "Airy" }, { key: "2", name: "Full" }, { key: "3", name: "Lush" }] as const;

export function CenterpiecePanel(api: PanelApi) {
  const { design, style, setStyle, sub, look, setSub } = api;
  const tallOnTable = style.items.some((i) => i.kind === "tall" || i.kind === "tree");
  const blocks = blocksConversation(style);
  const n = centerpieceCount(design.table);
  if (sub === "arrange") return <ArrangePanel {...api} />;
  return (
    <div className="flex flex-col gap-4">
      {sub === "type" && (
        <>
          <Row>
            {CP_TYPES.map((c) => (
              <Option key={c.key} selected={style.cpType === c.key} onClick={() => { setStyle({ cpType: c.key, cpByHand: false }); look("centerpiece"); }} label={c.name} sub={c.note} />
            ))}
          </Row>
          {isLong(design.table.shape) && style.cpType !== "none" && style.cpType !== "garland" && (
            <p className="text-sm text-text-muted">{n} on each table: one for every four guests.</p>
          )}
          {blocks && (
            <div role="status" className="rounded-md border border-[var(--color-brass)] bg-surface p-3 text-sm">
              <p className="font-medium text-text">Blocks conversation</p>
              <p className="text-text-muted">At {style.cpHeight} in, the flowers sit right where guests look across the table.</p>
              <div className="mt-2 flex flex-wrap gap-2">
                <button type="button" className="btn btn-primary btn-sm" onClick={() => setStyle({ cpHeight: CP_HEIGHT.fix })}>Raise to {CP_HEIGHT.fix} in</button>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => setStyle({ cpType: "low", cpByHand: false })}>Switch to low floral</button>
              </div>
            </div>
          )}
          {tallOnTable && (
            <Field label={`Height · ${style.cpHeight} in`} hint="Or drag the brass handle on top of the flowers.">
              <input type="range" min={CP_HEIGHT.min} max={CP_HEIGHT.max} step={1} value={style.cpHeight} className="w-full accent-[var(--primary)]"
                onChange={(e) => setStyle({ cpHeight: Number(e.target.value) }, "cph")} aria-label="Centerpiece height" />
            </Field>
          )}
          {style.cpType !== "none" && (
            <Field label="Mix in a second type" hint="It uses the same flowers and colors.">
              <Chips list={([{ key: "none", name: "None" }, { key: "bud", name: "Bud vases" }, { key: "low", name: "Low floral" }, { key: "garland", name: "Garland" }] as const).filter((x) => x.key !== style.cpType)}
                value={style.cpSecond} onPick={(k) => setStyle({ cpSecond: k, cpByHand: false })} />
            </Field>
          )}
          <button type="button" className="btn btn-secondary self-start" onClick={() => setSub("arrange")}>Move or add pieces by hand</button>
        </>
      )}
      {sub === "flowers" && (
        <>
          <Row>
            {BLOOMS.map((b) => <Option key={b.key} selected={style.bloom === b.key} onClick={() => { setStyle({ bloom: b.key }); look("centerpiece"); }} label={b.name} sub={b.note} />)}
          </Row>
          <Field label="Colors">
            <div className="flex flex-col gap-2">
              {PALETTES.map((p) => {
                const colors = bloomColors({ ...style, palette: p.key });
                return (
                  <button key={p.key} type="button" aria-pressed={style.palette === p.key} onClick={() => setStyle({ palette: p.key })}
                    className={`flex min-h-11 items-center justify-between gap-3 rounded-md border bg-surface px-3 text-left text-sm ${style.palette === p.key ? "border-primary ring-2 ring-primary/30" : "border-border"}`}>
                    <span>{p.name}</span>
                    <span className="flex -space-x-1">{colors.map((c, i) => <span key={i} className="size-5 rounded-full border border-white" style={{ background: c }} />)}</span>
                  </button>
                );
              })}
            </div>
          </Field>
          <Field label="Fullness"><Chips list={[...FULLNESS]} value={String(style.fullness) as "1" | "2" | "3"} onPick={(k) => setStyle({ fullness: Number(k) as 1 | 2 | 3 })} /></Field>
          <FineTune>
            <Field label="Vessel"><Chips list={VESSELS} value={style.vessel} onPick={(v) => setStyle({ vessel: v })} /></Field>
          </FineTune>
        </>
      )}
    </div>
  );
}

// ---------- Lighting ----------

export const LIGHT_TABS = [
  { key: "mood", label: "Mood" },
  { key: "overhead", label: "Overhead" },
  { key: "table", label: "On the table" },
  { key: "glow", label: "Glow" },
  { key: "arrange", label: "Place by hand" },
];
const COUNTS = [{ key: "1", name: "A few" }, { key: "2", name: "Some" }, { key: "3", name: "Lots" }] as const;

export function LightingPanel(api: PanelApi) {
  const { design, style, setStyle, change, sub, look, setSub } = api;
  const L = design.lighting;
  const kept = [L.locked.overhead && "overhead light", L.locked.dimmer && "dimmer", L.locked.candles && "candles"].filter(Boolean) as string[];
  if (sub === "arrange") return <ArrangePanel {...api} />;
  const setLighting = (patch: Partial<Design["lighting"]>, lock: Partial<Design["lighting"]["locked"]> = {}, coalesce?: string) =>
    change({ ...design, lighting: { ...L, ...patch, locked: { ...L.locked, ...lock } } }, coalesce);
  return (
    <div className="flex flex-col gap-4">
      {sub === "mood" && (
        <>
          <Row>
            {recipesFor(design.venue.key).map((r) => (
              <Option key={r.key} wide selected={L.recipe === r.key} onClick={() => { change(applyRecipe(design, r)); look("candle"); }} label={r.name} sub={r.note}>
                <span className="block h-12 w-full rounded-sm" style={{ background: `radial-gradient(circle at 50% 85%, ${FLAMES.find((f) => f.key === r.flame)!.hex} 0%, rgba(30,36,48,${1 - r.houseLights}) 70%)`, backgroundColor: "#6b5a48" }} />
              </Option>
            ))}
          </Row>
          {kept.length > 0 && (
            <p className="text-sm text-text-muted">
              A mood won&apos;t change what you set yourself: {kept.join(", ")}.
              <button type="button" className="ml-1 text-primary underline-offset-2 hover:underline" onClick={() => setLighting({}, { overhead: false, dimmer: false, candles: false })}>Let moods change everything</button>
            </p>
          )}
        </>
      )}
      {sub === "overhead" && (
        <Row>
          {OVERHEADS.map((o) => <Option key={o.key} wide selected={L.overhead === o.key} onClick={() => { setLighting({ overhead: o.key }, { overhead: true }); look("overheadLight"); }} label={o.name} sub={o.note} />)}
        </Row>
      )}
      {sub === "table" && (
        <>
          <Field label="Candles"><Chips list={CANDLES} value={style.candles} onPick={(c) => { setStyle({ candles: c, lightByHand: false }, undefined, { lightLock: ["candles"] }); look("candle"); }} /></Field>
          {style.candles !== "none" && (
            <Field label="How many"><Chips list={[...COUNTS]} value={String(style.candleCount) as "1" | "2" | "3"} onPick={(k) => setStyle({ candleCount: Number(k) as 1 | 2 | 3, lightByHand: false }, undefined, { lightLock: ["candles"] })} /></Field>
          )}
          <Field label="Holder finish" hint={style.holderMetal === null ? "Follows your flatware metal." : undefined}>
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" className="chip chip-toggle" aria-pressed={style.holderMetal === null} onClick={() => setStyle({ holderMetal: style.holderMetal === null ? style.metal : null })}>
                {style.holderMetal === null ? <><Link2 size={14} /> Linked</> : <><Link2Off size={14} /> Its own</>}
              </button>
              {style.holderMetal !== null && <Swatches list={metalList} value={metalHex(style.holderMetal)} size={28} onPick={(hex) => setStyle({ holderMetal: metalByHex(hex) as Metal })} />}
            </div>
          </Field>
          <button type="button" className="btn btn-secondary self-start" onClick={() => setSub("arrange")}>Place lights by hand</button>
        </>
      )}
      {sub === "glow" && (
        <>
          <Field label="Flame color"><Swatches list={FLAMES.map((f) => ({ name: f.name, hex: f.hex }))} value={FLAMES.find((f) => f.key === style.flame)!.hex} onPick={(hex) => setStyle({ flame: FLAMES.find((f) => f.hex === hex)!.key }, undefined, { lightLock: ["candles"] })} /></Field>
          <Field label="Flame"><Chips list={[{ key: "flicker", name: "Flicker" }, { key: "steady", name: "Steady" }] as const} value={style.flicker ? "flicker" : "steady"} onPick={(k) => setStyle({ flicker: k === "flicker" })} /></Field>
          <Field label={`Dimmer · ${Math.round(design.venue.houseLights * 100)}%`} hint="It never goes fully dark, so the linens stay readable.">
            <input type="range" min={DIMMER_FLOOR} max={1} step={0.01} value={design.venue.houseLights} className="w-full accent-[var(--primary)]" aria-label="Dimmer"
              onChange={(e) => change({ ...design, venue: { ...design.venue, houseLights: Number(e.target.value) }, lighting: { ...L, locked: { ...L.locked, dimmer: true } } }, "house")} />
          </Field>
          <FineTune>
            <Field label={`Taper height · ${style.taperHeight} in`}>
              <input type="range" min={6} max={18} step={1} value={style.taperHeight} className="w-full accent-[var(--primary)]" aria-label="Taper height"
                onChange={(e) => setStyle({ taperHeight: Number(e.target.value) }, "taperh")} />
            </Field>
          </FineTune>
        </>
      )}
    </div>
  );
}

// ---------- Placing pieces ----------

export function ArrangePanel({ style, setStyle, place }: PanelApi) {
  const hand = style.items.filter((i) => !i.auto).length;
  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-text-muted">
        {place.arm ? <>Tap the table to place a <span className="font-medium text-text">{ITEM_KINDS.find((k) => k.key === place.arm)!.name.toLowerCase()}</span>. Each tap places another.</>
          : "Tap an item, then tap the table. Drag a piece to move it, or tap it for more."}
      </p>
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 lg:mx-0 lg:flex-wrap lg:px-0" role="group" aria-label="Things to place">
        {ITEM_KINDS.map((k) => (
          <button key={k.key} type="button" aria-pressed={place.arm === k.key} onClick={() => { place.setArm(place.arm === k.key ? null : k.key); place.setSel(null); }}
            className={`flex shrink-0 items-center gap-1.5 rounded-pill border px-3 py-2 text-sm ${place.arm === k.key ? "border-primary bg-primary text-on-primary" : "border-border bg-surface text-text"}`}>
            <span className="size-2 rounded-full" style={{ background: k.group === "cp" ? "#A9B9A0" : k.group === "light" ? "#E2B25A" : "#9DB1C4" }} />
            {k.name}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        {place.arm && <button type="button" className="btn btn-primary btn-sm" onClick={() => place.setArm(null)}>Done placing</button>}
        {(style.cpByHand || style.lightByHand || hand > 0) && (
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => { setStyle({ cpByHand: false, lightByHand: false, items: [] }); place.setSel(null); }}>Arrange it for me again</button>
        )}
      </div>
    </div>
  );
}
