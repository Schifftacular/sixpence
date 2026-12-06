// Small, dependency-free palette extraction: bucket pixels into a 4-bit-per-channel grid,
// take the most common buckets, and skip near-duplicates. Good enough for mood-board swatches.
export function extractPalette(rgba: ArrayLike<number>, count = 5): string[] {
  const buckets = new Map<number, { n: number; r: number; g: number; b: number }>();
  for (let i = 0; i + 3 < rgba.length; i += 4) {
    if (rgba[i + 3] < 128) continue;
    const r = rgba[i], g = rgba[i + 1], b = rgba[i + 2];
    const k = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
    const e = buckets.get(k) ?? { n: 0, r: 0, g: 0, b: 0 };
    e.n++; e.r += r; e.g += g; e.b += b;
    buckets.set(k, e);
  }
  const sorted = [...buckets.values()].sort((a, b) => b.n - a.n).map((e) => [e.r / e.n, e.g / e.n, e.b / e.n] as const);
  const out: (readonly [number, number, number])[] = [];
  for (const c of sorted) {
    if (out.every((o) => Math.hypot(o[0] - c[0], o[1] - c[1], o[2] - c[2]) > 40)) out.push(c);
    if (out.length >= count) break;
  }
  return out.map((c) => `#${c.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("")}`);
}

// Rough names for a few anchor colors, so a custom palette can drive a photo search.
const NAMED: [string, [number, number, number]][] = [
  ["ivory", [246, 241, 228]], ["white", [255, 255, 255]], ["black", [20, 20, 20]], ["gray", [150, 150, 150]],
  ["blush", [242, 205, 200]], ["pink", [230, 140, 170]], ["red", [190, 40, 45]], ["burgundy", [110, 30, 45]],
  ["terracotta", [192, 100, 63]], ["orange", [240, 140, 55]], ["gold", [201, 164, 92]], ["yellow", [243, 205, 70]],
  ["sage", [170, 185, 155]], ["green", [70, 130, 80]], ["emerald", [30, 90, 68]], ["navy", [30, 45, 90]],
  ["dusty blue", [141, 164, 190]], ["blue", [60, 100, 190]], ["lavender", [185, 167, 211]], ["purple", [100, 60, 140]],
  ["brown", [120, 85, 60]], ["champagne", [233, 216, 196]],
];

export function colorName(hex: string): string {
  const n = parseInt(hex.slice(1), 16);
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  let best = NAMED[0];
  let d = Infinity;
  for (const e of NAMED) {
    const dd = Math.hypot(e[1][0] - c[0], e[1][1] - c[1], e[1][2] - c[2]);
    if (dd < d) { d = dd; best = e; }
  }
  return best[0];
}

/** A photo search for a palette: its two most distinctive named colors plus "wedding". */
export function paletteQuery(colors: string[]): string {
  const names = [...new Set(colors.map(colorName))].filter((n) => !["white", "ivory", "black", "gray"].includes(n));
  return `${(names.length ? names : colors.map(colorName)).slice(0, 2).join(" ")} wedding`;
}
