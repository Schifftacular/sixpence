// What sits on the table: place settings (per seat) and the placed pieces (centerpieces and lights).
// Everything is generated here from the design, in meters. Small pieces are merged per material so a dozen tables stay smooth.
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import {
  FLAMES, GLAZES, SETTING_KEYS, TINTS, bloomColors, glassCount, isLong, metalHex, metalsOf,
  type Design, type Item, type SeatStyle, type TableStyle,
} from "@/lib/studio/design";
import { usable } from "@/lib/studio/items";
import { weaveBump, woodMap } from "./textures";

const IN = 0.0254;
/** Everything sits just above the runner or overlay, so a layer never swallows the flatware. */
const LIFT = 0.28;
export type Seat = { x: number; z: number; nx: number; nz: number };
export type PieceCtx = {
  d: Design; ti: number; style: TableStyle; seats: Seat[]; seatLooks: SeatStyle[]; group: THREE.Group; topY: number;
  keep: <T extends { dispose: () => void }>(x: T) => T;
  fabricMaterial: (fabric: string, hex: string) => THREE.Material;
  napkinGeometry: (fold: string) => THREE.BufferGeometry;
};

const metalMat = (hex: string, rough = 0.3) => new THREE.MeshStandardMaterial({ color: hex, metalness: 1, roughness: rough });
// Standard, not physical: there can be 300 glasses in view and a phone has to draw them all.
const glassMat = (hex: string, opacity = 0.28) => new THREE.MeshStandardMaterial({ color: hex, roughness: 0.04, metalness: 0.1, transparent: true, opacity, depthWrite: false });
/** Merge geometries of any kind (boxes, lathes, spheres) into one. */
function merge(list: THREE.BufferGeometry[]) {
  const flat = list.map((g) => (g.index ? g.toNonIndexed() : g));
  const out = mergeGeometries(flat)!;
  list.forEach((g) => g.dispose());
  flat.forEach((g) => g.dispose());
  return out;
}
const box = (w: number, h: number, d: number, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w * IN, h * IN, d * IN).translate(x * IN, y * IN, z * IN);
const lathe = (rs: number[], ys: number[], seg = 20) => new THREE.LatheGeometry(rs.map((r, i) => new THREE.Vector2(r * IN, ys[i] * IN)), seg);

// ---------- Place settings ----------

function flatwareGeo(piece: "fork" | "knife" | "spoon", style: string) {
  const w = style === "modern" ? 0.3 : style === "hammered" ? 0.5 : 0.4;
  const h = style === "hammered" ? 0.16 : 0.11;
  if (piece === "fork") return merge([box(w, h, 4.6, 0, 0, -1.4), box(style === "modern" ? 0.6 : 0.78, h, 2.7, 0, 0, 2.2)]);
  if (piece === "knife") return merge([box(w, h, 4, 0, 0, -1.8), box(style === "modern" ? 0.5 : 0.65, h * 0.8, 4.4, 0.05, 0, 2.3)]);
  const bowl = new THREE.SphereGeometry(0.68 * IN, 12, 8).scale(1, 0.25, 1.35).translate(0, 0, 2.7 * IN);
  return merge([box(w, h, 5.2, 0, 0, -0.9), bowl]);
}
const GLASS_SHAPES = {
  water: { r: [0, 1.3, 1.4, 0.3, 0.3, 1.4, 1.6, 1.55], y: [0, 0.1, 0.25, 0.4, 2.2, 3.2, 5.5, 6.2] },
  wine: { r: [0, 1.3, 1.4, 0.25, 0.25, 1.1, 1.5, 1.45], y: [0, 0.1, 0.25, 0.4, 3.5, 4.2, 6.5, 7.5] },
  flute: { r: [0, 1.1, 1.2, 0.22, 0.22, 0.7, 0.95, 0.9], y: [0, 0.1, 0.22, 0.35, 4, 5, 8.3, 9] },
};
/** Glass positions in the seat's own frame: inches to the guest's right, and inches toward the table's centre. */
const GLASS_AT: [keyof typeof GLASS_SHAPES, number, number][] = [["water", 5.4, 6.6], ["wine", 7.6, 4.9], ["flute", 3.1, 8.2]];

export function buildSettings(c: PieceCtx) {
  const { seats, seatLooks, group, keep, topY } = c;
  const groups = new Map<string, number[]>();
  seatLooks.forEach((st, i) => {
    const k = JSON.stringify([SETTING_KEYS.map((key) => st[key]), st.napkinFold, st.napkinColor]);
    groups.set(k, [...(groups.get(k) ?? []), i]);
  });
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1);
  for (const idx of groups.values()) {
    const st = seatLooks[idx[0]];
    const metals = metalsOf(st);
    const n = idx.length;
    const made: THREE.InstancedMesh[] = [];
    /** One instanced mesh with `per` copies per seat; `place(seatSlot, k)` gives right/up/in offsets (inches) and a turn. */
    const inst = (geo: THREE.BufferGeometry, mat: THREE.Material, per: number, place: (k: number) => [number, number, number, number?], shadow = false) => {
      const mesh = new THREE.InstancedMesh(keep(geo), keep(mat), n * per);
      idx.forEach((si, j) => {
        const s = seats[si];
        const px = s.x - s.nx * 8 * IN, pz = s.z - s.nz * 8 * IN;
        const rx = -s.nz, rz = s.nx;
        q.setFromAxisAngle(up, Math.atan2(-s.nx, -s.nz));
        for (let k = 0; k < per; k++) {
          const [dr, dy, din, turn = 0] = place(k);
          q2.setFromAxisAngle(up, turn).premultiply(q);
          m4.compose(new THREE.Vector3(px + rx * dr * IN - s.nx * din * IN, topY + (dy + LIFT) * IN, pz + rz * dr * IN - s.nz * din * IN), q2, one);
          mesh.setMatrixAt(j * per + k, m4);
        }
      });
      // Tapping any part of a setting picks that seat.
      mesh.userData = { kind: "chair", seats: idx.flatMap((si) => Array(per).fill(si)) };
      mesh.castShadow = shadow;
      mesh.receiveShadow = true;
      group.add(mesh);
      made.push(mesh);
      return mesh;
    };

    // Charger.
    let plateY = 0.3;
    if (st.charger !== "none") {
      const mat = st.charger === "metal" ? metalMat(metalHex(metals.chargerMetal), 0.35)
        : st.charger === "glass" ? glassMat("#F4F8FA", 0.4)
        : st.charger === "wood" ? new THREE.MeshStandardMaterial({ map: woodMap("#8A5A36", "charger"), roughness: 0.7 })
        : new THREE.MeshStandardMaterial({ color: "#B58B5A", roughness: 0.95, bumpMap: weaveBump(), bumpScale: 2.5 });
      const thick = st.charger === "wood" ? 0.7 : 0.3;
      const geo = st.charger === "rattan"
        ? merge([new THREE.CylinderGeometry(6.5 * IN, 6.5 * IN, thick * IN, 40), new THREE.TorusGeometry(6.4 * IN, 0.28 * IN, 6, 40).rotateX(Math.PI / 2).translate(0, 0.15 * IN, 0)])
        : new THREE.CylinderGeometry(6.5 * IN, (st.charger === "wood" ? 6.3 : 6.5) * IN, thick * IN, 40);
      inst(geo, mat, 1, () => [0, thick / 2, 0]);
      plateY = thick + 0.28;
    }
    // Plate, with an optional metal rim.
    const glaze = GLAZES.find((g) => g.key === st.glaze)!;
    inst(new THREE.CylinderGeometry(5.2 * IN, 4.2 * IN, 0.5 * IN, 40), new THREE.MeshStandardMaterial({ color: glaze.hex, roughness: st.glaze === "speckled" || st.glaze === "charcoal" ? 0.6 : 0.25 }), 1, () => [0, plateY, 0]);
    if (st.plateRim) inst(new THREE.TorusGeometry(5.15 * IN, 0.07 * IN, 6, 48).rotateX(Math.PI / 2), metalMat(metalHex(metals.rimMetal), 0.25), 1, () => [0, plateY + 0.25, 0]);
    const onPlate = plateY + 0.27;

    // Paper and napkin. The menu lies on flat folds and under standing ones.
    const standing = st.napkinFold === "fan" || st.napkinFold === "knot";
    const paper = new THREE.MeshStandardMaterial({ color: "#FCFAF5", roughness: 0.85 });
    if (st.menuCard) inst(box(4.3, 0.04, 9), paper, 1, () => [standing ? 0 : 0.2, onPlate + (standing ? 0.02 : 0.62), 0, standing ? 0 : -0.06]);
    const napkin = inst(c.napkinGeometry(st.napkinFold), c.fabricMaterial("linen", st.napkinColor), 1, () => [0, onPlate + (standing && st.menuCard ? 0.05 : 0), standing ? -0.4 : 0], true);
    void napkin;
    if (st.placeCard) {
      const tent = merge([box(3.4, 0.04, 2.1).rotateX(1.05).translate(0, 0.9 * IN, 0.5 * IN), box(3.4, 0.04, 2.1).rotateX(-1.05).translate(0, 0.9 * IN, -0.5 * IN)]);
      inst(tent, paper.clone(), 1, () => [0, 0, 8.7]);
    }

    // Flatware: forks left, knife and spoon right, dessert spoon above the plate.
    const fMat = () => metalMat(metalHex(metals.flatwareMetal), st.flatware === "hammered" ? 0.5 : 0.22);
    const forkAt = st.pieces === 5 ? [-7.1, -8.0] : [-7.2];
    inst(flatwareGeo("fork", st.flatware), fMat(), forkAt.length, (k) => [forkAt[k], 0.08, k ? -0.4 : 0]);
    inst(flatwareGeo("knife", st.flatware), fMat(), 1, () => [7.1, 0.08, 0]);
    if (st.pieces >= 3) {
      const spoonAt: [number, number, number, number?][] = st.pieces === 5 ? [[8.0, 0.08, 0], [0, 0.08, 6.9, Math.PI / 2]] : [[8.0, 0.08, 0]];
      inst(flatwareGeo("spoon", st.flatware), fMat(), spoonAt.length, (k) => spoonAt[k]);
    }

    // Glasses.
    const tint = TINTS.find((x) => x.key === st.glassTint)!;
    GLASS_AT.slice(0, glassCount(st.glasses)).forEach(([shape, dr, din]) => {
      const g = GLASS_SHAPES[shape];
      inst(lathe(g.r, g.y), glassMat(tint.hex, st.glassTint === "clear" ? 0.28 : 0.5), 1, () => [dr, 0, din]);
      if (st.glassRim) inst(new THREE.TorusGeometry(g.r[g.r.length - 1] * IN, 0.045 * IN, 6, 28).rotateX(Math.PI / 2), metalMat(metalHex(metals.glassMetal), 0.2), 1, () => [dr, g.y[g.y.length - 1], din]);
    });
    made.forEach((m) => { m.instanceMatrix.needsUpdate = true; });
  }
}

// ---------- Centerpieces and lights ----------

export type BuiltItems = { flames: THREE.Vector3[]; cpTop: THREE.Vector3 | null };

function numberTexture(n: number) {
  const cv = document.createElement("canvas");
  cv.width = 128; cv.height = 192;
  const g = cv.getContext("2d")!;
  g.fillStyle = "#FCFAF5"; g.fillRect(0, 0, 128, 192);
  g.strokeStyle = "#C9A15A"; g.lineWidth = 3; g.strokeRect(8, 8, 112, 176);
  g.fillStyle = "#2B2A28"; g.textAlign = "center"; g.textBaseline = "middle";
  g.font = "600 84px Georgia, serif";
  g.fillText(String(n), 64, 100);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildItems(c: PieceCtx): BuiltItems {
  const { style: s, group, keep, topY, d } = c;
  const t = d.table;
  const flames: THREE.Vector3[] = [];
  let cpTop: THREE.Vector3 | null = null;
  if (!s.items.length) return { flames, cpTop };

  const colors = bloomColors(s);
  const bloomMats = colors.map((hex) => keep(new THREE.MeshStandardMaterial({ color: hex, roughness: 0.8 })));
  const leaf = keep(new THREE.MeshStandardMaterial({ color: "#5E7A55", roughness: 0.8 }));
  const leafDark = keep(new THREE.MeshStandardMaterial({ color: "#3F5A3C", roughness: 0.85 }));
  const bark = keep(new THREE.MeshStandardMaterial({ color: "#5A4334", roughness: 0.9 }));
  const holderHex = metalHex(s.holderMetal ?? s.metal);
  const holder = keep(metalMat(holderHex, 0.3));
  const vessel = keep(
    s.vessel === "glass" ? glassMat("#EAF2F4", 0.4)
    : s.vessel === "metal" ? metalMat(holderHex, 0.35)
    : s.vessel === "stone" ? new THREE.MeshStandardMaterial({ color: "#9A968E", roughness: 0.95 })
    : new THREE.MeshStandardMaterial({ color: "#E8E2D6", roughness: 0.3 }),
  );
  const wax = keep(new THREE.MeshStandardMaterial({ color: "#F6F0E4", roughness: 0.6, emissive: "#5a3a12", emissiveIntensity: 0.25 }));
  const flameHex = FLAMES.find((f) => f.key === s.flame)!.hex;
  const flameMat = keep(new THREE.MeshBasicMaterial({ color: new THREE.Color(flameHex).multiplyScalar(1.6) }));
  const clear = keep(glassMat("#FFFFFF", 0.25));
  const water = keep(new THREE.MeshPhysicalMaterial({ color: "#CFE3E8", roughness: 0.05, transparent: true, opacity: 0.55 }));

  const G = {
    bloom: keep(new THREE.IcosahedronGeometry(1.7 * IN, 1)),
    rose: keep(new THREE.SphereGeometry(1.5 * IN, 10, 8)),
    tiny: keep(new THREE.IcosahedronGeometry(0.9 * IN, 0)),
    leaf: keep(new THREE.SphereGeometry(1.2 * IN, 6, 4).scale(1, 0.45, 1.7)),
    cyl: keep(new THREE.CylinderGeometry(1, 1, 1, 14)),
    cylOpen: keep(new THREE.CylinderGeometry(1, 1, 1, 20, 1, true)),
    flame: keep(new THREE.ConeGeometry(0.22 * IN, 0.9 * IN, 8)),
    disc: keep(new THREE.CylinderGeometry(1, 1, 1, 24)),
    box: keep(new THREE.BoxGeometry(1, 1, 1)),
    compote: keep(lathe([0, 2.2, 2.3, 0.6, 0.6, 3.4, 3.8], [0, 0.1, 0.3, 0.6, 2, 3, 4.2], 24)),
  };
  const bins = new Map<THREE.Material, THREE.BufferGeometry[]>();
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  /** Add a piece: position in inches (y above the table top), scale, rotation. */
  const put = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, sx = 1, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0) => {
    q.setFromEuler(e.set(rx, ry, rz));
    m4.compose(new THREE.Vector3(x * IN, topY + (y + LIFT) * IN, z * IN), q, new THREE.Vector3(sx, sy, sz));
    const g = (geo.index ? geo.toNonIndexed() : geo.clone()).applyMatrix4(m4);
    bins.set(mat, [...(bins.get(mat) ?? []), g]);
  };
  /** A cylinder given in inches. */
  const cyl = (mat: THREE.Material, x: number, y0: number, z: number, r: number, h: number, open = false) => put(open ? G.cylOpen : G.cyl, mat, x, y0 + h / 2, z, r * IN, h * IN, r * IN);
  const flame = (x: number, y: number, z: number) => {
    put(G.flame, flameMat, x, y + 0.5, z);
    flames.push(new THREE.Vector3(x * IN, topY + (y + 0.6) * IN, z * IN));
  };
  const count = (base: number) => Math.round(base * [0.6, 1, 1.5][s.fullness - 1]);
  /** A mound or ball of flowers. */
  const blooms = (r: () => number, cx: number, cy: number, cz: number, rad: number, n: number, ball: boolean, squashZ = 1) => {
    const leafShare = s.bloom === "greens" ? 0.65 : s.bloom === "roses" ? 0.15 : s.bloom === "wild" ? 0.25 : 0.33;
    for (let i = 0; i < n; i++) {
      const a = r() * Math.PI * 2, u = r();
      const isLeaf = r() < leafShare;
      let x: number, y: number, z: number;
      if (ball) {
        const phi = Math.acos(2 * u - 1);
        const rr = rad * (0.75 + r() * 0.3);
        x = Math.sin(phi) * Math.cos(a) * rr; y = Math.cos(phi) * rr; z = Math.sin(phi) * Math.sin(a) * rr;
      } else {
        const rr = Math.sqrt(u) * rad;
        x = Math.cos(a) * rr; z = Math.sin(a) * rr;
        y = (s.bloom === "wild" ? 1.4 : 1) * (rad * 0.75 * Math.cos((rr / rad) * 1.2) + r() * 1.5);
      }
      const sc = s.bloom === "wild" ? 0.55 + r() * 0.45 : 0.8 + r() * 0.5;
      if (isLeaf) put(G.leaf, i % 4 ? leaf : leafDark, cx + x * 1.15, cy + y * 0.9, cz + z * 1.15 * squashZ, sc * 1.2, sc * 1.2, sc * 1.2, r() - 0.5, a, r() - 0.5);
      else put(s.bloom === "roses" ? G.rose : s.bloom === "wild" && i % 2 ? G.tiny : G.bloom, bloomMats[i % bloomMats.length], cx + x, cy + y, cz + z * squashZ, sc);
    }
  };

  const u = usable(t);
  s.items.forEach((it: Item, n) => {
    let seed = 7 + n * 131 + c.ti * 17;
    const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const { x, z } = it;
    const rot = (it.rot * Math.PI) / 180;
    const top = (h: number) => { if (!cpTop) cpTop = new THREE.Vector3(x * IN, topY + h * IN, z * IN); };
    switch (it.kind) {
      case "low": {
        put(G.compote, vessel, x, 0, z);
        blooms(r, x, 4, z, 5.2, count(26), false, isLong(t.shape) ? 0.85 : 1);
        top(9);
        break;
      }
      case "tall": {
        const h = s.cpHeight;
        cyl(vessel, x, 0, z, 2.6, 0.4);
        cyl(vessel, x, 0.4, z, 0.45, h - 2);
        cyl(vessel, x, h - 1.8, z, 2.2, 0.5);
        blooms(r, x, h + 5.5, z, 6.5, count(46), true);
        top(h + 6);
        break;
      }
      case "garland": {
        if (isLong(t.shape)) {
          const half = u.rx * 0.97, steps = Math.round((half * 2) / 2.4);
          for (let i = 0; i <= steps; i++) {
            const gx = -half + (i / steps) * half * 2;
            put(G.leaf, i % 3 ? leaf : leafDark, gx, 0.6 + r() * 0.5, z + (r() - 0.5) * 3.2, 1.3 + r() * 0.5, 1.3, 1.3 + r() * 0.5, r() * 0.4, r() * Math.PI, 0);
            put(G.leaf, i % 2 ? leaf : leafDark, gx + 1, 0.9 + r() * 0.6, z + (r() - 0.5) * 2.2, 1.1, 1.1, 1.2, r() * 0.5, r() * Math.PI, 0);
            if (s.bloom !== "greens" && i % ([5, 3, 2][s.fullness - 1]) === 0) put(s.bloom === "roses" ? G.rose : G.bloom, bloomMats[i % bloomMats.length], gx, 1.4, z + (r() - 0.5) * 2, 0.75 + r() * 0.3);
          }
        } else {
          const rad = Math.min(11, Math.max(5, Math.min(u.rx, u.rz) * 0.75)), steps = 34;
          for (let i = 0; i < steps; i++) {
            const a = (i / steps) * Math.PI * 2 + rot;
            const gx = x + Math.cos(a) * rad, gz = z + Math.sin(a) * rad;
            put(G.leaf, i % 3 ? leaf : leafDark, gx + (r() - 0.5), 0.6 + r() * 0.5, gz + (r() - 0.5), 1.3, 1.3, 1.5, r() * 0.4, -a, 0);
            if (s.bloom !== "greens" && i % ([6, 4, 2][s.fullness - 1]) === 0) put(s.bloom === "roses" ? G.rose : G.bloom, bloomMats[i % bloomMats.length], gx, 1.4, gz, 0.75 + r() * 0.3);
          }
        }
        top(4);
        break;
      }
      case "bud": {
        const k = [3, 4, 5][s.fullness - 1];
        for (let i = 0; i < k; i++) {
          const a = (i / k) * Math.PI * 2 + rot + 0.4, rr = k === 1 ? 0 : 2.6;
          const bx = x + Math.cos(a) * rr, bz = z + Math.sin(a) * rr, h = 3.5 + r() * 3.5;
          cyl(vessel, bx, 0, bz, 0.75 + r() * 0.25, h);
          cyl(leafDark, bx, h, bz, 0.08, 2.4);
          if (s.bloom === "greens") put(G.leaf, leaf, bx, h + 2.6, bz, 1.2, 1.2, 1.2, 0.4, a, 0);
          else put(s.bloom === "roses" ? G.rose : G.bloom, bloomMats[(i + n) % bloomMats.length], bx, h + 2.8, bz, 0.7 + r() * 0.25);
          put(G.leaf, leaf, bx + 0.5, h + 1.4, bz, 0.7, 0.7, 0.7, 0.6, a, 0);
        }
        top(10);
        break;
      }
      case "tree": {
        const h = Math.max(22, s.cpHeight + 4);
        cyl(vessel, x, 0, z, 3, 2.6);
        cyl(bark, x, 2.6, z, 0.55, h * 0.55);
        const fork = 2.6 + h * 0.55;
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2 + rot, lean = 0.55 + r() * 0.35, len = h * 0.42;
          const mx = x + Math.cos(a) * Math.sin(lean) * len * 0.5, mz = z + Math.sin(a) * Math.sin(lean) * len * 0.5;
          put(G.cyl, bark, mx, fork + Math.cos(lean) * len * 0.5, mz, 0.22 * IN, len * IN, 0.22 * IN, 0, -a, -lean);
          const ex = x + Math.cos(a) * Math.sin(lean) * len, ez = z + Math.sin(a) * Math.sin(lean) * len, ey = fork + Math.cos(lean) * len;
          for (let b = 0; b < count(9); b++) put(G.tiny, bloomMats[(b + i) % bloomMats.length], ex + (r() - 0.5) * 6, ey + (r() - 0.5) * 5 - 1, ez + (r() - 0.5) * 6, 0.7 + r() * 0.7);
        }
        for (let b = 0; b < count(14); b++) put(G.tiny, bloomMats[b % bloomMats.length], x + (r() - 0.5) * 9, fork + h * 0.3 + (r() - 0.5) * 6, z + (r() - 0.5) * 9, 0.8 + r() * 0.6);
        top(h + 6);
        break;
      }
      case "votive": {
        cyl(clear, x, 0, z, 1.15, 2.3, true);
        cyl(wax, x, 0.1, z, 0.95, 1.1);
        flame(x, 1.2, z);
        break;
      }
      case "taper": {
        const h = s.taperHeight;
        cyl(holder, x, 0, z, 1.3, 0.25);
        cyl(holder, x, 0.25, z, 0.35, 2.2 + (n % 3));
        cyl(holder, x, 2.45 + (n % 3), z, 0.7, 0.3);
        const base = 2.75 + (n % 3);
        cyl(wax, x, base, z, 0.4, h);
        flame(x, base + h, z);
        break;
      }
      case "pillar": {
        const h = 4 + (n % 3) * 1.5;
        cyl(holder, x, 0, z, 2, 0.2);
        cyl(wax, x, 0.2, z, 1.5, h);
        flame(x, 0.2 + h, z);
        break;
      }
      case "lantern": {
        const w = 2.4, h = 9;
        put(G.box, holder, x, 0.15, z, w * 2.2 * IN, 0.3 * IN, w * 2.2 * IN, 0, rot, 0);
        put(G.box, holder, x, h, z, w * 2.2 * IN, 0.3 * IN, w * 2.2 * IN, 0, rot, 0);
        for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
          const px = Math.cos(rot) * sx * w - Math.sin(rot) * sz * w, pz = Math.sin(rot) * sx * w + Math.cos(rot) * sz * w;
          put(G.box, holder, x + px, h / 2, z + pz, 0.25 * IN, h * IN, 0.25 * IN, 0, rot, 0);
        }
        put(G.compote, holder, x, h + 0.1, z, 0.5, 0.35, 0.5);
        cyl(wax, x, 0.3, z, 1.3, 4);
        flame(x, 4.3, z);
        break;
      }
      case "hurricane": {
        cyl(holder, x, 0, z, 2.9, 0.3);
        cyl(clear, x, 0.3, z, 2.6, 9, true);
        cyl(wax, x, 0.3, z, 1.4, 5);
        flame(x, 5.3, z);
        break;
      }
      case "candelabra": {
        cyl(holder, x, 0, z, 2.8, 0.4);
        cyl(holder, x, 0.4, z, 0.4, 12);
        const dx = Math.cos(rot) * 4, dz = Math.sin(rot) * 4;
        put(G.box, holder, x, 11.5, z, 8.6 * IN, 0.35 * IN, 0.35 * IN, 0, -rot, 0);
        [[-1, 11.5], [0, 12.4], [1, 11.5]].forEach(([k, y]) => {
          cyl(holder, x + dx * k, y, z + dz * k, 0.7, 0.3);
          cyl(wax, x + dx * k, y + 0.3, z + dz * k, 0.4, s.taperHeight * 0.8);
          flame(x + dx * k, y + 0.3 + s.taperHeight * 0.8, z + dz * k);
        });
        break;
      }
      case "floatbowl": {
        cyl(clear, x, 0, z, 4.4, 3.2, true);
        cyl(clear, x, 0, z, 4.4, 0.15);
        cyl(water, x, 0.15, z, 4.25, 2.1);
        for (let i = 0; i < 3; i++) {
          const a = (i / 3) * Math.PI * 2 + rot;
          cyl(wax, x + Math.cos(a) * 2, 2.2, z + Math.sin(a) * 2, 0.9, 0.5);
          flame(x + Math.cos(a) * 2, 2.7, z + Math.sin(a) * 2);
        }
        if (s.bloom !== "greens") put(G.rose, bloomMats[0], x, 2.5, z, 0.6);
        break;
      }
      case "number": {
        cyl(holder, x, 0, z, 1.3, 0.25);
        cyl(holder, x, 0.25, z, 0.12, 6);
        const tex = keep(numberTexture(c.ti + 1));
        const card = new THREE.Mesh(keep(new THREE.BoxGeometry(4 * IN, 6 * IN, 0.06 * IN)), [0, 1, 2, 3].map(() => keep(new THREE.MeshStandardMaterial({ color: "#FCFAF5", roughness: 0.85 }))).concat([keep(new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85 })), keep(new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85 }))]));
        card.position.set(x * IN, topY + 8.2 * IN, z * IN);
        card.rotation.y = -rot;
        group.add(card);
        break;
      }
    }
  });
  for (const [mat, geos] of bins) {
    const merged = keep(mergeGeometries(geos)!);
    geos.forEach((g) => g.dispose());
    const mesh = new THREE.Mesh(merged, mat);
    mesh.castShadow = !(mat as THREE.Material).transparent;
    group.add(mesh);
  }
  return { flames, cpTop };
}
