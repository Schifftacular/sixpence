// Reception Table Studio: the design model and the rules that couple its parts.
// Pure and framework-free so the rules are testable and the agent planner can reuse them.
// Spec: docs/table-studio.md ("the table is the menu").

export type VenueKey = "ballroom" | "barn" | "garden" | "loft" | "studio";
export type Shape = "round" | "square" | "rectangle" | "oval";
export type ChairStyle = "chiavari" | "crossback" | "ghost" | "folding";
export type FrameFinish = "gold" | "silver" | "wood" | "white" | "black" | "clear";
export type Drop = "floor" | "lap" | "bare";
export type Fabric = "linen" | "satin" | "velvet" | "sequin" | "gauze";
export type Layer = "none" | "runner" | "overlay";
export type NapkinFold = "flat" | "pocket" | "fan" | "knot";
export type Metal = "gold" | "silver" | "copper" | "black";
export type FlatwareStyle = "classic" | "modern" | "hammered";
export type Charger = "none" | "metal" | "rattan" | "glass" | "wood";
export type Glaze = "white" | "ivory" | "speckled" | "sage" | "charcoal";
export type Glasses = "water" | "wine" | "full";
export type GlassTint = "clear" | "smoke" | "amber" | "blush";
export type CpType = "none" | "low" | "tall" | "garland" | "bud" | "tree";
export type Vessel = "ceramic" | "glass" | "metal" | "stone";
export type Bloom = "garden" | "roses" | "wild" | "greens";
export type Palette = "match" | "white" | "blush" | "jewel" | "sunset";
export type Candles = "none" | "votives" | "tapers" | "pillars" | "mixed";
export type Flame = "warm" | "amber" | "white";
export type Overhead = "venue" | "chandeliers" | "string" | "lanterns" | "pinspots";
/** The 13 things you can place on a table by hand. */
export type ItemKind = "low" | "tall" | "garland" | "bud" | "tree" | "votive" | "taper" | "pillar" | "lantern" | "hurricane" | "candelabra" | "floatbowl" | "number";
/**
 * One placed piece. x and z are inches from the table's centre; rot is degrees.
 * `auto` marks pieces the studio arranged (a centerpiece type or a lighting recipe); pieces without it were placed by hand
 * and are never replaced. Linked copies (Repeat, Mirror) share `link`; fx and fz say which way a copy moves when its twin does.
 */
export type Item = { id: string; kind: ItemKind; x: number; z: number; rot: number; auto?: "cp" | "light"; link?: string; fx?: 1 | -1; fz?: 1 | -1 };
export type StepKey = "venue" | "table" | "linens" | "setting" | "centerpieces" | "lighting" | "reveal";

export type Design = {
  version: 1;
  venue: { key: VenueKey; houseLights: number; floor: string; uplight: string };
  table: {
    guests: number;
    shape: Shape;
    /** Round: diameter. Others: length. Inches. */
    length: number;
    /** Square: same as length. Round: same as length. Inches. */
    width: number;
    seats: number;
    /** true once seats were set by hand; resizing then stops re-suggesting. */
    seatsByHand: boolean;
    seatEnds: boolean;
    chair: ChairStyle;
    frame: FrameFinish;
    cushion: string | null;
  };
  linens: {
    drop: Drop;
    fabric: Fabric;
    cloth: string;
    layer: Layer;
    layerFabric: "gauze" | "satin" | "sequin" | "linen";
    layerColor: string;
    runnerWidth: number;
    napkinFold: NapkinFold;
    napkinColor: string;
    /** Colors picked by hand are never overwritten by suggestions. */
    locked: { layerColor: boolean; napkinColor: boolean; glaze?: boolean };
  };
  setting: {
    /** One metal across flatware, charger, plate rim and glass rim. A slot set to a metal is unlinked; null follows `metal`. */
    metal: Metal;
    flatwareMetal: Metal | null;
    chargerMetal: Metal | null;
    rimMetal: Metal | null;
    glassMetal: Metal | null;
    flatware: FlatwareStyle;
    pieces: 2 | 3 | 5;
    charger: Charger;
    glaze: Glaze;
    plateRim: boolean;
    glasses: Glasses;
    glassTint: GlassTint;
    glassRim: boolean;
    menuCard: boolean;
    placeCard: boolean;
  };
  centerpiece: {
    cpType: CpType;
    /** A second type mixed in. It shares blooms, palette and fullness, so nothing is asked twice. */
    cpSecond: "none" | "bud" | "low" | "garland";
    vessel: Vessel;
    bloom: Bloom;
    palette: Palette;
    fullness: 1 | 2 | 3;
    /** Height of tall pieces at the bloom line, inches. */
    cpHeight: number;
    /** true once a centerpiece was moved or removed by hand; the studio then stops re-arranging them. */
    cpByHand: boolean;
    /** Everything placed on the table: centerpieces and lights. */
    items: Item[];
  };
  lighting: {
    candles: Candles;
    candleCount: 1 | 2 | 3;
    /** null follows the place setting's metal. */
    holderMetal: Metal | null;
    flame: Flame;
    flicker: boolean;
    taperHeight: number;
    lightByHand: boolean;
    /** Room-wide, so these three ignore the mode switch. */
    overhead: Overhead;
    recipe: string | null;
    /** Lights set by hand are never overwritten by a recipe. */
    locked: { overhead: boolean; dimmer: boolean; candles: boolean };
  };
  /** "Just this one" changes, layered over the style above. See Scope below. */
  overrides: Overrides;
};

// ---------- Scope: All or Just this one ----------
// The studio has one mode switch. In All, a change restyles every table and seat and clears any
// one-off changes to that same thing. In Just this one, it lands on the selected table or chair only.
// Layout (venue, guests, shape, size, seat count) is always shared, so it ignores the switch.

export type Mode = "all" | "one";
export type Selection = { table: number; seat: number | null };
const LINEN_KEYS = ["drop", "fabric", "cloth", "layer", "layerFabric", "layerColor", "runnerWidth", "napkinFold", "napkinColor"] as const;
const CHAIR_KEYS = ["chair", "frame", "cushion"] as const;
export const SETTING_KEYS = ["metal", "flatwareMetal", "chargerMetal", "rimMetal", "glassMetal", "flatware", "pieces", "charger", "glaze", "plateRim", "glasses", "glassTint", "glassRim", "menuCard", "placeCard"] as const;
export const CP_KEYS = ["cpType", "cpSecond", "vessel", "bloom", "palette", "fullness", "cpHeight", "cpByHand", "items"] as const;
export const LIGHT_KEYS = ["candles", "candleCount", "holderMetal", "flame", "flicker", "taperHeight", "lightByHand"] as const;
/** Everything that can differ from one table to the next. */
export const TABLE_FIELDS = [...LINEN_KEYS, ...CHAIR_KEYS, ...SETTING_KEYS, ...CP_KEYS, ...LIGHT_KEYS] as const;
/** Everything that can differ from one seat to the next: the chair, the napkin and the place setting. */
export const SEAT_FIELDS = [...CHAIR_KEYS, "napkinFold", "napkinColor", ...SETTING_KEYS] as const;
export type TableField = (typeof TABLE_FIELDS)[number];
export type SeatField = (typeof SEAT_FIELDS)[number];
export type TableStyle = Pick<Design["linens"], (typeof LINEN_KEYS)[number]> & Pick<Design["table"], (typeof CHAIR_KEYS)[number]> &
  Pick<Design["setting"], (typeof SETTING_KEYS)[number]> & Pick<Design["centerpiece"], (typeof CP_KEYS)[number]> & Pick<Design["lighting"], (typeof LIGHT_KEYS)[number]>;
export type SeatStyle = Pick<TableStyle, SeatField>;
export type Overrides = { tables: Record<string, Partial<TableStyle>>; seats: Record<string, Partial<SeatStyle>> };
export const seatKey = (table: number, seat: number) => `${table}:${seat}`;

// ---------- Steps ----------

export const STEPS: { key: StepKey; label: string; phase: 1 | 2 | 4 }[] = [
  { key: "venue", label: "Venue", phase: 1 },
  { key: "table", label: "Table", phase: 1 },
  { key: "linens", label: "Linens", phase: 1 },
  { key: "setting", label: "Place setting", phase: 2 },
  { key: "centerpieces", label: "Centerpieces", phase: 2 },
  { key: "lighting", label: "Lighting", phase: 2 },
  { key: "reveal", label: "Reveal", phase: 4 },
];
/** Steps that work in this build. The rest show on the rail as "coming next". */
export const BUILT_PHASE = 4;
export const stepReady = (k: StepKey) => (STEPS.find((s) => s.key === k)?.phase ?? 9) <= BUILT_PHASE;

// ---------- Catalog ----------

export type Swatch = { key: string; name: string; hex: string };

/** All 14 cloth swatches ("See all"). */
export const SWATCHES: Swatch[] = [
  { key: "ivory", name: "Ivory", hex: "#F4EEE1" },
  { key: "white", name: "White", hex: "#FBFBF8" },
  { key: "champagne", name: "Champagne", hex: "#E9D9B8" },
  { key: "blush", name: "Blush", hex: "#EFCFC4" },
  { key: "dusty-rose", name: "Dusty rose", hex: "#C99A92" },
  { key: "sage", name: "Sage", hex: "#A9B9A0" },
  { key: "eucalyptus", name: "Eucalyptus", hex: "#7F9583" },
  { key: "dusty-blue", name: "Dusty blue", hex: "#9DB1C4" },
  { key: "navy", name: "Navy", hex: "#2B3550" },
  { key: "emerald", name: "Emerald", hex: "#2F5A47" },
  { key: "burgundy", name: "Burgundy", hex: "#6A2732" },
  { key: "terracotta", name: "Terracotta", hex: "#B86A4B" },
  { key: "charcoal", name: "Charcoal", hex: "#3B3D42" },
  { key: "black", name: "Black", hex: "#1C1C1F" },
];
export const swatchByHex = (hex: string) => SWATCHES.find((s) => s.hex.toLowerCase() === hex.toLowerCase());
export const colorName = (hex: string) => swatchByHex(hex)?.name ?? "Custom";

export type Venue = { key: VenueKey; name: string; blurb: string; houseLights: number; swatches: string[] };
export const VENUES: Venue[] = [
  { key: "ballroom", name: "Ballroom", blurb: "Cream walls, chandeliers, parquet", houseLights: 0.55, swatches: ["ivory", "champagne", "blush", "navy", "burgundy", "white"] },
  { key: "barn", name: "Barn", blurb: "Timber beams and string lights", houseLights: 0.45, swatches: ["ivory", "sage", "terracotta", "dusty-blue", "eucalyptus", "charcoal"] },
  { key: "garden", name: "Garden tent", blurb: "White canopy over a lawn", houseLights: 0.75, swatches: ["white", "blush", "sage", "dusty-blue", "champagne", "dusty-rose"] },
  { key: "loft", name: "City loft", blurb: "Brick, steel windows, concrete", houseLights: 0.5, swatches: ["charcoal", "black", "ivory", "emerald", "terracotta", "white"] },
  { key: "studio", name: "Studio", blurb: "A blank set with colored uplights", houseLights: 0.6, swatches: ["white", "ivory", "black", "navy", "emerald", "blush"] },
];
export const venueFor = (k: VenueKey) => VENUES.find((v) => v.key === k)!;
export const venueSwatches = (k: VenueKey) => venueFor(k).swatches.map((s) => SWATCHES.find((w) => w.key === s)!);

export const SHAPES: { key: Shape; name: string }[] = [
  { key: "round", name: "Round" },
  { key: "square", name: "Square" },
  { key: "rectangle", name: "Banquet" },
  { key: "oval", name: "Oval" },
];

export type SizePreset = { label: string; length: number; width: number; seatEnds?: boolean };
/** Rental sizes. Labels pair size and seats ("60 in · 8") so the two never read as separate sliders. */
export const SIZE_PRESETS: Record<Shape, SizePreset[]> = {
  round: [
    { label: "48 in", length: 48, width: 48 },
    { label: "60 in", length: 60, width: 60 },
    { label: "66 in", length: 66, width: 66 },
    { label: "72 in", length: 72, width: 72 },
  ],
  square: [
    { label: "36 in", length: 36, width: 36 },
    { label: "48 in", length: 48, width: 48 },
    { label: "60 in", length: 60, width: 60 },
  ],
  rectangle: [
    { label: "6 ft", length: 72, width: 30 },
    { label: "8 ft", length: 96, width: 30 },
    { label: "8 ft, ends seated", length: 96, width: 40, seatEnds: true },
  ],
  oval: [
    { label: "7 ft", length: 84, width: 48 },
    { label: "8 ft", length: 96, width: 54 },
  ],
};

export const GUEST_PRESETS = [50, 80, 120, 150, 200];

export const CHAIRS: { key: ChairStyle; name: string }[] = [
  { key: "chiavari", name: "Chiavari" },
  { key: "crossback", name: "Cross-back" },
  { key: "ghost", name: "Ghost" },
  { key: "folding", name: "Garden folding" },
];
export const FRAMES: { key: FrameFinish; name: string; hex: string }[] = [
  { key: "gold", name: "Gold", hex: "#C9A15A" },
  { key: "silver", name: "Silver", hex: "#C4C7CC" },
  { key: "wood", name: "Fruitwood", hex: "#8A5A36" },
  { key: "white", name: "White", hex: "#F2F0EA" },
  { key: "black", name: "Black", hex: "#222225" },
  { key: "clear", name: "Clear", hex: "#E8EEF2" },
];
export const CUSHIONS: { name: string; hex: string | null }[] = [
  { name: "None", hex: null },
  { name: "Ivory", hex: "#F1EBDD" },
  { name: "Sage", hex: "#A9B9A0" },
  { name: "Blush", hex: "#EFCFC4" },
  { name: "Charcoal", hex: "#4A4C52" },
];

export const FABRICS: { key: Fabric; name: string; note: string }[] = [
  { key: "linen", name: "Linen", note: "Soft, matte weave" },
  { key: "satin", name: "Satin", note: "Liquid sheen" },
  { key: "velvet", name: "Velvet", note: "Deep, plush pile" },
  { key: "sequin", name: "Sequin", note: "Catches every candle" },
  { key: "gauze", name: "Gauze", note: "Sheer and airy" },
];
export const DROPS: { key: Drop; name: string; note: string }[] = [
  { key: "floor", name: "Floor length", note: "Hides the legs" },
  { key: "lap", name: "Lap length", note: "About 10 in over the edge" },
  { key: "bare", name: "Bare table", note: "Show the wood" },
];
export const LAYERS: { key: Layer; name: string }[] = [
  { key: "none", name: "None" },
  { key: "runner", name: "Runner" },
  { key: "overlay", name: "Overlay" },
];
export const FOLDS: { key: NapkinFold; name: string }[] = [
  { key: "flat", name: "Flat fold" },
  { key: "pocket", name: "Pocket" },
  { key: "fan", name: "Standing fan" },
  { key: "knot", name: "Loose knot" },
];

// ---------- Defaults and looks ----------

export const DEFAULT_DESIGN: Design = {
  version: 1,
  venue: { key: "ballroom", houseLights: 0.55, floor: "#D9D3C8", uplight: "#E8B66A" },
  table: { guests: 120, shape: "round", length: 60, width: 60, seats: 8, seatsByHand: false, seatEnds: false, chair: "chiavari", frame: "gold", cushion: "#F1EBDD" },
  linens: {
    drop: "floor", fabric: "linen", cloth: "#F4EEE1",
    layer: "runner", layerFabric: "gauze", layerColor: "#E9D9B8", runnerWidth: 16,
    napkinFold: "pocket", napkinColor: "#A9B9A0",
    locked: { layerColor: false, napkinColor: false },
  },
  setting: {
    metal: "gold", flatwareMetal: null, chargerMetal: null, rimMetal: null, glassMetal: null,
    flatware: "classic", pieces: 3, charger: "metal", glaze: "white", plateRim: true,
    glasses: "wine", glassTint: "clear", glassRim: false, menuCard: true, placeCard: false,
  },
  centerpiece: { cpType: "low", cpSecond: "none", vessel: "ceramic", bloom: "garden", palette: "match", fullness: 2, cpHeight: 30, cpByHand: false, items: [] },
  lighting: {
    candles: "mixed", candleCount: 2, holderMetal: null, flame: "warm", flicker: true, taperHeight: 10, lightByHand: false,
    overhead: "venue", recipe: null, locked: { overhead: false, dimmer: false, candles: false },
  },
  overrides: { tables: {}, seats: {} },
};

export type LinenLook = { key: string; name: string; apply: Partial<Design["linens"]> };
/** One-tap linen looks, the first thing the Linens step offers. */
export const LINEN_LOOKS: LinenLook[] = [
  { key: "classic-ivory", name: "Classic Ivory Linen", apply: { drop: "floor", fabric: "linen", cloth: "#F4EEE1", layer: "none", napkinFold: "pocket", napkinColor: "#A9B9A0" } },
  { key: "blush-satin", name: "Blush Satin", apply: { drop: "floor", fabric: "satin", cloth: "#EFCFC4", layer: "none", napkinFold: "fan", napkinColor: "#FBFBF8" } },
  { key: "moody-velvet", name: "Moody Velvet", apply: { drop: "floor", fabric: "velvet", cloth: "#2F5A47", layer: "none", napkinFold: "knot", napkinColor: "#E9D9B8" } },
  { key: "bare-gauze", name: "Bare Wood + Gauze Runner", apply: { drop: "bare", fabric: "linen", layer: "runner", layerFabric: "gauze", layerColor: "#F4EEE1", runnerWidth: 18, napkinFold: "flat", napkinColor: "#A9B9A0" } },
  { key: "sequin-glam", name: "Sequin Glam Overlay", apply: { drop: "floor", fabric: "satin", cloth: "#2B3550", layer: "overlay", layerFabric: "sequin", layerColor: "#E9D9B8", napkinFold: "pocket", napkinColor: "#E9D9B8" } },
];

// ---------- Seating rules ----------

const COMFORT_IN = 24; // inches of edge per guest that feels comfortable
const TIGHT_IN = 22;

/** Edge length available for seating, in inches. */
export function seatingEdge(shape: Shape, length: number, width: number, seatEnds: boolean): number {
  switch (shape) {
    case "round": return Math.PI * length;
    case "square": return 4 * length;
    case "rectangle": return 2 * length + (seatEnds ? 2 * width : 0);
    case "oval": {
      const a = length / 2, b = width / 2; // Ramanujan
      return Math.PI * (3 * (a + b) - Math.sqrt((3 * a + b) * (a + 3 * b)));
    }
  }
}

/** Seats a table holds at about 24 in per guest (rental-house conventions: 60 in round = 8, 72 in = 10, 8 ft banquet = 8). */
export function suggestSeats(shape: Shape, length: number, width: number, seatEnds: boolean): number {
  switch (shape) {
    case "round": return Math.max(2, Math.floor((Math.PI * length) / 22.5));
    case "square": return Math.max(4, 4 * Math.max(1, Math.floor(length / COMFORT_IN)));
    case "rectangle": return 2 * Math.max(1, Math.floor(length / COMFORT_IN)) + (seatEnds ? 2 : 0);
    case "oval": return Math.max(4, 2 * Math.floor(seatingEdge("oval", length, width, false) / (2 * COMFORT_IN)));
  }
}

export type Comfort = { inchesEach: number; label: "Roomy" | "Comfortable" | "Snug" | "Tight"; warn: boolean };
/** Warns, never blocks. */
export function comfort(t: Pick<Design["table"], "shape" | "length" | "width" | "seats" | "seatEnds">): Comfort {
  const inchesEach = seatingEdge(t.shape, t.length, t.width, t.seatEnds) / Math.max(1, t.seats);
  const r = Math.round(inchesEach);
  if (r >= 30) return { inchesEach: r, label: "Roomy", warn: false };
  if (r >= COMFORT_IN - 1) return { inchesEach: r, label: "Comfortable", warn: false };
  if (r >= TIGHT_IN) return { inchesEach: r, label: "Snug", warn: false };
  return { inchesEach: r, label: "Tight", warn: true };
}

export type TablePlan = { tables: number; full: number; seats: number; remainder: number; text: string };
/** "14 tables of 8, 1 of 6": the remainder stated plainly. */
export function tablePlan(guests: number, seats: number): TablePlan {
  const g = Math.max(0, Math.round(guests));
  const s = Math.max(1, Math.round(seats));
  const full = Math.floor(g / s);
  const remainder = g % s;
  const tables = full + (remainder ? 1 : 0);
  const plural = (n: number) => (n === 1 ? "table" : "tables");
  let text: string;
  if (g === 0) text = "No guests yet";
  else if (!remainder) text = `${full} ${plural(full)} of ${s}`;
  else if (!full) text = `1 table of ${remainder}`;
  else text = `${full} ${plural(full)} of ${s}, 1 of ${remainder}`;
  return { tables, full, seats: s, remainder, text };
}

/** Snap a dragged size to the nearest rental size for the shape. */
export function snapToRental(shape: Shape, length: number): SizePreset {
  const list = SIZE_PRESETS[shape];
  return list.reduce((best, p) => (Math.abs(p.length - length) < Math.abs(best.length - length) ? p : best), list[0]);
}

/** Change size, keeping guests/size/seats coupled. Seats follow the size unless set by hand. */
export function resizeTable(d: Design, size: { length: number; width: number; seatEnds?: boolean }): Design {
  const shape = d.table.shape;
  const width = shape === "round" || shape === "square" ? size.length : size.width;
  const seatEnds = shape === "rectangle" ? !!size.seatEnds : false;
  const seats = d.table.seatsByHand ? d.table.seats : suggestSeats(shape, size.length, width, seatEnds);
  return { ...d, table: { ...d.table, length: size.length, width, seatEnds, seats } };
}

/** Changing shape picks that shape's most common size and re-suggests seats. */
export function setShape(d: Design, shape: Shape): Design {
  const preset = SIZE_PRESETS[shape][shape === "round" ? 1 : shape === "rectangle" ? 1 : 0];
  return resizeTable({ ...d, table: { ...d.table, shape, seatsByHand: false } }, preset);
}

export function setSeats(d: Design, seats: number): Design {
  return { ...d, table: { ...d.table, seats: Math.max(2, Math.min(24, Math.round(seats))), seatsByHand: true } };
}

export function sizeLabel(t: Design["table"]): string {
  if (t.shape === "round") return `${t.length} in round`;
  if (t.shape === "square") return `${t.length} in square`;
  const ft = t.length % 12 === 0 ? `${t.length / 12} ft` : `${t.length} in`;
  return `${ft} ${t.shape === "oval" ? "oval" : "banquet"}`;
}

// ---------- Linen color suggestions ----------

/** For each cloth, a runner/overlay and napkin color that works with it. */
const PAIRINGS: Record<string, { layer: string; napkin: string }> = {
  ivory: { layer: "champagne", napkin: "sage" },
  white: { layer: "champagne", napkin: "dusty-blue" },
  champagne: { layer: "ivory", napkin: "dusty-rose" },
  blush: { layer: "ivory", napkin: "white" },
  "dusty-rose": { layer: "blush", napkin: "ivory" },
  sage: { layer: "ivory", napkin: "white" },
  eucalyptus: { layer: "ivory", napkin: "champagne" },
  "dusty-blue": { layer: "white", napkin: "ivory" },
  navy: { layer: "champagne", napkin: "champagne" },
  emerald: { layer: "champagne", napkin: "ivory" },
  burgundy: { layer: "champagne", napkin: "blush" },
  terracotta: { layer: "ivory", napkin: "sage" },
  charcoal: { layer: "ivory", napkin: "terracotta" },
  black: { layer: "champagne", napkin: "ivory" },
};
const hexOf = (key: string) => SWATCHES.find((s) => s.key === key)!.hex;

/** Set the cloth color and re-suggest the layer and napkin colors, except any picked by hand. */
export function setClothColor(d: Design, hex: string): Design {
  const key = swatchByHex(hex)?.key ?? nearestSwatch(hex).key;
  const pair = PAIRINGS[key];
  const l = d.linens;
  return {
    ...d,
    linens: {
      ...l,
      cloth: hex,
      layerColor: l.locked.layerColor ? l.layerColor : hexOf(pair.layer),
      napkinColor: l.locked.napkinColor ? l.napkinColor : hexOf(pair.napkin),
    },
  };
}
export function setLayerColor(d: Design, hex: string): Design {
  return { ...d, linens: { ...d.linens, layerColor: hex, locked: { ...d.linens.locked, layerColor: true } } };
}
export function setNapkinColor(d: Design, hex: string): Design {
  return { ...d, linens: { ...d.linens, napkinColor: hex, locked: { ...d.linens.locked, napkinColor: true } } };
}
/** A look replaces everything it names, including hand-picked colors, and clears the locks. */
export function applyLinenLook(d: Design, look: LinenLook): Design {
  return { ...d, linens: { ...d.linens, ...look.apply, locked: { layerColor: false, napkinColor: false } } };
}

function nearestSwatch(hex: string): Swatch {
  const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const [r, g, b] = rgb(hex);
  return SWATCHES.reduce((best, s) => {
    const [r2, g2, b2] = rgb(s.hex), [r3, g3, b3] = rgb(best.hex);
    return (r - r2) ** 2 + (g - g2) ** 2 + (b - b2) ** 2 < (r - r3) ** 2 + (g - g3) ** 2 + (b - b3) ** 2 ? s : best;
  }, SWATCHES[0]);
}

export function setVenue(d: Design, key: VenueKey): Design {
  return { ...d, venue: { ...d.venue, key, houseLights: d.lighting.locked.dimmer ? d.venue.houseLights : venueFor(key).houseLights } };
}

/** Guests are coupled to the table plan; seats stay as they are. */
export function setGuests(d: Design, guests: number): Design {
  return { ...d, table: { ...d.table, guests: Math.max(1, Math.min(1000, Math.round(guests))) } };
}

// ---------- Undo history ----------

export type History = { past: Design[]; present: Design; future: Design[] };
export const startHistory = (d: Design): History => ({ past: [], present: d, future: [] });
/** Push a change. A change with the same `coalesce` key as the last one (a slider drag) replaces it in place. */
export function commit(h: History, next: Design, coalesce?: string, lastKey?: string): History {
  if (JSON.stringify(next) === JSON.stringify(h.present)) return h;
  if (coalesce && coalesce === lastKey && h.past.length) return { past: h.past, present: next, future: [] };
  return { past: [...h.past.slice(-79), h.present], present: next, future: [] };
}
export const undo = (h: History): History =>
  h.past.length ? { past: h.past.slice(0, -1), present: h.past[h.past.length - 1], future: [h.present, ...h.future] } : h;
export const redo = (h: History): History =>
  h.future.length ? { past: [...h.past, h.present], present: h.future[0], future: h.future.slice(1) } : h;

// ---------- Saved drafts ----------

/** Accepts only a well-formed design (drafts come from localStorage and may be stale). */
export function parseDesign(raw: unknown): Design | null {
  if (!raw || typeof raw !== "object") return null;
  const d = raw as Partial<Design>;
  if (d.version !== 1 || !d.venue || !d.table || !d.linens) return null;
  if (!VENUES.some((v) => v.key === d.venue!.key) || !SHAPES.some((s) => s.key === d.table!.shape)) return null;
  return {
    ...DEFAULT_DESIGN,
    venue: { ...DEFAULT_DESIGN.venue, ...d.venue },
    table: { ...DEFAULT_DESIGN.table, ...d.table },
    linens: { ...DEFAULT_DESIGN.linens, ...d.linens, locked: { ...DEFAULT_DESIGN.linens.locked, ...d.linens.locked } },
    setting: { ...DEFAULT_DESIGN.setting, ...d.setting },
    centerpiece: { ...DEFAULT_DESIGN.centerpiece, ...d.centerpiece, items: Array.isArray(d.centerpiece?.items) ? d.centerpiece.items : [] },
    lighting: { ...DEFAULT_DESIGN.lighting, ...d.lighting, locked: { ...DEFAULT_DESIGN.lighting.locked, ...d.lighting?.locked } },
    overrides: { tables: { ...d.overrides?.tables }, seats: { ...d.overrides?.seats } },
  };
}

/** Starting design for a wedding: the styled default, sized to the wedding's guest estimate when there is one. */
export function initialDesign(guestEstimate: number | null): Design {
  return guestEstimate && guestEstimate > 0 ? setGuests(DEFAULT_DESIGN, guestEstimate) : DEFAULT_DESIGN;
}

// ---------- Scoped edits ----------

const SECTION_OF: Record<string, "linens" | "table" | "setting" | "centerpiece" | "lighting"> = Object.fromEntries([
  ...LINEN_KEYS.map((k) => [k, "linens"]), ...CHAIR_KEYS.map((k) => [k, "table"]), ...SETTING_KEYS.map((k) => [k, "setting"]),
  ...CP_KEYS.map((k) => [k, "centerpiece"]), ...LIGHT_KEYS.map((k) => [k, "lighting"]),
]);
const pick = <T extends object>(o: T, keys: readonly string[]) => Object.fromEntries(keys.map((k) => [k, (o as Record<string, unknown>)[k]]));

/** The shared style every table starts from. */
export function baseStyle(d: Design): TableStyle {
  return { ...pick(d.linens, LINEN_KEYS), ...pick(d.table, CHAIR_KEYS), ...pick(d.setting, SETTING_KEYS), ...pick(d.centerpiece, CP_KEYS), ...pick(d.lighting, LIGHT_KEYS) } as TableStyle;
}
/** What one table actually looks like: shared style plus its own changes. */
export function tableStyle(d: Design, table: number): TableStyle {
  return { ...baseStyle(d), ...d.overrides.tables[String(table)] };
}
/** What one seat looks like: its table's style plus its own changes. */
export function seatStyle(d: Design, table: number, seat: number): SeatStyle {
  return { ...(pick(tableStyle(d, table), SEAT_FIELDS) as SeatStyle), ...d.overrides.seats[seatKey(table, seat)] };
}

const isSeatField = (k: string): k is SeatField => (SEAT_FIELDS as readonly string[]).includes(k);
const isTableField = (k: string): k is TableField => (TABLE_FIELDS as readonly string[]).includes(k);

function strip<T extends object>(rec: Record<string, Partial<T>>, keys: string[]) {
  const out: Record<string, Partial<T>> = {};
  for (const [id, o] of Object.entries(rec)) {
    const rest = Object.fromEntries(Object.entries(o).filter(([k]) => !keys.includes(k))) as Partial<T>;
    if (Object.keys(rest).length) out[id] = rest;
  }
  return out;
}

/**
 * Apply a style change in the current mode.
 * All: writes the shared style and clears one-off changes to the same fields everywhere.
 * One with a seat selected: seat fields land on that chair; table fields land on its table.
 * One with only a table selected: everything lands on that table (and clears its seats' changes to those fields).
 */
export function applyStyle(d: Design, patch: Partial<TableStyle>, mode: Mode, sel: Selection): Design {
  const keys = Object.keys(patch);
  if (mode === "all") {
    const next = { ...d, linens: { ...d.linens }, table: { ...d.table }, setting: { ...d.setting }, centerpiece: { ...d.centerpiece }, lighting: { ...d.lighting } };
    for (const [k, v] of Object.entries(patch)) {
      const sec = SECTION_OF[k];
      if (sec) (next[sec] as Record<string, unknown>)[k] = v;
    }
    return { ...next, overrides: { tables: strip(d.overrides.tables, keys), seats: strip(d.overrides.seats, keys) } };
  }
  const tId = String(sel.table);
  const tablePatch: Partial<TableStyle> = {}, seatPatch: Partial<SeatStyle> = {};
  for (const [k, v] of Object.entries(patch)) {
    if (sel.seat !== null && isSeatField(k)) (seatPatch as Record<string, unknown>)[k] = v;
    else if (isTableField(k) || isSeatField(k)) (tablePatch as Record<string, unknown>)[k] = v;
  }
  const tables = { ...d.overrides.tables };
  let seats = { ...d.overrides.seats };
  if (Object.keys(tablePatch).length) {
    tables[tId] = { ...tables[tId], ...tablePatch };
    // A table-wide change replaces that table's chair-by-chair changes to the same fields.
    const prefix = `${tId}:`;
    const tKeys = Object.keys(tablePatch);
    seats = Object.fromEntries(
      Object.entries(seats)
        .map(([id, o]) => [id, id.startsWith(prefix) ? Object.fromEntries(Object.entries(o).filter(([k]) => !tKeys.includes(k))) : o] as const)
        .filter(([, o]) => Object.keys(o).length),
    );
  }
  if (sel.seat !== null && Object.keys(seatPatch).length) {
    const sk = seatKey(sel.table, sel.seat);
    seats[sk] = { ...seats[sk], ...seatPatch };
  }
  return { ...d, overrides: { tables, seats } };
}

/** How many tables and chairs differ from the shared style. */
export function overrideCount(d: Design) {
  return { tables: Object.keys(d.overrides.tables).length, seats: Object.keys(d.overrides.seats).length };
}
/** Put one table (and its chairs) back to the shared style. */
export function resetTable(d: Design, table: number): Design {
  const tables = { ...d.overrides.tables };
  delete tables[String(table)];
  const seats = Object.fromEntries(Object.entries(d.overrides.seats).filter(([id]) => !id.startsWith(`${table}:`)));
  return { ...d, overrides: { tables, seats } };
}
export const resetAll = (d: Design): Design => ({ ...d, overrides: { tables: {}, seats: {} } });

/** The patch for a new cloth color on a given style: re-suggests layer and napkin unless picked by hand. */
export function clothPatch(d: Design, style: TableStyle, hex: string): Partial<TableStyle> {
  const tmp = setClothColor({ ...d, linens: { ...d.linens, cloth: style.cloth, layerColor: style.layerColor, napkinColor: style.napkinColor } }, hex);
  return { cloth: hex, layerColor: tmp.linens.layerColor, napkinColor: tmp.linens.napkinColor };
}

// ---------- Place setting rules ----------

export const METALS: { key: Metal; name: string; hex: string }[] = [
  { key: "gold", name: "Gold", hex: "#C9A15A" },
  { key: "silver", name: "Silver", hex: "#C9CCD1" },
  { key: "copper", name: "Copper", hex: "#B87350" },
  { key: "black", name: "Matte black", hex: "#26262A" },
];
export const metalHex = (m: Metal) => METALS.find((x) => x.key === m)!.hex;
export type MetalSlot = "flatwareMetal" | "chargerMetal" | "rimMetal" | "glassMetal";
export const METAL_SLOTS: { key: MetalSlot; name: string }[] = [
  { key: "flatwareMetal", name: "Flatware" },
  { key: "chargerMetal", name: "Charger" },
  { key: "rimMetal", name: "Plate rim" },
  { key: "glassMetal", name: "Glass rim" },
];
/** The metal each slot actually shows: its own if unlinked, else the shared one. */
export function metalsOf(s: Pick<TableStyle, "metal" | MetalSlot>): Record<MetalSlot, Metal> {
  return { flatwareMetal: s.flatwareMetal ?? s.metal, chargerMetal: s.chargerMetal ?? s.metal, rimMetal: s.rimMetal ?? s.metal, glassMetal: s.glassMetal ?? s.metal };
}
export const FLATWARE: { key: FlatwareStyle; name: string }[] = [
  { key: "classic", name: "Classic" }, { key: "modern", name: "Modern slim" }, { key: "hammered", name: "Hammered" },
];
export const PIECES: { key: 2 | 3 | 5; name: string; note: string }[] = [
  { key: 2, name: "2 pieces", note: "Fork and knife" },
  { key: 3, name: "3 pieces", note: "Adds a spoon" },
  { key: 5, name: "5 pieces", note: "Salad fork and dessert spoon too" },
];
export const CHARGERS: { key: Charger; name: string }[] = [
  { key: "none", name: "No charger" }, { key: "metal", name: "Metal" }, { key: "rattan", name: "Rattan" }, { key: "glass", name: "Glass" }, { key: "wood", name: "Wood slice" },
];
export const GLAZES: { key: Glaze; name: string; hex: string }[] = [
  { key: "white", name: "White", hex: "#FBFAF6" }, { key: "ivory", name: "Ivory", hex: "#F1E9D8" }, { key: "speckled", name: "Speckled", hex: "#E6E0D2" },
  { key: "sage", name: "Sage", hex: "#B7C4AE" }, { key: "charcoal", name: "Charcoal", hex: "#3B3D42" },
];
export const GLASSES: { key: Glasses; name: string; note: string }[] = [
  { key: "water", name: "Water", note: "One glass" }, { key: "wine", name: "Water + wine", note: "Two glasses" }, { key: "full", name: "Water, wine, flute", note: "Three glasses" },
];
export const glassCount = (g: Glasses) => (g === "water" ? 1 : g === "wine" ? 2 : 3);
export const TINTS: { key: GlassTint; name: string; hex: string }[] = [
  { key: "clear", name: "Clear", hex: "#FFFFFF" }, { key: "smoke", name: "Smoke", hex: "#8A8D93" }, { key: "amber", name: "Amber", hex: "#D9A45B" }, { key: "blush", name: "Blush", hex: "#EBC2BB" },
];

export type SettingLook = { key: string; name: string; apply: Partial<Design["setting"]> };
const LINKED = { flatwareMetal: null, chargerMetal: null, rimMetal: null, glassMetal: null };
/** Whole-setting looks, the first thing the Place setting step offers. A look relinks every metal. */
export const SETTING_LOOKS: SettingLook[] = [
  { key: "classic-gold", name: "Classic Gold", apply: { ...LINKED, metal: "gold", flatware: "classic", pieces: 3, charger: "metal", glaze: "white", plateRim: true, glasses: "wine", glassTint: "clear", glassRim: true } },
  { key: "modern-black", name: "Modern Black", apply: { ...LINKED, metal: "black", flatware: "modern", pieces: 3, charger: "none", glaze: "speckled", plateRim: false, glasses: "wine", glassTint: "smoke", glassRim: false } },
  { key: "garden-rattan", name: "Garden Rattan", apply: { ...LINKED, metal: "gold", flatware: "classic", pieces: 3, charger: "rattan", glaze: "ivory", plateRim: false, glasses: "wine", glassTint: "blush", glassRim: false } },
  { key: "vintage-brass", name: "Vintage Brass", apply: { ...LINKED, metal: "copper", flatware: "hammered", pieces: 5, charger: "wood", glaze: "sage", plateRim: true, glasses: "full", glassTint: "amber", glassRim: false } },
  { key: "minimal-steel", name: "Minimal Steel", apply: { ...LINKED, metal: "silver", flatware: "modern", pieces: 2, charger: "glass", glaze: "white", plateRim: false, glasses: "water", glassTint: "clear", glassRim: false } },
];

const luminance = (hex: string) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
/** The default glaze contrasts with the linen: white plates vanish on a white cloth. */
export function suggestGlaze(clothHex: string, bare: boolean): Glaze {
  if (bare) return "white";
  const l = luminance(clothHex);
  return l > 0.92 ? "ivory" : l > 0.8 ? "white" : l < 0.25 ? "white" : "ivory";
}

// ---------- Centerpiece rules ----------

export const CP_TYPES: { key: CpType; name: string; note: string }[] = [
  { key: "low", name: "Low floral", note: "Easy to talk over" },
  { key: "tall", name: "Tall floral", note: "Blooms above eye level" },
  { key: "garland", name: "Garland", note: "Greenery down the middle" },
  { key: "bud", name: "Bud vases", note: "A cluster of small stems" },
  { key: "tree", name: "Blossom tree", note: "A showpiece" },
  { key: "none", name: "None", note: "Candles only" },
];
export const VESSELS: { key: Vessel; name: string }[] = [
  { key: "ceramic", name: "Ceramic" }, { key: "glass", name: "Glass" }, { key: "metal", name: "Metal" }, { key: "stone", name: "Stone" },
];
export const BLOOMS: { key: Bloom; name: string; note: string }[] = [
  { key: "garden", name: "Garden mix", note: "Soft and full" },
  { key: "roses", name: "Roses", note: "Round and classic" },
  { key: "wild", name: "Wildflower", note: "Loose and airy" },
  { key: "greens", name: "Mostly greens", note: "Leafy, few blooms" },
];
export const PALETTES: { key: Palette; name: string; colors: string[] }[] = [
  { key: "match", name: "Matches your linens", colors: [] },
  { key: "white", name: "All white", colors: ["#FBFBF8", "#F4EEE1", "#EDE6D3", "#FFFFFF"] },
  { key: "blush", name: "Blush and cream", colors: ["#EFCFC4", "#F4EEE1", "#D9A9A0", "#F7E3DC"] },
  { key: "jewel", name: "Jewel tones", colors: ["#6A2732", "#7A3E6B", "#2F5A47", "#C99A92"] },
  { key: "sunset", name: "Sunset", colors: ["#E08A5B", "#F0C06A", "#D46A5A", "#F4D9B8"] },
];
/** The four bloom colors for a style. "Matches your linens" is built from the cloth, layer and napkin. */
export function bloomColors(s: Pick<TableStyle, "palette" | "cloth" | "layerColor" | "napkinColor" | "drop">): string[] {
  if (s.palette !== "match") return PALETTES.find((p) => p.key === s.palette)!.colors;
  const soft = (hex: string) => { // dark linens get lifted so the flowers still read as flowers
    if (luminance(hex) > 0.35) return hex;
    const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).map((v) => Math.round(v + (255 - v) * 0.35));
    return "#" + c.map((v) => v.toString(16).padStart(2, "0")).join("").toUpperCase();
  };
  const set = [s.drop === "bare" ? "#F4EEE1" : soft(s.cloth), soft(s.layerColor), soft(s.napkinColor), "#F7F2E7"];
  // If the linens are nearly one color, add a blush so the arrangement isn't flat.
  return new Set(set).size < 3 ? [set[0], set[1], "#EFCFC4", "#F7F2E7"] : set;
}
export const isLong = (shape: Shape) => shape === "rectangle" || shape === "oval";
/** One centerpiece for every four guests on long tables; one in the middle otherwise. */
export const centerpieceCount = (t: Pick<Design["table"], "shape" | "seats">) => (isLong(t.shape) ? Math.max(1, Math.round(t.seats / 4)) : 1);
/** Garland by default on long tables, low floral on round and square. */
export const defaultCenterpiece = (shape: Shape): CpType => (isLong(shape) ? "garland" : "low");
export const CP_HEIGHT = { min: 10, max: 42, fix: 30 };
/** Tall pieces with blooms between 14 and 24 in sit right in the sightline across the table. */
export function blocksConversation(s: Pick<TableStyle, "cpHeight" | "items">): boolean {
  return s.items.some((i) => i.kind === "tall" || i.kind === "tree") && s.cpHeight >= 14 && s.cpHeight <= 24;
}

// ---------- Lighting rules ----------

export const CANDLES: { key: Candles; name: string }[] = [
  { key: "mixed", name: "Tapers + votives" }, { key: "votives", name: "Votives" }, { key: "tapers", name: "Tapers" }, { key: "pillars", name: "Pillars" }, { key: "none", name: "None" },
];
export const FLAMES: { key: Flame; name: string; hex: string }[] = [
  { key: "warm", name: "Warm", hex: "#FFB860" }, { key: "amber", name: "Amber", hex: "#FF9A3C" }, { key: "white", name: "Soft white", hex: "#FFE9C8" },
];
export const OVERHEADS: { key: Overhead; name: string; note: string }[] = [
  { key: "venue", name: "As the room is", note: "Just the venue's own lights" },
  { key: "chandeliers", name: "Chandeliers", note: "Crystal over every table" },
  { key: "string", name: "String lights", note: "Swags of warm bulbs" },
  { key: "lanterns", name: "Paper lanterns", note: "Soft glowing globes" },
  { key: "pinspots", name: "Pin spots", note: "A beam on each centerpiece" },
];
export type Recipe = { key: string; name: string; note: string; venues: VenueKey[]; houseLights: number; overhead: Overhead; candles: Candles; candleCount: 1 | 2 | 3; flame: Flame };
export const RECIPES: Recipe[] = [
  { key: "candlelit", name: "Candlelit Classic", note: "Low room, tapers and votives", venues: ["ballroom"], houseLights: 0.28, overhead: "chandeliers", candles: "mixed", candleCount: 2, flame: "warm" },
  { key: "garden-glow", name: "Garden Glow", note: "String lights and votives", venues: ["garden"], houseLights: 0.36, overhead: "string", candles: "votives", candleCount: 3, flame: "amber" },
  { key: "modern-minimal", name: "Modern Minimal", note: "Pin spots and a few pillars", venues: ["loft", "studio"], houseLights: 0.4, overhead: "pinspots", candles: "pillars", candleCount: 1, flame: "white" },
  { key: "grand-romance", name: "Grand Romance", note: "Chandeliers and many tapers", venues: [], houseLights: 0.22, overhead: "chandeliers", candles: "tapers", candleCount: 3, flame: "warm" },
  { key: "rustic-bistro", name: "Rustic Bistro", note: "Bulbs overhead, amber votives", venues: ["barn"], houseLights: 0.3, overhead: "string", candles: "votives", candleCount: 2, flame: "amber" },
];
/** Recipes with the venue's own first. */
export function recipesFor(venue: VenueKey): Recipe[] {
  return [...RECIPES].sort((a, b) => Number(b.venues.includes(venue)) - Number(a.venues.includes(venue)));
}
/** The dimmer never goes fully dark, so linens and controls stay readable. */
export const DIMMER_FLOOR = 0.12;
