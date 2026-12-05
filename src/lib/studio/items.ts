// Placing centerpieces and lights: what the studio arranges by itself, and the by-hand tools (move, repeat, mirror).
// Pure, like design.ts. Positions are inches from the table's centre: x along the table, z across it.
import {
  centerpieceCount, isLong, tableStyle,
  type Design, type Item, type ItemKind, type TableStyle,
} from "./design";

type Table = Design["table"];
export type ItemGroup = "cp" | "light" | "other";
/** The strip of 13 things you can place. `r` is the footprint radius in inches. */
export const ITEM_KINDS: { key: ItemKind; name: string; group: ItemGroup; r: number }[] = [
  { key: "low", name: "Low floral", group: "cp", r: 6 },
  { key: "tall", name: "Tall floral", group: "cp", r: 4 },
  { key: "garland", name: "Garland", group: "cp", r: 5 },
  { key: "bud", name: "Bud vases", group: "cp", r: 4 },
  { key: "tree", name: "Blossom tree", group: "cp", r: 5 },
  { key: "votive", name: "Votive", group: "light", r: 1.5 },
  { key: "taper", name: "Taper", group: "light", r: 1.5 },
  { key: "pillar", name: "Pillar", group: "light", r: 2 },
  { key: "lantern", name: "Lantern", group: "light", r: 3 },
  { key: "hurricane", name: "Hurricane", group: "light", r: 3 },
  { key: "candelabra", name: "Candelabra", group: "light", r: 4 },
  { key: "floatbowl", name: "Floating candles", group: "light", r: 4.5 },
  { key: "number", name: "Table number", group: "other", r: 2.5 },
];
export const kindInfo = (k: ItemKind) => ITEM_KINDS.find((x) => x.key === k)!;
export const groupOf = (k: ItemKind) => kindInfo(k).group;

// ---------- Where things fit ----------

/** The part of the top that place settings don't cover, as half-extents (or a radius for round tables). */
export function usable(t: Table): { round: boolean; rx: number; rz: number } {
  const setting = 15; // inches a place setting reaches in from the edge
  if (t.shape === "round") return { round: true, rx: Math.max(3, t.length / 2 - setting), rz: Math.max(3, t.length / 2 - setting) };
  if (t.shape === "square") return { round: false, rx: Math.max(3, t.length / 2 - setting), rz: Math.max(3, t.length / 2 - setting) };
  return { round: t.shape === "oval", rx: Math.max(6, t.length / 2 - (t.seatEnds || t.shape === "oval" ? setting : 5)), rz: Math.max(1.5, t.width / 2 - 13) };
}
/** Pull a point back onto the usable part of the table. */
export function clampToTable(t: Table, x: number, z: number): { x: number; z: number } {
  const u = usable(t);
  if (u.round) {
    const k = Math.hypot(x / u.rx, z / u.rz);
    return k > 1 ? { x: x / k, z: z / k } : { x, z };
  }
  return { x: Math.max(-u.rx, Math.min(u.rx, x)), z: Math.max(-u.rz, Math.min(u.rz, z)) };
}
const round1 = (n: number) => Math.round(n * 10) / 10;

// ---------- What the studio arranges ----------

/** Centres of the centerpieces: one in the middle, or one per four guests along a long table. */
export function centerpieceSpots(t: Table): number[] {
  const n = centerpieceCount(t);
  if (n === 1) return [0];
  const span = usable(t).rx * 2 * 0.86;
  return Array.from({ length: n }, (_, i) => round1(((i + 0.5) / n - 0.5) * span));
}

export function autoCenterpieces(t: Table, s: Pick<TableStyle, "cpType" | "cpSecond">): Item[] {
  const spots = centerpieceSpots(t);
  const out: Item[] = [];
  const add = (kind: ItemKind, x: number, z: number, tag: string) => {
    const p = clampToTable(t, x, z);
    out.push({ id: `cp-${tag}-${out.length}`, kind, x: round1(p.x), z: round1(p.z), rot: 0, auto: "cp" });
  };
  if (s.cpType === "garland") add("garland", 0, 0, "m");
  else if (s.cpType === "tree") (spots.length > 2 ? spots.filter((_, i) => i % 2 === (spots.length % 2 ? 0 : 1) || spots.length < 3) : spots).forEach((x) => add("tree", x, 0, "m"));
  else if (s.cpType !== "none") spots.forEach((x) => add(s.cpType as ItemKind, x, 0, "m"));
  const second = s.cpSecond !== "none" && s.cpSecond !== s.cpType ? s.cpSecond : null;
  if (second === "garland") add("garland", 0, 0, "s");
  else if (second) {
    if (isLong(t.shape)) {
      // Between the main pieces and at both ends.
      const xs = spots.length > 1 ? spots.slice(1).map((x, i) => (x + spots[i]) / 2) : [];
      const end = usable(t).rx * 0.9;
      [-end, ...xs, end].forEach((x) => add(second, x, 0, "s"));
    } else {
      const r = Math.min(usable(t).rx * 0.8, 11);
      [0, 1, 2].forEach((i) => add(second, Math.cos((i / 3) * Math.PI * 2 + 0.5) * r, Math.sin((i / 3) * Math.PI * 2 + 0.5) * r, "s"));
    }
  }
  return out;
}

export function autoLights(t: Table, s: Pick<TableStyle, "candles" | "candleCount" | "cpType">): Item[] {
  if (s.candles === "none") return [];
  const c = s.candleCount - 1;
  const sets: { kind: ItemKind; n: number; r: number }[] =
    s.candles === "votives" ? [{ kind: "votive", n: [3, 5, 7][c], r: 9 }]
    : s.candles === "tapers" ? [{ kind: "taper", n: [2, 3, 5][c], r: 8 }]
    : s.candles === "pillars" ? [{ kind: "pillar", n: [1, 2, 3][c], r: 8.5 }]
    : [{ kind: "taper", n: [2, 3, 3][c], r: 7.5 }, { kind: "votive", n: [2, 3, 5][c], r: 10.5 }];
  const spots = centerpieceSpots(t);
  const u = usable(t);
  const out: Item[] = [];
  const onLine = s.cpType === "garland" || s.cpType === "none";
  sets.forEach((set, si) => {
    if (isLong(t.shape) && onLine) {
      // Along the middle, staggered either side of the garland.
      const total = set.n * spots.length;
      for (let i = 0; i < total; i++) {
        const x = ((i + 0.5) / total - 0.5) * u.rx * 2 * 0.9 + si * 3;
        const p = clampToTable(t, x, (i % 2 ? 1 : -1) * Math.min(u.rz, 4 + si * 1.5));
        out.push({ id: `li-${si}-${i}`, kind: set.kind, x: round1(p.x), z: round1(p.z), rot: 0, auto: "light" });
      }
      return;
    }
    spots.forEach((sx, pi) => {
      for (let i = 0; i < set.n; i++) {
        const a = (i / set.n) * Math.PI * 2 + 0.5 + si * 0.9 + pi * 0.4;
        const r = onLine ? set.r * 0.55 : set.r;
        // On a narrow table the ring flattens into a line beside the centerpiece.
        const p = clampToTable(t, sx + Math.cos(a) * r, Math.sin(a) * Math.min(r, Math.max(u.rz, 1.5)));
        out.push({ id: `li-${si}-${pi}-${i}`, kind: set.kind, x: round1(p.x), z: round1(p.z), rot: 0, auto: "light" });
      }
    });
  });
  return out;
}

/** Items for one style: pieces placed by hand stay; arranged pieces are rebuilt unless that group was touched by hand. */
export function arrange(t: Table, s: TableStyle): Item[] {
  const hand = s.items.filter((i) => !i.auto);
  const cps = s.cpByHand ? s.items.filter((i) => i.auto === "cp") : autoCenterpieces(t, s);
  const lights = s.lightByHand ? s.items.filter((i) => i.auto === "light") : autoLights(t, s);
  return [...cps, ...lights, ...hand].map((i) => ({ ...i, ...clampToTable(t, i.x, i.z) }));
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/**
 * Bring every table's pieces in line with its style and size. Safe to call after any change:
 * it only rebuilds what the studio arranged, and tables styled on their own keep their own arrangement.
 */
export function reflow(d: Design): Design {
  const base = arrange(d.table, { ...tableStyle({ ...d, overrides: { tables: {}, seats: {} } }, 0) });
  let next: Design = same(base, d.centerpiece.items) ? d : { ...d, centerpiece: { ...d.centerpiece, items: base } };
  let tables = next.overrides.tables;
  for (const [id, o] of Object.entries(tables)) {
    const mine = arrange(next.table, tableStyle(next, Number(id)));
    const has = "items" in o;
    if (same(mine, base)) {
      if (has) { const { items: _drop, ...rest } = o; void _drop; tables = { ...tables, [id]: rest }; if (!Object.keys(rest).length) { tables = { ...tables }; delete tables[id]; } }
    } else if (!has || !same(o.items, mine)) tables = { ...tables, [id]: { ...o, items: mine } };
  }
  if (tables !== next.overrides.tables) next = { ...next, overrides: { ...next.overrides, tables } };
  return next;
}

// ---------- By hand ----------

let counter = 0;
const newId = () => `h${Date.now().toString(36)}${(counter++).toString(36)}`;
/** The style patch for a new set of items; touching an arranged piece marks its group as set by hand. */
export function itemsPatch(items: Item[], touched?: Item | null): Partial<TableStyle> {
  const p: Partial<TableStyle> = { items };
  if (touched?.auto === "cp") p.cpByHand = true;
  if (touched?.auto === "light") p.lightByHand = true;
  return p;
}
const byHand = (i: Item): Item => { const { auto: _a, ...rest } = i; void _a; return rest; };

export function placeItem(t: Table, items: Item[], kind: ItemKind, x: number, z: number): { items: Item[]; id: string } {
  const p = clampToTable(t, x, z);
  const id = newId();
  return { items: [...items, { id, kind, x: round1(p.x), z: round1(p.z), rot: 0 }], id };
}
/** Move a piece. Linked copies move with it, each in its own direction. Snaps to the centre lines. */
export function moveItem(t: Table, items: Item[], id: string, x: number, z: number): Item[] {
  const it = items.find((i) => i.id === id);
  if (!it) return items;
  const snap = (v: number) => (Math.abs(v) < 1.2 ? 0 : v);
  const to = clampToTable(t, snap(x), snap(z));
  const dx = (to.x - it.x) * (it.fx ?? 1), dz = (to.z - it.z) * (it.fz ?? 1);
  return items.map((i) => {
    if (i.id !== id && !(it.link && i.link === it.link)) return i;
    const p = i.id === id ? to : clampToTable(t, i.x + dx * (i.fx ?? 1), i.z + dz * (i.fz ?? 1));
    return { ...byHand(i), x: round1(p.x), z: round1(p.z) };
  });
}
export const rotateItem = (items: Item[], id: string, by = 45) => items.map((i) => (i.id === id ? { ...byHand(i), rot: (i.rot + by) % 360 } : i));
export const deleteItem = (items: Item[], id: string) => items.filter((i) => i.id !== id);
export const unlinkItem = (items: Item[], id: string) => items.map((i) => { if (i.id !== id) return i; const { link: _l, fx: _x, fz: _z, ...rest } = i; void _l; void _x; void _z; return rest; });
export function duplicateItem(t: Table, items: Item[], id: string): { items: Item[]; id: string } {
  const it = items.find((i) => i.id === id);
  if (!it) return { items, id };
  const r = kindInfo(it.kind).r;
  const p = clampToTable(t, it.x + r * 2 + 1, it.z);
  const at = Math.abs(p.x - it.x) < r ? clampToTable(t, it.x - r * 2 - 1, it.z) : p;
  const nid = newId();
  return { items: [...items, { id: nid, kind: it.kind, x: round1(at.x), z: round1(at.z), rot: it.rot }], id: nid };
}

export type Pattern = "row" | "ring";
/** Row on long and oval tables, Ring on round and square. */
export const defaultPattern = (t: Table): Pattern => (isLong(t.shape) ? "row" : "ring");
/** Where the copies of a Repeat go: evenly along the table, or evenly around its centre. */
export function repeatPositions(t: Table, it: Pick<Item, "x" | "z">, pattern: Pattern, n: number): { x: number; z: number }[] {
  const u = usable(t);
  const count = Math.max(2, Math.min(12, Math.round(n)));
  if (pattern === "row") {
    const span = u.rx * 2 * (u.round ? 0.8 : 0.92);
    return Array.from({ length: count }, (_, i) => {
      const p = clampToTable(t, ((i + 0.5) / count - 0.5) * span, it.z);
      return { x: round1(p.x), z: round1(p.z) };
    });
  }
  const r0 = Math.hypot(it.x, it.z);
  const r = r0 < 3 ? Math.min(u.rx, u.rz) * 0.7 : r0;
  const a0 = r0 < 3 ? 0 : Math.atan2(it.z, it.x);
  return Array.from({ length: count }, (_, i) => {
    const a = a0 + (i / count) * Math.PI * 2;
    const p = clampToTable(t, Math.cos(a) * r, Math.sin(a) * Math.min(r, u.rz));
    return { x: round1(p.x), z: round1(p.z) };
  });
}
/** Replace one piece with a linked row or ring of it. One undoable step. */
export function applyRepeat(t: Table, items: Item[], id: string, pattern: Pattern, n: number): { items: Item[]; id: string } {
  const it = items.find((i) => i.id === id);
  if (!it) return { items, id };
  const link = newId();
  const copies = repeatPositions(t, it, pattern, n).map((p, i) => ({ id: i === 0 ? it.id : newId(), kind: it.kind, x: p.x, z: p.z, rot: it.rot, link, fx: 1 as const, fz: 1 as const }));
  return { items: [...items.filter((i) => i.id !== id), ...copies], id: it.id };
}
export type Axis = "across" | "along";
/** Mirror a piece (and its linked copies) over the line across the table, or the line along it. Copies stay linked. */
export function mirrorItem(items: Item[], id: string, axis: Axis): Item[] {
  const it = items.find((i) => i.id === id);
  if (!it) return items;
  const link = it.link ?? newId();
  const group = items.filter((i) => i.id === id || (it.link && i.link === it.link));
  const out = items.map((i) => (group.includes(i) ? { ...byHand(i), link, fx: i.fx ?? 1, fz: i.fz ?? 1 } : i));
  for (const g of group) {
    const x = axis === "across" ? -g.x : g.x, z = axis === "along" ? -g.z : g.z;
    if (Math.hypot(x - g.x, z - g.z) < kindInfo(g.kind).r * 2) continue; // on or beside the line: a twin would overlap it
    if (out.some((o) => o.kind === g.kind && Math.abs(o.x - x) < 1 && Math.abs(o.z - z) < 1)) continue;
    out.push({ id: newId(), kind: g.kind, x, z, rot: (360 - g.rot) % 360, link, fx: (axis === "across" ? -(g.fx ?? 1) : g.fx ?? 1) as 1 | -1, fz: (axis === "along" ? -(g.fz ?? 1) : g.fz ?? 1) as 1 | -1 });
  }
  return out;
}
/** The piece nearest a point, if the point is on it (a little slack for fingers). */
export function itemAt(items: Item[], x: number, z: number, slack = 2.5): Item | null {
  let best: Item | null = null, bd = Infinity;
  for (const i of items) {
    const info = kindInfo(i.kind);
    const d = i.kind === "garland" ? Math.abs(z - i.z) + (Math.abs(x - i.x) > 200 ? 99 : 0) : Math.hypot(x - i.x, z - i.z);
    if (d <= info.r + slack && d < bd) { best = i; bd = d; }
  }
  return best;
}
