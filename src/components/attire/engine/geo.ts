// Geometry helpers for the attire engine: parametric grids, swept tubes and smooth 1D profiles.
// Everything in the fitting rooms is generated from these, in meters, y up, the figure facing +z.
import * as THREE from "three";

export type V3 = THREE.Vector3;
export const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

/**
 * A (rows+1) × (cols+1) grid of points. With wrap, the last column joins the first (a tube).
 * UVs run u along columns and v along rows, both 0..1, so alpha maps can cut shapes into a garment.
 */
export function grid(rows: number, cols: number, at: (i: number, j: number) => V3, wrap = false): THREE.BufferGeometry {
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  const cc = cols + 1;
  for (let i = 0; i <= rows; i++) {
    for (let j = 0; j <= cols; j++) {
      const p = wrap && j === cols ? at(i, 0) : at(i, j);
      pos.push(p.x, p.y, p.z);
      uv.push(j / cols, 1 - i / rows);
    }
  }
  for (let i = 0; i < rows; i++) {
    for (let j = 0; j < cols; j++) {
      const a = i * cc + j, b = a + 1, c = a + cc, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  if (wrap) seamNormals(g, rows, cols);
  return g;
}

/** Averages normals across a tube's seam so it doesn't show a crease. */
function seamNormals(g: THREE.BufferGeometry, rows: number, cols: number) {
  const n = g.getAttribute("normal") as THREE.BufferAttribute;
  const cc = cols + 1;
  for (let i = 0; i <= rows; i++) {
    const a = i * cc, b = i * cc + cols;
    const x = n.getX(a) + n.getX(b), y = n.getY(a) + n.getY(b), z = n.getZ(a) + n.getZ(b);
    const l = Math.hypot(x, y, z) || 1;
    n.setXYZ(a, x / l, y / l, z / l);
    n.setXYZ(b, x / l, y / l, z / l);
  }
  n.needsUpdate = true;
}

/** A tube swept along a smooth path with a radius that changes along it (arms, legs, ponytails, stems). */
export function sweep(points: V3[], radius: (t: number) => number, opts: { segs?: number; radial?: number; caps?: boolean; squash?: number } = {}): THREE.BufferGeometry {
  const segs = opts.segs ?? 32, radial = opts.radial ?? 16, squash = opts.squash ?? 1;
  const curve = new THREE.CatmullRomCurve3(points, false, "centripetal");
  const frames = curve.computeFrenetFrames(segs, false);
  const g = grid(segs, radial, (i, j) => {
    const t = i / segs;
    const p = curve.getPointAt(t);
    const a = (j / radial) * Math.PI * 2;
    const r = radius(t);
    const N = frames.normals[i], B = frames.binormals[i];
    return p.clone().addScaledVector(N, Math.cos(a) * r).addScaledVector(B, Math.sin(a) * r * squash);
  }, true);
  if (!opts.caps) return g;
  // Rounded-off ends: small hemispheres would be nicer, but flat caps hide inside hands and shoes.
  const ends = [curve.getPointAt(0), curve.getPointAt(1)];
  const capGeos = ends.map((p, k) => {
    const s = new THREE.SphereGeometry(radius(k), radial, 8);
    s.translate(p.x, p.y, p.z);
    return s;
  });
  return mergeAll([g, ...capGeos]);
}

export function mergeAll(geos: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const list = geos.map((g) => (g.index ? g.toNonIndexed() : g));
  for (const g of list) {
    if (!g.getAttribute("uv")) g.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array((g.getAttribute("position").count) * 2), 2));
    for (const name of Object.keys(g.attributes)) if (!["position", "normal", "uv"].includes(name)) g.deleteAttribute(name);
  }
  const total = list.reduce((a, g) => a + g.getAttribute("position").count, 0);
  const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), uv = new Float32Array(total * 2);
  let o = 0;
  for (const g of list) {
    const p = g.getAttribute("position"), n = g.getAttribute("normal"), u = g.getAttribute("uv");
    pos.set(p.array as Float32Array, o * 3);
    if (n) nor.set(n.array as Float32Array, o * 3);
    uv.set(u.array as Float32Array, o * 2);
    o += p.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  out.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
  out.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  return out;
}

/** Monotone cubic interpolation through (x, y) keys, so body profiles never bulge between keys. */
export function monotone(xs: number[], ys: number[]): (x: number) => number {
  const n = xs.length;
  const d: number[] = [], m: number[] = new Array(n);
  for (let i = 0; i < n - 1; i++) d.push((ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]));
  m[0] = d[0];
  m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2;
  for (let i = 0; i < n - 1; i++) {
    if (d[i] === 0) { m[i] = 0; m[i + 1] = 0; continue; }
    const a = m[i] / d[i], b = m[i + 1] / d[i], s = a * a + b * b;
    if (s > 9) { const t = 3 / Math.sqrt(s); m[i] = t * a * d[i]; m[i + 1] = t * b * d[i]; }
  }
  return (x) => {
    if (x <= xs[0]) return ys[0];
    if (x >= xs[n - 1]) return ys[n - 1];
    let i = 0;
    while (x > xs[i + 1]) i++;
    const h = xs[i + 1] - xs[i], t = (x - xs[i]) / h, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h * m[i + 1];
  };
}

export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

/** Deterministic noise so every visit looks the same. */
export function rng(seed: number) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

export function disposeTree(o: THREE.Object3D) {
  o.traverse((c) => {
    const m = c as THREE.Mesh;
    if (m.geometry) m.geometry.dispose();
    const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : [];
    for (const mat of mats) if (!(mat as THREE.Material & { userData: { shared?: boolean } }).userData.shared) mat.dispose();
  });
}
