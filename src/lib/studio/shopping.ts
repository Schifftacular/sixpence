// The shopping list: everything on the tables, counted across every table (one-off changes included).
import {
  BLOOMS, CHAIRS, CHARGERS, FABRICS, FLATWARE, FOLDS, FRAMES, GLAZES, METALS, OVERHEADS, PALETTES, TINTS, VESSELS,
  colorName, glassCount, metalsOf, seatStyle, sizeLabel, tablePlan, tableStyle,
  type Design,
} from "./design";
import { ITEM_KINDS, groupOf } from "./items";

export type ShopFocus = "table" | "linens" | "setting" | "centerpieces" | "lighting";
export type ShopRow = { label: string; qty: number; unit?: string };
export type ShopGroup = { key: ShopFocus; title: string; rows: ShopRow[] };

const nameOf = <K extends string>(list: { key: K; name: string }[], k: K) => list.find((x) => x.key === k)?.name ?? k;
const lower = (s: string) => s.toLowerCase();

export function shoppingList(d: Design): ShopGroup[] {
  const plan = tablePlan(d.table.guests, d.table.seats);
  const groups: Record<ShopFocus, Map<string, number>> = { table: new Map(), linens: new Map(), setting: new Map(), centerpieces: new Map(), lighting: new Map() };
  const add = (g: ShopFocus, label: string, n = 1) => groups[g].set(label, (groups[g].get(label) ?? 0) + n);
  const size = sizeLabel(d.table);
  for (let ti = 0; ti < plan.tables; ti++) {
    const seats = ti === plan.tables - 1 && plan.remainder ? plan.remainder : plan.seats;
    const t = tableStyle(d, ti);
    add("table", `${size} table`);
    if (t.drop !== "bare") add("linens", `${colorName(t.cloth)} ${lower(nameOf(FABRICS, t.fabric))} tablecloth, ${t.drop === "floor" ? "floor length" : "lap length"}, for a ${size}`);
    if (t.layer === "runner") add("linens", `${colorName(t.layerColor)} ${t.layerFabric} runner, ${t.runnerWidth} in wide`);
    if (t.layer === "overlay") add("linens", `${colorName(t.layerColor)} ${t.layerFabric} overlay`);
    for (let si = 0; si < seats; si++) {
      const s = seatStyle(d, ti, si);
      const m = metalsOf(s);
      const metal = (k: keyof typeof m) => lower(nameOf(METALS, m[k]));
      add("table", `${nameOf(CHAIRS, s.chair)} chair, ${lower(nameOf(FRAMES, s.frame))}${s.cushion ? " with cushion" : ""}`);
      add("linens", `${colorName(s.napkinColor)} napkin (${lower(nameOf(FOLDS, s.napkinFold))})`);
      add("setting", `${nameOf(FLATWARE, s.flatware)} flatware, ${metal("flatwareMetal")}, ${s.pieces}-piece set`);
      if (s.charger !== "none") add("setting", s.charger === "metal" ? `Charger, ${metal("chargerMetal")}` : `${nameOf(CHARGERS, s.charger)} charger`);
      add("setting", `Dinner plate, ${lower(nameOf(GLAZES, s.glaze))}${s.plateRim ? ` with ${metal("rimMetal")} rim` : ""}`);
      const tint = s.glassTint === "clear" ? "" : `${lower(nameOf(TINTS, s.glassTint))} `;
      const rim = s.glassRim ? `, ${metal("glassMetal")} rim` : "";
      add("setting", `Water glass, ${tint || "clear"}${rim}`.replace(" ,", ","));
      if (glassCount(s.glasses) >= 2) add("setting", `Wine glass, ${tint || "clear"}${rim}`.replace(" ,", ","));
      if (glassCount(s.glasses) >= 3) add("setting", `Champagne flute, ${tint || "clear"}${rim}`.replace(" ,", ","));
      if (s.menuCard) add("setting", "Menu card");
      if (s.placeCard) add("setting", "Place card");
    }
    const flowers = `${lower(nameOf(BLOOMS, t.bloom))}, ${lower(nameOf(PALETTES, t.palette))}`;
    for (const it of t.items) {
      const info = ITEM_KINDS.find((k) => k.key === it.kind)!;
      const g = groupOf(it.kind);
      if (g === "cp") {
        const extra = it.kind === "tall" || it.kind === "tree" ? `, about ${t.cpHeight} in tall` : it.kind === "garland" ? "" : `, ${lower(nameOf(VESSELS, t.vessel))} vessel`;
        add("centerpieces", `${info.name} (${flowers})${extra}`);
      } else if (g === "light") {
        const holder = lower(nameOf(METALS, t.holderMetal ?? t.metal));
        add("lighting", it.kind === "taper" ? `Taper candle, ${t.taperHeight} in, with ${holder} holder` : it.kind === "votive" ? "Votive candle in glass" : it.kind === "candelabra" ? `Candelabra, ${holder}, with 3 tapers` : it.kind === "lantern" ? `Lantern, ${holder}, with pillar candle` : info.key === "pillar" ? "Pillar candle" : info.name);
      } else add("centerpieces", info.name);
    }
  }
  if (d.lighting.overhead !== "venue") add("lighting", `${nameOf(OVERHEADS, d.lighting.overhead)} overhead (ask your venue or lighting vendor)`, 1);
  const titles: Record<ShopFocus, string> = { table: "Tables and chairs", linens: "Linens", setting: "Place setting", centerpieces: "Centerpieces", lighting: "Lighting" };
  return (Object.keys(groups) as ShopFocus[]).map((key) => ({ key, title: titles[key], rows: [...groups[key]].map(([label, qty]) => ({ label, qty })) })).filter((g) => g.rows.length);
}
/** Plain text for copying or sharing. */
export function shoppingText(d: Design): string {
  return shoppingList(d).map((g) => `${g.title}\n${g.rows.map((r) => `  ${r.qty} × ${r.label}`).join("\n")}`).join("\n\n");
}
