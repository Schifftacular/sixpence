// The studio's 3D scene: one hero table in a venue, the other tables behind it, a camera that flies
// to whatever you're editing, and screen positions for the hotspots and drag handles the UI draws.
// Everything is generated here (no downloaded models), in meters.
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { FRAMES, seatStyle, tablePlan, tableStyle, type Design, type Selection, type Shape, type StepKey } from "@/lib/studio/design";
import { brickMap, concreteMap, grassMap, parquetMap, plankMap, sequinMap, weaveBump, woodMap } from "./textures";

const IN = 0.0254;
const TOP_Y = 30 * IN; // table height

export type HotspotKey = "room" | "chair" | "cloth" | "setting" | "centerpiece" | "candle";
export const HOTSPOT_STEP: Record<HotspotKey, StepKey> = {
  room: "venue", chair: "table", cloth: "linens", setting: "setting", centerpiece: "centerpieces", candle: "lighting",
};
export type HandleKey = "size" | "hem";
export type ScreenPoint = { x: number; y: number; visible: boolean };

type Pt = { x: number; z: number; nx: number; nz: number; s: number };

// ---------- Outline math ----------

/** Closed outline of the table top, evenly spaced by arc length, with outward normals. */
function outline(shape: Shape, L: number, W: number, n = 160, grow = 0): Pt[] {
  const a = L / 2 + grow, b = W / 2 + grow;
  const raw: { x: number; z: number }[] = [];
  if (shape === "round" || shape === "oval") {
    const m = 720;
    for (let i = 0; i < m; i++) {
      const t = (i / m) * Math.PI * 2;
      raw.push({ x: a * Math.cos(t), z: (shape === "round" ? a : b) * Math.sin(t) });
    }
  } else {
    const r = Math.min(1.5 * IN + grow, a, b);
    const corners = [
      { cx: a - r, cz: b - r, t0: 0 }, { cx: -(a - r), cz: b - r, t0: Math.PI / 2 },
      { cx: -(a - r), cz: -(b - r), t0: Math.PI }, { cx: a - r, cz: -(b - r), t0: (3 * Math.PI) / 2 },
    ];
    // Start mid-way along the +x side so seats spread symmetrically.
    const seg = (x0: number, z0: number, x1: number, z1: number, k: number) => {
      for (let i = 0; i < k; i++) raw.push({ x: x0 + ((x1 - x0) * i) / k, z: z0 + ((z1 - z0) * i) / k });
    };
    seg(a, 0, a, b - r, 60);
    corners.forEach((c, ci) => {
      for (let i = 0; i < 24; i++) {
        const t = c.t0 + (i / 24) * (Math.PI / 2);
        raw.push({ x: c.cx + r * Math.cos(t), z: c.cz + r * Math.sin(t) });
      }
      const next = [[-(a - r), b, -a, b - r], [-a, -(b - r), -(a - r), -b], [a - r, -b, a, -(b - r)], [a, -(b - r), a, 0]][ci];
      const [sx, sz] = ci === 0 ? [a - r, b] : ci === 1 ? [-a, b - r] : ci === 2 ? [-(a - r), -b] : [a, -(b - r)];
      seg(sx, sz, ci === 0 ? next[0] : ci === 1 ? next[0] : ci === 2 ? next[0] : next[2], ci === 0 ? next[1] : ci === 1 ? next[1] : ci === 2 ? next[1] : next[3], 60);
    });
  }
  // Resample evenly by arc length.
  const cum = [0];
  for (let i = 1; i <= raw.length; i++) {
    const p = raw[i - 1], q = raw[i % raw.length];
    cum.push(cum[i - 1] + Math.hypot(q.x - p.x, q.z - p.z));
  }
  const total = cum[cum.length - 1];
  const out: Pt[] = [];
  let j = 0;
  for (let i = 0; i < n; i++) {
    const s = (i / n) * total;
    while (cum[j + 1] < s) j++;
    const p = raw[j], q = raw[(j + 1) % raw.length];
    const f = (s - cum[j]) / Math.max(1e-9, cum[j + 1] - cum[j]);
    const x = p.x + (q.x - p.x) * f, z = p.z + (q.z - p.z) * f;
    const tx = q.x - p.x, tz = q.z - p.z, tl = Math.hypot(tx, tz) || 1;
    out.push({ x, z, nx: tz / tl, nz: -tx / tl, s });
  }
  // Make sure normals point outward (raw order may be either winding).
  if (out[0].nx * out[0].x + out[0].nz * out[0].z < 0) out.forEach((p) => { p.nx = -p.nx; p.nz = -p.nz; });
  return out;
}

/** Distance from the center to the table edge in a direction (convex shapes). */
function edgeRadius(shape: Shape, L: number, W: number, theta: number) {
  const a = L / 2, b = W / 2, c = Math.cos(theta), s = Math.sin(theta);
  if (shape === "round") return a;
  if (shape === "oval") return (a * b) / Math.sqrt((b * c) ** 2 + (a * s) ** 2);
  return Math.min(Math.abs(c) > 1e-6 ? a / Math.abs(c) : Infinity, Math.abs(s) > 1e-6 ? b / Math.abs(s) : Infinity);
}

type Seat = { x: number; z: number; nx: number; nz: number };
/** Where each guest sits: along the edge, evenly, with banquet ends handled on their own. */
export function seatPositions(t: Design["table"]): Seat[] {
  const L = t.length * IN, W = t.width * IN, n = t.seats;
  if (t.shape === "rectangle") {
    const ends = t.seatEnds ? Math.min(2, n) : 0;
    const side = n - ends, top = Math.ceil(side / 2), bottom = side - top;
    const row = (k: number, z: number, nz: number) =>
      Array.from({ length: k }, (_, i) => ({ x: -L / 2 + (L * (i + 0.5)) / k, z, nx: 0, nz }));
    const seats = [...row(top, W / 2, 1), ...row(bottom, -W / 2, -1)];
    if (ends >= 1) seats.push({ x: L / 2, z: 0, nx: 1, nz: 0 });
    if (ends >= 2) seats.push({ x: -L / 2, z: 0, nx: -1, nz: 0 });
    return seats;
  }
  const pts = outline(t.shape, L, W, n * 8);
  const offset = t.shape === "square" ? 0 : 4; // square outline starts mid-side
  return Array.from({ length: n }, (_, i) => pts[(i * 8 + offset) % pts.length]);
}

/** Direction from the table's center through the gap between the first two chairs. */
function gapDir(t: Design["table"]) {
  const seats = seatPositions(t);
  const dir = new THREE.Vector3(0.45, 0, 1);
  if (seats.length >= 2) {
    const a = seats[0], b = seats[1];
    dir.set(a.x + b.x, 0, a.z + b.z);
    if (dir.lengthSq() < 1e-6) dir.set(a.nx + b.nx, 0, a.nz + b.nz);
  }
  return dir.normalize();
}

// ---------- Materials ----------

function fabricMaterial(fabric: string, hex: string, opts: { sheer?: boolean } = {}): THREE.Material {
  const color = new THREE.Color(hex);
  const side = THREE.DoubleSide;
  switch (fabric) {
    case "satin":
      return new THREE.MeshPhysicalMaterial({ color, roughness: 0.32, sheen: 0.7, sheenRoughness: 0.3, sheenColor: color.clone().lerp(new THREE.Color("#fff"), 0.5), clearcoat: 0.15, side });
    case "velvet":
      return new THREE.MeshPhysicalMaterial({ color: color.clone().multiplyScalar(0.8), roughness: 0.95, sheen: 1, sheenRoughness: 0.45, sheenColor: color.clone().lerp(new THREE.Color("#fff"), 0.35), side });
    case "sequin": {
      const m = sequinMap();
      return new THREE.MeshStandardMaterial({ color, metalness: 0.85, roughness: 0.28, roughnessMap: m, metalnessMap: m, side, transparent: !!opts.sheer, opacity: opts.sheer ? 0.92 : 1 });
    }
    case "gauze":
      return new THREE.MeshPhysicalMaterial({ color, roughness: 0.85, transparent: true, opacity: 0.55, side, depthWrite: false, bumpMap: weaveBump(), bumpScale: 0.6 });
    default:
      return new THREE.MeshStandardMaterial({ color, roughness: 0.92, bumpMap: weaveBump(), bumpScale: 0.8, side });
  }
}

function metal(hex: string, rough = 0.3) {
  return new THREE.MeshStandardMaterial({ color: hex, metalness: 1, roughness: rough });
}

// ---------- Geometry builders ----------

/** The cloth: a top cap plus a skirt that falls to `drop` meters with soft folds. */
function clothGeometry(shape: Shape, L: number, W: number, drop: number) {
  const overhang = 0.4 * IN;
  const pts = outline(shape, L, W, 220, overhang);
  const rows = 14;
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  const n = pts.length;
  const total = pts[n - 1].s + Math.hypot(pts[0].x - pts[n - 1].x, pts[0].z - pts[n - 1].z);
  const wave = Math.max(5, Math.round(total / (7 * IN))); // a fold every ~7 in
  for (let r = 0; r <= rows; r++) {
    const t = r / rows;
    const fall = Math.pow(t, 1.15);
    for (let i = 0; i <= n; i++) {
      const p = pts[i % n];
      const s = i === n ? total : p.s;
      const fold = Math.sin((s / total) * Math.PI * 2 * wave) * 0.55 * IN * fall * Math.min(1, drop / (12 * IN));
      const flare = 0.5 * IN * fall + fold;
      pos.push(p.x + p.nx * flare, TOP_Y - t * drop, p.z + p.nz * flare);
      uv.push(s, -t * drop);
    }
  }
  for (let r = 0; r < rows; r++) for (let i = 0; i < n; i++) {
    const a = r * (n + 1) + i, b = a + 1, c = a + n + 1, d = c + 1;
    idx.push(a, c, b, b, c, d);
  }
  const skirt = new THREE.BufferGeometry();
  skirt.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  skirt.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  skirt.setIndex(idx);
  skirt.computeVertexNormals();

  const shapePath = new THREE.Shape(pts.map((p) => new THREE.Vector2(p.x, -p.z)));
  const cap = new THREE.ShapeGeometry(shapePath, 1);
  cap.rotateX(-Math.PI / 2);
  cap.translate(0, TOP_Y + 0.002, 0);
  return { skirt, cap };
}

/** A flat cloth (runner or overlay) draped over the edge: anything past the edge falls straight down. */
function drapeGeometry(shape: Shape, L: number, W: number, sx: number, sz: number, rot: number, y: number) {
  const seg = 56;
  const g = new THREE.PlaneGeometry(sx, sz, seg, seg);
  g.rotateX(-Math.PI / 2);
  g.rotateY(rot);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    const r = Math.hypot(x, z), th = Math.atan2(z, x);
    const er = edgeRadius(shape, L, W, th) + 0.6 * IN;
    if (r > er) {
      const over = r - er;
      p.setXYZ(i, Math.cos(th) * (er + Math.min(over, 0.3 * IN)), y - over, Math.sin(th) * (er + Math.min(over, 0.3 * IN)));
    } else p.setY(i, y);
  }
  g.computeVertexNormals();
  // UVs in meters so the weave keeps its size.
  const uv = g.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * sx, uv.getY(i) * sz);
  return g;
}

function chairGeometry(style: string) {
  const parts: THREE.BufferGeometry[] = [];
  const cushion: THREE.BufferGeometry[] = [];
  const box = (w: number, h: number, d: number, x: number, y: number, z: number, rx = 0, rz = 0) => {
    const g = new THREE.BoxGeometry(w * IN, h * IN, d * IN);
    if (rx) g.rotateX(rx);
    if (rz) g.rotateZ(rz);
    g.translate(x * IN, y * IN, z * IN);
    return g;
  };
  const rod = (r: number, h: number, x: number, y: number, z: number, rx = 0, rz = 0) => {
    const g = new THREE.CylinderGeometry(r * IN, r * IN, h * IN, 8);
    if (rx) g.rotateX(rx);
    if (rz) g.rotateZ(rz);
    g.translate(x * IN, y * IN, z * IN);
    return g;
  };
  // Chair faces +z (toward the table); its back is at -z.
  if (style === "chiavari") {
    for (const [x, z] of [[-7, 7], [7, 7]]) parts.push(rod(0.55, 17.5, x, 8.75, z));
    for (const x of [-7, 7]) parts.push(rod(0.55, 36, x, 18, -7, -0.06));
    parts.push(box(15.5, 1.2, 15, 0, 17.6, 0));
    for (const y of [24, 28, 32, 35.4]) parts.push(rod(0.4, 14, 0, y, -7.6, 0, Math.PI / 2));
    for (const y of [5, 11]) { parts.push(rod(0.3, 14, 0, y, 7, 0, Math.PI / 2)); parts.push(rod(0.3, 14, 0, y, -7, 0, Math.PI / 2)); }
    cushion.push(box(14.5, 2, 14, 0, 19.2, 0.3));
  } else if (style === "crossback") {
    for (const [x, z] of [[-7.5, 7.5], [7.5, 7.5]]) parts.push(box(1.4, 17.5, 1.4, x, 8.75, z));
    for (const x of [-7.5, 7.5]) parts.push(box(1.4, 35, 1.4, x, 17.5, -7.5));
    parts.push(box(16, 1.4, 16, 0, 17.8, 0));
    parts.push(box(14, 1.6, 1, 0, 33.6, -7.5));
    parts.push(box(1, 15, 0.8, 0, 26, -7.5, 0, 0.72));
    parts.push(box(1, 15, 0.8, 0, 26, -7.5, 0, -0.72));
    parts.push(box(14, 1, 1, 0, 6, 7.5), box(14, 1, 1, 0, 6, -7.5));
    cushion.push(box(14.5, 1.6, 14.5, 0, 19.2, 0.3));
  } else if (style === "ghost") {
    for (const [x, z] of [[-7, 7], [7, 7], [-7, -7], [7, -7]]) parts.push(rod(0.7, 18, x, 9, z));
    parts.push(box(16, 1, 16, 0, 18, 0));
    parts.push(box(15, 16, 1, 0, 27, -7.6, -0.1));
    cushion.push(box(14.5, 1.8, 14.5, 0, 19.3, 0.3));
  } else {
    // Garden folding chair: slatted seat, splayed legs.
    parts.push(box(1.2, 30, 1, -7.5, 15, 3, 0.18), box(1.2, 30, 1, 7.5, 15, 3, 0.18));
    parts.push(box(1.2, 20, 1, -7.5, 9.5, -2, -0.35), box(1.2, 20, 1, 7.5, 9.5, -2, -0.35));
    for (let i = 0; i < 5; i++) parts.push(box(15, 0.8, 2.4, 0, 17.6, -5.5 + i * 3));
    parts.push(box(15, 6, 0.8, 0, 28, -6.5, -0.12));
    cushion.push(box(14.5, 1.6, 13.5, 0, 18.8, 0));
  }
  return { frame: mergeGeometries(parts.map((g) => g.toNonIndexed()))!, cushion: mergeGeometries(cushion.map((g) => g.toNonIndexed()))! };
}

// ---------- Venues ----------

type Venue = { group: THREE.Group; hemi: THREE.HemisphereLight; key: THREE.DirectionalLight; accents: THREE.Light[]; accentBase: number[]; background: THREE.Color };

function buildVenue(d: Design): Venue {
  const v = d.venue;
  const group = new THREE.Group();
  const accents: THREE.Light[] = [];
  const accentBase: number[] = [];
  const addAccent = (l: THREE.Light, base: number) => { accents.push(l); accentBase.push(base); group.add(l); };

  const floorMat = (() => {
    switch (v.key) {
      case "ballroom": return new THREE.MeshStandardMaterial({ map: parquetMap(), roughness: 0.45 });
      case "barn": return new THREE.MeshStandardMaterial({ map: plankMap(), roughness: 0.8 });
      case "garden": return new THREE.MeshStandardMaterial({ map: grassMap(), roughness: 1 });
      case "loft": return new THREE.MeshStandardMaterial({ map: concreteMap(), roughness: 0.7 });
      default: return new THREE.MeshStandardMaterial({ color: v.floor, roughness: 0.6 });
    }
  })();
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);

  const room = (color: THREE.ColorRepresentation, h: number, map?: THREE.Texture) => {
    const geo = new THREE.BoxGeometry(22, h, 22);
    if (map) {
      const t = map.clone();
      t.needsUpdate = true;
      t.repeat.set(10, (h / 22) * 10);
      return new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: t, roughness: 0.9, side: THREE.BackSide }));
    }
    return new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, roughness: 0.95, side: THREE.BackSide }));
  };

  let background = new THREE.Color("#2a2622");
  let hemiSky = "#fff4e2", hemiGround = "#6b5a48";

  if (v.key === "ballroom") {
    const r = room("#EFE6D6", 6);
    r.position.y = 3 - 0.02;
    group.add(r);
    // Gilt chair rail on all four walls.
    const gilt = metal("#C9A15A", 0.4);
    for (let i = 0; i < 4; i++) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(21.9, 0.06, 0.04), gilt);
      rail.position.set(i === 1 ? 10.95 : i === 3 ? -10.95 : 0, 1, i === 0 ? -10.95 : i === 2 ? 10.95 : 0);
      rail.rotation.y = i % 2 ? Math.PI / 2 : 0;
      group.add(rail);
    }
    for (const [x, z] of [[0, 0], [-5, -4], [5, -4], [-5, 4], [5, 4]]) {
      const ch = new THREE.Group();
      const crystal = new THREE.MeshStandardMaterial({ color: "#fff8e8", emissive: "#ffdca0", emissiveIntensity: 1.2, roughness: 0.2 });
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        const m = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), crystal);
        m.position.set(Math.cos(a) * 0.45, 0, Math.sin(a) * 0.45);
        ch.add(m);
      }
      const core = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 8), crystal);
      ch.add(core);
      ch.position.set(x, 4.6, z);
      group.add(ch);
      if (x === 0) { const l = new THREE.PointLight("#ffd9a0", 6, 12, 1.6); l.position.set(0, 4.3, 0); addAccent(l, 6); }
    }
    background = new THREE.Color("#3a3128");
  } else if (v.key === "barn") {
    const r = room("#6E4B33", 7, woodMap("#7a5236", "barnwall"));
    r.position.y = 3.5 - 0.02;
    group.add(r);
    const beamMat = new THREE.MeshStandardMaterial({ map: woodMap("#4a3020", "beam"), roughness: 0.9 });
    for (let i = -4; i <= 4; i++) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(22, 0.3, 0.3), beamMat);
      b.position.set(0, 4.6, i * 2.4);
      group.add(b);
    }
    const bulbMat = new THREE.MeshStandardMaterial({ color: "#fff1c8", emissive: "#ffcf7a", emissiveIntensity: 2 });
    const bulb = new THREE.SphereGeometry(0.035, 8, 6);
    for (let k = -2; k <= 2; k++) {
      for (let i = 0; i <= 30; i++) {
        const t = i / 30, x = -8 + 16 * t;
        const m = new THREE.Mesh(bulb, bulbMat);
        m.position.set(x, 4.2 - Math.sin(t * Math.PI) * 0.7, k * 2.4);
        group.add(m);
      }
    }
    const l = new THREE.PointLight("#ffc979", 5, 14, 1.4); l.position.set(0, 3.6, 0); addAccent(l, 5);
    background = new THREE.Color("#22170f");
    hemiGround = "#4a3424";
  } else if (v.key === "garden") {
    background = new THREE.Color("#1d2a3a");
    const tent = new THREE.Mesh(new THREE.ConeGeometry(11, 3.2, 4, 1, true), new THREE.MeshStandardMaterial({ color: "#f7f4ee", roughness: 0.95, side: THREE.DoubleSide, emissive: "#ffffff", emissiveIntensity: 0.05 }));
    tent.rotation.y = Math.PI / 4;
    tent.position.y = 5.6;
    group.add(tent);
    const poleMat = new THREE.MeshStandardMaterial({ color: "#efebe2", roughness: 0.8 });
    for (const [x, z] of [[-7, -7], [7, -7], [-7, 7], [7, 7], [0, 0]]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, x === 0 ? 7.2 : 4, 10), poleMat);
      p.position.set(x, x === 0 ? 3.6 : 2, z);
      if (x !== 0) group.add(p);
    }
    const bulbMat = new THREE.MeshStandardMaterial({ color: "#fff1c8", emissive: "#ffd28a", emissiveIntensity: 2 });
    for (let k = 0; k < 4; k++) {
      const ang = (k / 4) * Math.PI * 2 + Math.PI / 4;
      for (let i = 1; i <= 16; i++) {
        const t = i / 17;
        const m = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), bulbMat);
        m.position.set(Math.cos(ang) * 9.5 * t, 5.2 - t * 1.4 - Math.sin(t * Math.PI) * 0.4, Math.sin(ang) * 9.5 * t);
        group.add(m);
      }
    }
    const l = new THREE.PointLight("#ffd6a0", 4, 14, 1.4); l.position.set(0, 3.8, 0); addAccent(l, 4);
    hemiSky = "#dfe8f5"; hemiGround = "#3d5530";
  } else if (v.key === "loft") {
    const r = room("#8a4a3a", 5.5, brickMap());
    r.position.y = 2.75 - 0.02;
    group.add(r);
    const frame = new THREE.MeshStandardMaterial({ color: "#1b1c1f", roughness: 0.5, metalness: 0.6 });
    const pane = new THREE.MeshStandardMaterial({ color: "#1b2a46", emissive: "#2c4878", emissiveIntensity: 0.6, roughness: 0.1 });
    for (let w = -1; w <= 1; w++) {
      const win = new THREE.Group();
      const glass = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 3), pane);
      win.add(glass);
      for (let i = 0; i <= 4; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.04, 3, 0.04), frame); b.position.x = -1.3 + i * 0.65; win.add(b); }
      for (let i = 0; i <= 5; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.04, 0.04), frame); b.position.y = -1.5 + i * 0.6; win.add(b); }
      win.position.set(w * 3.4, 2.4, -10.95);
      group.add(win);
    }
    for (const [x, z] of [[-2, -1.5], [2, -1.5], [0, 2]]) {
      const pend = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.25, 16, 1, true), new THREE.MeshStandardMaterial({ color: "#111", metalness: 0.7, roughness: 0.4, side: THREE.DoubleSide }));
      pend.position.set(x, 3.2, z);
      group.add(pend);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), new THREE.MeshStandardMaterial({ emissive: "#ffd9a0", emissiveIntensity: 3, color: "#fff" }));
      bulb.position.set(x, 3.1, z);
      group.add(bulb);
    }
    const l = new THREE.PointLight("#ffd6a8", 4, 10, 1.5); l.position.set(0, 3, 0); addAccent(l, 4);
    background = new THREE.Color("#171717");
  } else {
    background = new THREE.Color(v.floor).multiplyScalar(0.25);
    const cyc = room(new THREE.Color(v.floor).multiplyScalar(0.7), 8);
    cyc.position.y = 4 - 0.02;
    group.add(cyc);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const s = new THREE.SpotLight(v.uplight, 30, 14, 0.5, 0.8, 1.5);
      s.position.set(Math.cos(a) * 10.5, 0.2, Math.sin(a) * 10.5);
      s.target.position.set(Math.cos(a) * 10.9, 5, Math.sin(a) * 10.9);
      group.add(s.target);
      addAccent(s, 30);
    }
  }

  const hemi = new THREE.HemisphereLight(hemiSky, hemiGround, 1);
  group.add(hemi);
  const key = new THREE.DirectionalLight("#fff3e0", 1.6);
  key.position.set(3, 6, 2.5);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.left = -3; key.shadow.camera.right = 3; key.shadow.camera.top = 3; key.shadow.camera.bottom = -3;
  key.shadow.radius = 4;
  key.shadow.bias = -0.0005;
  group.add(key, key.target);
  return { group, hemi, key, accents, accentBase, background };
}

// ---------- The table ----------

type Built = { group: THREE.Group; cloth: THREE.Group; dispose: () => void; points: Record<HotspotKey, THREE.Vector3>; dims: { L: number; W: number; drop: number } };

function buildTable(d: Design, ti: number, withSettings: boolean): Built {
  const t = d.table;
  const l = tableStyle(d, ti);
  const L = t.length * IN, W = t.width * IN;
  const group = new THREE.Group();
  const cloth = new THREE.Group();
  cloth.name = "cloth";
  group.add(cloth);
  const disposables: { dispose: () => void }[] = [];
  const keep = <T extends { dispose: () => void }>(x: T) => (disposables.push(x), x);

  // Table frame (visible when bare or lap length).
  const wood = keep(new THREE.MeshStandardMaterial({ map: woodMap("#9a6a43", "tabletop"), roughness: 0.55 }));
  const topPts = outline(t.shape, L, W, 120);
  const topShape = new THREE.Shape(topPts.map((p) => new THREE.Vector2(p.x, -p.z)));
  const topGeo = keep(new THREE.ExtrudeGeometry(topShape, { depth: 1.2 * IN, bevelEnabled: true, bevelSize: 0.15 * IN, bevelThickness: 0.15 * IN, bevelSegments: 2 }));
  topGeo.rotateX(-Math.PI / 2);
  topGeo.translate(0, TOP_Y - 1.55 * IN, 0); // top face sits just under the cloth
  const uvs = topGeo.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < uvs.count; i++) uvs.setXY(i, uvs.getX(i) * 0.8, uvs.getY(i) * 0.8);
  const top = new THREE.Mesh(topGeo, wood);
  top.castShadow = top.receiveShadow = true;
  group.add(top);
  const legMat = keep(new THREE.MeshStandardMaterial({ color: "#3b2a1e", roughness: 0.6 }));
  if (t.shape === "round" || t.shape === "square") {
    const ped = new THREE.Mesh(keep(new THREE.CylinderGeometry(1.6 * IN, 2 * IN, TOP_Y - 1.2 * IN, 16)), legMat);
    ped.position.y = (TOP_Y - 1.2 * IN) / 2;
    const foot = new THREE.Mesh(keep(new THREE.CylinderGeometry(9 * IN, 10 * IN, 1 * IN, 24)), legMat);
    foot.position.y = 0.5 * IN;
    group.add(ped, foot);
  } else {
    const leg = keep(new THREE.CylinderGeometry(1 * IN, 1 * IN, TOP_Y - 1.2 * IN, 10));
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const m = new THREE.Mesh(leg, legMat);
      m.position.set(sx * (L / 2 - 4 * IN), (TOP_Y - 1.2 * IN) / 2, sz * (W / 2 - 4 * IN));
      group.add(m);
    }
  }

  // Cloth.
  const drop = l.drop === "floor" ? TOP_Y - 0.4 * IN : l.drop === "lap" ? 11 * IN : 0;
  if (l.drop !== "bare") {
    const { skirt, cap } = clothGeometry(t.shape, L, W, drop);
    const mat = keep(fabricMaterial(l.fabric, l.cloth));
    const sk = new THREE.Mesh(keep(skirt), mat);
    const cp = new THREE.Mesh(keep(cap), mat);
    sk.castShadow = true; sk.receiveShadow = true; cp.receiveShadow = true;
    cloth.add(sk, cp);
  }
  // Layer.
  const layerY = TOP_Y + (l.drop === "bare" ? 0.004 : 0.006);
  if (l.layer === "runner") {
    const along = t.shape === "round" || t.shape === "square" ? L : L;
    const g = drapeGeometry(t.shape, L, W, along + 20 * IN, l.runnerWidth * IN, 0, layerY);
    const m = new THREE.Mesh(keep(g), keep(fabricMaterial(l.layerFabric, l.layerColor, { sheer: true })));
    m.receiveShadow = true;
    cloth.add(m);
  } else if (l.layer === "overlay") {
    const diamond = t.shape === "round" || t.shape === "square";
    const sx = diamond ? L * 0.92 + 8 * IN : L * 0.62, sz = diamond ? L * 0.92 + 8 * IN : W + 22 * IN;
    const g = drapeGeometry(t.shape, L, W, sx, sz, diamond ? Math.PI / 4 : 0, layerY);
    const m = new THREE.Mesh(keep(g), keep(fabricMaterial(l.layerFabric, l.layerColor, { sheer: true })));
    m.receiveShadow = true;
    cloth.add(m);
  }

  // Chairs: one instanced mesh per distinct chair look, so single-chair changes stay cheap.
  const seats = seatPositions(t);
  const seatLooks = seats.map((_, i) => seatStyle(d, ti, i));
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  const chairMatrix = (s: Seat) => {
    const out = 10 * IN;
    q.setFromAxisAngle(up, Math.atan2(-s.nx, -s.nz));
    return m4.compose(new THREE.Vector3(s.x + s.nx * out, 0, s.z + s.nz * out), q, new THREE.Vector3(1, 1, 1));
  };
  const chairGroups = new Map<string, number[]>();
  seatLooks.forEach((st, i) => {
    const k = `${st.chair}|${st.frame}|${st.cushion}`;
    chairGroups.set(k, [...(chairGroups.get(k) ?? []), i]);
  });
  for (const [k, idx] of chairGroups) {
    const [chair, frame, cushion] = k.split("|");
    const geo = chairGeometry(chair);
    keep(geo.frame); keep(geo.cushion);
    const frameHex = FRAMES.find((f) => f.key === frame)?.hex ?? "#C9A15A";
    const frameMat = keep(
      chair === "ghost" || frame === "clear"
        ? new THREE.MeshPhysicalMaterial({ color: chair === "ghost" && frame !== "clear" ? frameHex : "#eef4f7", roughness: 0.08, clearcoat: 1, transparent: true, opacity: 0.45, depthWrite: false })
        : frame === "gold" || frame === "silver" ? metal(frameHex, 0.32)
        : frame === "wood" ? new THREE.MeshStandardMaterial({ map: woodMap("#7a4a2a", "chairwood"), roughness: 0.6 })
        : new THREE.MeshStandardMaterial({ color: frameHex, roughness: 0.45 }),
    );
    const chairs = new THREE.InstancedMesh(geo.frame, frameMat, idx.length);
    chairs.castShadow = true;
    chairs.userData = { kind: "chair", seats: idx };
    const cushions = cushion !== "null" ? new THREE.InstancedMesh(geo.cushion, keep(new THREE.MeshStandardMaterial({ color: cushion, roughness: 0.9, bumpMap: weaveBump(), bumpScale: 0.5 })), idx.length) : null;
    if (cushions) cushions.userData = { kind: "chair", seats: idx };
    idx.forEach((si, j) => {
      chairs.setMatrixAt(j, chairMatrix(seats[si]));
      cushions?.setMatrixAt(j, m4);
    });
    group.add(chairs);
    if (cushions) group.add(cushions);
  }
  // Default place settings and centerpiece (styled in phase 2; here so the table is never bare).
  const center = new THREE.Vector3(0, TOP_Y, 0);
  let candleTop = new THREE.Vector3(0, TOP_Y + 10 * IN, 0);
  if (withSettings) {
    const n = seats.length;
    const charger = new THREE.InstancedMesh(keep(new THREE.CylinderGeometry(6.5 * IN, 6.5 * IN, 0.3 * IN, 40)), keep(metal("#C9A15A", 0.35)), n);
    const plate = new THREE.InstancedMesh(keep(new THREE.CylinderGeometry(5.2 * IN, 4.2 * IN, 0.5 * IN, 40)), keep(new THREE.MeshStandardMaterial({ color: "#FBFAF6", roughness: 0.25 })), n);
    const fork = new THREE.InstancedMesh(keep(new THREE.BoxGeometry(0.6 * IN, 0.12 * IN, 7.5 * IN)), keep(metal("#C9A15A", 0.25)), n * 2);
    const glassGeo = keep(new THREE.LatheGeometry([0, 1.3, 1.4, 0.25, 0.25, 1.1, 1.5, 1.45].map((r, i) => new THREE.Vector2(r * IN, [0, 0.1, 0.25, 0.4, 3.5, 4.2, 6.5, 7.5][i] * IN)), 20));
    const glass = new THREE.InstancedMesh(glassGeo, keep(new THREE.MeshPhysicalMaterial({ color: "#ffffff", roughness: 0.05, metalness: 0, transparent: true, opacity: 0.28, clearcoat: 1, depthWrite: false })), n);
    // Napkins follow each seat's own look.
    const napkinGroups = new Map<string, number[]>();
    seatLooks.forEach((st, i) => { const k = `${st.napkinFold}|${st.napkinColor}`; napkinGroups.set(k, [...(napkinGroups.get(k) ?? []), i]); });
    const napkinAt = new Map<number, [THREE.InstancedMesh, number]>();
    for (const [k, idx] of napkinGroups) {
      const [fold, color] = k.split("|");
      const nm = new THREE.InstancedMesh(keep(napkinGeometry(fold)), keep(fabricMaterial("linen", color)), idx.length);
      nm.castShadow = true;
      nm.userData = { kind: "chair", seats: idx };
      idx.forEach((si, j) => napkinAt.set(si, [nm, j]));
      group.add(nm);
    }
    seats.forEach((s, i) => {
      const inset = 9 * IN;
      const px = s.x - s.nx * inset, pz = s.z - s.nz * inset;
      const ang = Math.atan2(-s.nx, -s.nz);
      q.setFromAxisAngle(up, ang);
      const one = new THREE.Vector3(1, 1, 1);
      m4.compose(new THREE.Vector3(px, TOP_Y + 0.15 * IN, pz), q, one); charger.setMatrixAt(i, m4);
      m4.compose(new THREE.Vector3(px, TOP_Y + 0.55 * IN, pz), q, one); plate.setMatrixAt(i, m4);
      m4.compose(new THREE.Vector3(px, TOP_Y + 0.8 * IN, pz), q, one); { const [nm, j] = napkinAt.get(i)!; nm.setMatrixAt(j, m4); }
      // Fork to the guest's left, knife to the right (guest faces -normal).
      const rx = -s.nz, rz = s.nx; // guest's right-hand direction
      m4.compose(new THREE.Vector3(px - rx * 7.5 * IN, TOP_Y + 0.1 * IN, pz - rz * 7.5 * IN), q, one); fork.setMatrixAt(i * 2, m4);
      m4.compose(new THREE.Vector3(px + rx * 7.5 * IN, TOP_Y + 0.1 * IN, pz + rz * 7.5 * IN), q, one); fork.setMatrixAt(i * 2 + 1, m4);
      m4.compose(new THREE.Vector3(px + rx * 6 * IN - s.nx * 6 * IN, TOP_Y, pz + rz * 6 * IN - s.nz * 6 * IN), q, one); glass.setMatrixAt(i, m4);
    });
    charger.receiveShadow = plate.receiveShadow = true;
    group.add(charger, plate, fork, glass);

    // Low floral centerpiece with candles; banquet and oval tables get three along the middle.
    const spots = t.shape === "rectangle" || t.shape === "oval" ? [-L / 3, 0, L / 3] : [0];
    const bloomColors = ["#F4EEE1", "#EFCFC4", "#E9D9B8", "#D9A9A0"].map((c) => keep(new THREE.MeshStandardMaterial({ color: c, roughness: 0.8 })));
    const leaf = keep(new THREE.MeshStandardMaterial({ color: "#5E7A55", roughness: 0.8 }));
    const vase = keep(new THREE.MeshStandardMaterial({ color: "#E8E2D6", roughness: 0.3 }));
    const bloomGeo = keep(new THREE.IcosahedronGeometry(1.7 * IN, 1));
    const leafGeo = keep(new THREE.SphereGeometry(1.2 * IN, 6, 4));
    const wax = keep(new THREE.MeshStandardMaterial({ color: "#F6F0E4", roughness: 0.6 }));
    const flame = keep(new THREE.MeshBasicMaterial({ color: "#ffcc66" }));
    const candleGeo = keep(new THREE.CylinderGeometry(0.45 * IN, 0.45 * IN, 1, 12));
    const flameGeo = keep(new THREE.ConeGeometry(0.22 * IN, 0.9 * IN, 8));
    const vaseGeo = keep(new THREE.CylinderGeometry(3 * IN, 2.4 * IN, 3.5 * IN, 24));
    let seed = 1;
    const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const bins = new Map<THREE.Material, THREE.BufferGeometry[]>();
    const put = (m: THREE.Mesh) => {
      m.updateMatrix();
      const g = (m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()).applyMatrix4(m.matrix);
      const mat = m.material as THREE.Material;
      bins.set(mat, [...(bins.get(mat) ?? []), g]);
    };
    for (const sx of spots) {
      const v = new THREE.Mesh(vaseGeo, vase);
      v.position.set(sx, TOP_Y + 1.75 * IN, 0);
      put(v);
      for (let i = 0; i < 26; i++) {
        const a = r() * Math.PI * 2, rad = r() * 4.5 * IN, h = 4 * IN + r() * 3.5 * IN - rad * 0.5;
        const isLeaf = i % 3 === 0;
        const m = new THREE.Mesh(isLeaf ? leafGeo : bloomGeo, isLeaf ? leaf : bloomColors[i % bloomColors.length]);
        m.position.set(sx + Math.cos(a) * rad * (isLeaf ? 1.3 : 1), TOP_Y + h, Math.sin(a) * rad * (isLeaf ? 1.3 : 1) * (t.shape === "round" || t.shape === "square" ? 1 : 0.8));
        m.scale.setScalar(0.8 + r() * 0.5);
        m.castShadow = true;
        put(m);
      }
      const heights = [8, 11, 14];
      heights.forEach((h, i) => {
        const a = (i / 3) * Math.PI * 2 + 0.5;
        const cx = sx + Math.cos(a) * 7.5 * IN, cz = Math.sin(a) * 7.5 * IN;
        const c = new THREE.Mesh(candleGeo, wax);
        c.scale.y = h * IN;
        c.position.set(cx, TOP_Y + (h * IN) / 2, cz);
        const f = new THREE.Mesh(flameGeo, flame);
        f.position.set(cx, TOP_Y + h * IN + 0.5 * IN, cz);
        put(c); put(f);
        if (sx === spots[0] && i === 2) candleTop = new THREE.Vector3(cx, TOP_Y + h * IN + 0.6 * IN, cz);
      });
    }
    // Bake the many small pieces into one mesh per material (a dozen tables stay smooth on a phone).
    for (const [mat, geos] of bins) {
      const merged = keep(mergeGeometries(geos)!);
      geos.forEach((g) => g.dispose());
      const mesh = new THREE.Mesh(merged, mat);
      mesh.castShadow = true;
      group.add(mesh);
    }
  }

  const s0 = seats[0] ?? { x: L / 2, z: 0, nx: 1, nz: 0 };
  const sFront = seats.reduce((best, s) => (s.z > best.z ? s : best), s0);
  const er = edgeRadius(t.shape, L, W, Math.PI / 4);
  const points: Record<HotspotKey, THREE.Vector3> = {
    room: new THREE.Vector3(-2.2, 2.3, -2.4),
    chair: new THREE.Vector3(sFront.x + sFront.nx * 17 * IN, 34 * IN, sFront.z + sFront.nz * 17 * IN),
    cloth: new THREE.Vector3(Math.cos(Math.PI / 4) * (er + 1.5 * IN), l.drop === "bare" ? TOP_Y - 0.6 * IN : TOP_Y - Math.min(drop, 14 * IN), Math.sin(Math.PI / 4) * (er + 1.5 * IN)),
    setting: new THREE.Vector3(sFront.x - sFront.nx * 9 * IN, TOP_Y + 2 * IN, sFront.z - sFront.nz * 9 * IN),
    centerpiece: center.clone().add(new THREE.Vector3(0, 8 * IN, 0)),
    candle: candleTop,
  };
  return {
    group, cloth, points, dims: { L, W, drop },
    dispose: () => disposables.forEach((x) => x.dispose()),
  };
}

function napkinGeometry(fold: string) {
  let g: THREE.BufferGeometry;
  if (fold === "fan") {
    g = new THREE.CylinderGeometry(0.1 * IN, 3 * IN, 6 * IN, 10, 1, true, -Math.PI / 2, Math.PI);
    g.translate(0, 3 * IN, 0);
  } else if (fold === "knot") {
    g = new THREE.TorusKnotGeometry(1.4 * IN, 0.7 * IN, 48, 8, 2, 3);
    g.scale(1, 0.55, 1);
    g.translate(0, 0.9 * IN, 0);
  } else if (fold === "pocket") {
    const a = new THREE.BoxGeometry(4.5 * IN, 0.5 * IN, 8 * IN).toNonIndexed();
    const b = new THREE.BoxGeometry(4.5 * IN, 0.35 * IN, 4 * IN).toNonIndexed();
    b.rotateX(0.08);
    b.translate(0, 0.4 * IN, 1.6 * IN);
    g = mergeGeometries([a, b])!;
  } else {
    g = new THREE.BoxGeometry(6 * IN, 0.4 * IN, 6 * IN);
    g.rotateY(Math.PI / 4);
  }
  // Napkins keep weave UVs roughly in meters.
  const uv = g.attributes.uv as THREE.BufferAttribute | undefined;
  if (uv) for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.15, uv.getY(i) * 0.15);
  return g;
}

// ---------- The scene controller ----------

export type SceneEvents = {
  onOrbit?: (active: boolean) => void;
  onFirstTouch?: () => void;
};

export class StudioScene {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private venue: Venue | null = null;
  private design: Design | null = null;
  private frame = 0;
  private fly: { from: THREE.Vector3; to: THREE.Vector3; tFrom: THREE.Vector3; tTo: THREE.Vector3; start: number; dur: number } | null = null;
  private settleStart = 0;
  private candle: THREE.PointLight;
  private envTex: THREE.Texture;
  private ro: ResizeObserver;
  private reduced: boolean;
  private touched = false;
  /** Called every frame with screen positions, so the UI can move its DOM hotspots without re-rendering. */
  onProject: ((pts: Record<HotspotKey | HandleKey, ScreenPoint>) => void) | null = null;

  constructor(private host: HTMLElement, private events: SceneEvents = {}) {
    this.reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: false, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.domElement.style.display = "block";
    this.renderer.domElement.style.touchAction = "none";
    host.appendChild(this.renderer.domElement);

    this.camera = new THREE.PerspectiveCamera(42, 1, 0.05, 80);
    this.camera.position.set(4.5, 3, 5.5);
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(0, 0.6, 0);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.minDistance = 0.6;
    this.controls.maxDistance = 11;
    this.controls.maxPolarAngle = Math.PI * 0.49;
    this.controls.enablePan = false;
    this.controls.autoRotate = !this.reduced;
    this.controls.autoRotateSpeed = 0.35;
    this.controls.addEventListener("start", () => {
      this.fly = null;
      if (!this.touched) { this.touched = true; this.controls.autoRotate = false; this.events.onFirstTouch?.(); }
      this.events.onOrbit?.(true);
    });
    this.controls.addEventListener("end", () => this.events.onOrbit?.(false));

    // Soft studio reflections so metal, glass and satin read as what they are.
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();
    this.scene.environment = this.envTex;

    this.candle = new THREE.PointLight("#ffb860", 0, 3.5, 1.8);
    this.scene.add(this.candle);

    if (process.env.NODE_ENV !== "production") (window as unknown as { __studio: unknown }).__studio = { THREE, scene: this.scene, renderer: this.renderer, camera: this.camera, controls: this.controls };
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(host);
    this.resize();
    this.loop = this.loop.bind(this);
    this.frame = requestAnimationFrame(this.loop);
  }

  static supported() {
    try {
      const c = document.createElement("canvas");
      return !!(c.getContext("webgl2") || c.getContext("webgl"));
    } catch {
      return false;
    }
  }

  stopAutoRotate() { this.touched = true; this.controls.autoRotate = false; }

  setDesign(d: Design) {
    const prev = this.design;
    this.design = d;
    const venueChanged = !prev || prev.venue.key !== d.venue.key || prev.venue.floor !== d.venue.floor || prev.venue.uplight !== d.venue.uplight;
    if (venueChanged) {
      if (this.venue) { this.scene.remove(this.venue.group); disposeTree(this.venue.group); }
      this.venue = buildVenue(d);
      this.scene.add(this.venue.group);
      this.scene.background = this.venue.background;
      this.scene.fog = new THREE.Fog(this.venue.background, 16, 38);
    }
    const tableChanged = !prev || JSON.stringify(prev.table) !== JSON.stringify(d.table) || JSON.stringify(prev.linens) !== JSON.stringify(d.linens) || JSON.stringify(prev.overrides) !== JSON.stringify(d.overrides);
    if (tableChanged) {
      const layoutSame = prev && JSON.stringify(prev.table) === JSON.stringify(d.table);
      this.tables.forEach((t) => this.scene.remove(t.group));
      const oldBuilt = this.builts;
      // Every table is real: each one renders its own style, so "Just this one" changes show where they are.
      const count = Math.min(tablePlan(d.table.guests, d.table.seats).tables, 11);
      const span = Math.max(d.table.length, d.table.width) * IN + 1.9;
      const spots: [number, number][] = [[0, 0]];
      for (let ring = 1; spots.length < count && ring < 4; ring++)
        for (let x = -ring; x <= ring; x++) for (let z = -ring; z <= ring; z++)
          if (Math.max(Math.abs(x), Math.abs(z)) === ring && z <= 0 && spots.length < count) spots.push([x, z]);
      const byLook = new Map<string, Built>();
      this.builts = [];
      this.tables = spots.map(([x, z], ti) => {
        const seatOv = Object.entries(d.overrides.seats).filter(([k]) => k.startsWith(`${ti}:`)).map(([k, v]) => [k.split(":")[1], v]);
        const key = JSON.stringify([tableStyle(d, ti), seatOv]);
        let built = byLook.get(key);
        if (!built) { built = buildTable(d, ti, true); byLook.set(key, built); this.builts.push(built); }
        const group = built.group.clone();
        group.position.set(x * span, 0, z * span * (d.table.shape === "rectangle" ? 0.8 : 1));
        group.userData.table = ti;
        if (ti !== this.focus) group.traverse((o) => { o.castShadow = false; });
        this.scene.add(group);
        return { group, built, pos: group.position.clone() };
      });
      oldBuilt.forEach((b) => b.dispose());
      if (this.focus >= this.tables.length) this.focus = 0;
      if (layoutSame) this.settleStart = performance.now();
      this.placeCandle();
      this.placeMarkers();
    }
    this.applyLights();
  }
  private tables: { group: THREE.Group; built: Built; pos: THREE.Vector3 }[] = [];
  private builts: Built[] = [];
  private focus = 0;
  private selection: Selection | null = null;
  private tableRing: THREE.Mesh | null = null;
  private seatDot: THREE.Mesh | null = null;

  /** The table the camera, hotspots and handles are about. */
  private get hero() { return this.tables[this.focus]?.built ?? null; }
  private get heroPos() { return this.tables[this.focus]?.pos ?? new THREE.Vector3(); }
  private heroPoint(k: HotspotKey) { return this.hero!.points[k].clone().add(this.heroPos); }

  private placeCandle() {
    if (this.hero) this.candle.position.copy(this.heroPoint("candle")).add(new THREE.Vector3(0, 0.05, 0));
  }

  /** Show which table or chair "Just this one" will change. Pass null to hide (All mode). */
  setSelection(sel: Selection | null) {
    this.selection = sel;
    if (sel && sel.table !== this.focus && sel.table < this.tables.length) {
      this.tables[this.focus]?.group.traverse((o) => { o.castShadow = false; });
      this.focus = sel.table;
      this.tables[this.focus].group.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.castShadow = true; });
      this.placeCandle();
      this.key();
    }
    this.placeMarkers();
  }
  private key() {
    if (!this.venue) return;
    const p = this.heroPos;
    this.venue.key.position.set(p.x + 3, 6, p.z + 2.5);
    this.venue.key.target.position.copy(p);
    this.venue.key.target.updateMatrixWorld();
  }

  private placeMarkers() {
    if (!this.tableRing) {
      const mat = new THREE.MeshBasicMaterial({ color: "#E2B25A", transparent: true, opacity: 0.85, depthWrite: false });
      this.tableRing = new THREE.Mesh(new THREE.RingGeometry(0.97, 1, 96), mat);
      this.tableRing.rotation.x = -Math.PI / 2;
      this.seatDot = new THREE.Mesh(new THREE.RingGeometry(0.2, 0.235, 48), mat);
      this.seatDot.rotation.x = -Math.PI / 2;
      this.scene.add(this.tableRing, this.seatDot);
    }
    const sel = this.selection, d = this.design;
    const show = !!sel && !!d && sel.table < this.tables.length;
    this.tableRing.visible = show && sel!.seat === null;
    this.seatDot!.visible = show && sel!.seat !== null;
    if (!show) return;
    const pos = this.tables[sel!.table].pos;
    const r = Math.max(d!.table.length, d!.table.width) * IN * 0.5 + 0.62;
    this.tableRing.scale.setScalar(r);
    this.tableRing.position.set(pos.x, 0.012, pos.z);
    if (sel!.seat !== null) {
      const s = seatPositions(d!.table)[sel!.seat];
      if (s) this.seatDot!.position.set(pos.x + s.x + s.nx * 10 * IN, 0.012, pos.z + s.z + s.nz * 10 * IN);
    }
  }

  /** What a tap landed on: a table, and a chair or place setting if it hit one. */
  pick(clientX: number, clientY: number): Selection | null {
    const r = this.renderer.domElement.getBoundingClientRect();
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1), this.camera);
    const hits = ray.intersectObjects(this.tables.map((t) => t.group), true);
    for (const h of hits) {
      let o: THREE.Object3D | null = h.object, table: number | undefined;
      while (o && table === undefined) { table = o.userData.table as number | undefined; o = o.parent; }
      if (table === undefined) continue;
      const seats = h.object.userData.seats as number[] | undefined;
      return { table, seat: seats && h.instanceId !== undefined ? seats[h.instanceId] : null };
    }
    return null;
  }

  private applyLights() {
    if (!this.venue || !this.design) return;
    const h = this.design.venue.houseLights; // 0..1
    const lv = Math.max(0.12, h); // floor so linens stay readable
    this.venue.hemi.intensity = 0.15 + lv * 0.9;
    this.venue.key.intensity = 0.25 + lv * 1.5;
    this.venue.accents.forEach((l, i) => { l.intensity = this.venue!.accentBase[i] * (0.4 + (1 - h) * 0.9); });
    this.candle.intensity = 0.4 + (1 - h) * 2.2;
    this.scene.environmentIntensity = 0.1 + lv * 0.35;
    this.renderer.toneMappingExposure = 0.78 + lv * 0.3;
  }

  private offsetView(v: { pos: THREE.Vector3; target: THREE.Vector3 } | undefined) {
    if (!v) return v;
    // Setting views are already in world space (built from heroPoint).
    // Portrait phones: step back so the whole table fits the narrower frame.
    const k = this.camera.aspect < 0.8 ? 1.4 : 1;
    const pos = v.target.clone().add(v.pos.clone().sub(v.target).multiplyScalar(k));
    return { pos: pos.add(this.heroPos), target: v.target.clone().add(this.heroPos) };
  }

  /** Camera views per step, scaled to the table (relative to the focused table). */
  viewFor(step: StepKey | HotspotKey) {
    const d = this.design;
    const span = d ? Math.max(d.table.length, d.table.width) * IN : 1.5;
    const k = span / 1.5;
    switch (step) {
      case "venue": case "room": case "reveal": return { pos: new THREE.Vector3(3.6 * k + 1.5, 2.6, 5.2 * k + 2.4), target: new THREE.Vector3(0, 0.6, -0.6) };
      case "table": case "chair": return { pos: new THREE.Vector3(2.0 * k + 0.8, 2.1 + 0.4 * k, 2.2 * k + 0.9), target: new THREE.Vector3(0, 0.55, 0) };
      case "linens": case "cloth": {
        // Low three-quarter view through a gap between two chairs, so the whole drop shows.
        const dir = d ? gapDir(d.table) : new THREE.Vector3(0.45, 0, 1).normalize();
        const dist = span * 0.5 + 2.4;
        return { pos: dir.clone().multiplyScalar(dist).setY(1.2), target: new THREE.Vector3(0, 0.4, 0) };
      }
      case "setting": {
        const p = this.hero?.points.setting.clone() ?? new THREE.Vector3(0, TOP_Y, 0.6);
        return { pos: p.clone().add(new THREE.Vector3(0.1, 0.55, 0.75)), target: p.clone() };
      }
      case "centerpieces": case "centerpiece": case "lighting": case "candle":
        return { pos: new THREE.Vector3(0.4, 1.15, 1.05 + span * 0.5), target: new THREE.Vector3(0, 0.85, 0) };
    }
  }

  flyTo(step: StepKey | HotspotKey) {
    const v = this.offsetView(this.viewFor(step));
    if (!v) return;
    this.stopAutoRotate();
    if (this.reduced) {
      this.camera.position.copy(v.pos);
      this.controls.target.copy(v.target);
      return;
    }
    this.fly = { from: this.camera.position.clone(), to: v.pos, tFrom: this.controls.target.clone(), tTo: v.target, start: performance.now(), dur: 950 };
  }

  /** Starting camera without animation. */
  jumpTo(step: StepKey) {
    const v = this.offsetView(this.viewFor(step));
    if (!v) return;
    this.camera.position.copy(v.pos);
    this.controls.target.copy(v.target);
  }

  /** Where the size handle sits (right edge of the top) and the hem handle (front of the cloth). */
  private handlePoints() {
    if (!this.hero || !this.design) return null;
    const { L, W, drop } = this.hero.dims;
    const isRect = this.design.table.shape !== "round";
    void isRect;
    const p = this.heroPos;
    const bare = tableStyle(this.design, this.focus).drop === "bare";
    const g = gapDir(this.design.table);
    const er = edgeRadius(this.design.table.shape, L, W, Math.atan2(g.z, g.x)) + 1.2 * IN;
    void W;
    return {
      size: new THREE.Vector3(p.x + L / 2 + 0.6 * IN, TOP_Y + 0.4 * IN, p.z),
      hem: new THREE.Vector3(p.x + g.x * er, bare ? TOP_Y - 0.5 * IN : TOP_Y - drop + 0.6 * IN, p.z + g.z * er),
    };
  }

  /** Converts a pointer position into a table length (inches) by intersecting the top's plane. */
  pointerToLength(clientX: number, clientY: number): number | null {
    const hit = this.rayToPlane(clientX, clientY, new THREE.Plane(new THREE.Vector3(0, 1, 0), -TOP_Y));
    if (!hit) return null;
    const d = this.design!;
    const p = this.heroPos;
    const dist = d.table.shape === "round" ? Math.hypot(hit.x - p.x, hit.z - p.z) : Math.abs(hit.x - p.x);
    return (dist * 2) / IN;
  }

  /** Converts a pointer position into a hem height ratio (0 floor .. 1 table top) on the front plane. */
  pointerToHem(clientX: number, clientY: number): number | null {
    if (!this.hero) return null;
    const g = gapDir(this.design!.table);
    const er = edgeRadius(this.design!.table.shape, this.hero.dims.L, this.hero.dims.W, Math.atan2(g.z, g.x));
    const onPlane = this.heroPos.clone().add(g.clone().multiplyScalar(er));
    const hit = this.rayToPlane(clientX, clientY, new THREE.Plane().setFromNormalAndCoplanarPoint(g, onPlane));
    if (!hit) return null;
    return Math.max(0, Math.min(1, hit.y / TOP_Y));
  }

  private rayToPlane(cx: number, cy: number, plane: THREE.Plane) {
    const r = this.renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
    const ray = new THREE.Raycaster();
    ray.setFromCamera(ndc, this.camera);
    const out = new THREE.Vector3();
    return ray.ray.intersectPlane(plane, out);
  }

  /** A JPEG of the current view, for saving the design as a picture. */
  snapshot(): string {
    this.renderer.render(this.scene, this.camera);
    return this.renderer.domElement.toDataURL("image/jpeg", 0.92);
  }

  private resize() {
    const w = this.host.clientWidth, h = this.host.clientHeight;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.renderer.domElement.style.width = "100%";
    this.renderer.domElement.style.height = "100%";
    this.camera.aspect = w / h;
    // Portrait phones need a wider lens to keep the table in frame.
    this.camera.fov = w / h < 0.8 ? 55 : 42;
    // Keep what we're looking at in the part of the screen the tray doesn't cover.
    const dy = Math.min(this.inset.bottom, h * 0.6) * 0.5;
    const dx = Math.min(this.inset.right, w * 0.5) * 0.5;
    if (dx || dy) this.camera.setViewOffset(w, h, dx, dy, w, h);
    else this.camera.clearViewOffset();
    this.camera.updateProjectionMatrix();
  }
  private inset = { bottom: 0, right: 0 };
  /** Size (px) of UI covering the bottom (phone tray) or right (desktop panel) of the canvas. */
  setInsets(bottom: number, right: number) {
    if (Math.abs(bottom - this.inset.bottom) < 4 && Math.abs(right - this.inset.right) < 4) return;
    this.inset = { bottom, right };
    this.resize();
  }

  private project(v: THREE.Vector3): ScreenPoint {
    const p = v.clone().project(this.camera);
    const w = this.host.clientWidth, h = this.host.clientHeight;
    return { x: ((p.x + 1) / 2) * w, y: ((1 - p.y) / 2) * h, visible: p.z < 1 && p.z > -1 && Math.abs(p.x) < 1.05 && Math.abs(p.y) < 1.05 };
  }

  private loop(now: number) {
    this.frame = requestAnimationFrame(this.loop);
    if (this.fly) {
      const t = Math.min(1, (now - this.fly.start) / this.fly.dur);
      const e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      this.camera.position.lerpVectors(this.fly.from, this.fly.to, e);
      this.controls.target.lerpVectors(this.fly.tFrom, this.fly.tTo, e);
      if (t >= 1) this.fly = null;
    }
    // A small settle when linens change: proportionate feedback, not a flourish.
    const cloth = this.tables[this.focus]?.group.getObjectByName("cloth");
    if (cloth && this.settleStart) {
      const t = (now - this.settleStart) / 420;
      if (t >= 1 || this.reduced) { cloth.scale.y = 1; this.settleStart = 0; }
      else cloth.scale.y = 1 - 0.018 * Math.sin(t * Math.PI) * (1 - t);
    }
    // Candle flicker.
    if (this.candle.intensity > 0 && !this.reduced) this.candle.distance = 3.5 + Math.sin(now / 90) * 0.08 + Math.sin(now / 37) * 0.05;
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
    if (this.onProject && this.hero) {
      const hp = this.handlePoints()!;
      const pts = {} as Record<HotspotKey | HandleKey, ScreenPoint>;
      (Object.keys(this.hero.points) as HotspotKey[]).forEach((k) => { pts[k] = this.project(this.heroPoint(k)); });
      pts.size = this.project(hp.size);
      pts.hem = this.project(hp.hem);
      this.onProject(pts);
    }
  }

  dispose() {
    cancelAnimationFrame(this.frame);
    this.ro.disconnect();
    this.controls.dispose();
    this.builts.forEach((b) => b.dispose());
    if (this.venue) disposeTree(this.venue.group);
    this.envTex.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}

function disposeTree(o: THREE.Object3D) {
  o.traverse((c) => {
    const m = c as THREE.Mesh;
    m.geometry?.dispose?.();
    const mat = m.material as THREE.Material | THREE.Material[] | undefined;
    if (Array.isArray(mat)) mat.forEach((x) => x.dispose());
    else mat?.dispose?.();
  });
}
