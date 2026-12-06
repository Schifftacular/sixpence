// The suit builder: shirt, trousers, jacket with real lapels, vest or cummerbund, neckwear, pocket
// square, boutonniere, shoes and socks. Flat pieces (lapels, ties, pockets) are drawn in the front
// plane and laid onto the body with Body.wrap, so they follow the chest.
import * as THREE from "three";
import type { Suit } from "@/lib/attire/model";
import type { Body, Figure } from "./body";
import { clamp, grid, lerp, mergeAll, smooth, sweep, v3, type V3 } from "./geo";
import { fabric, metalMaterial, petals } from "./materials";
import { flowerCluster, type Anchors } from "./gown";

const TAU = Math.PI * 2;
const COLS = 96;

const lum = (hex: string) => { const c = new THREE.Color(hex); return c.r * 0.3 + c.g * 0.59 + c.b * 0.11; };

export function buildSuit(fig: Figure, s: Suit): { group: THREE.Group; anchors: Anchors } {
  const b = fig.body;
  const group = new THREE.Group();
  const anchors: Anchors = {};
  const fab = s.fabric === "velvet" ? "velvet" : s.fabric;
  const jacketMat = fabric(fab, s.color, { pattern: s.pattern });
  const trouserColor = s.trousers ?? (s.style === "dinner" ? "#16171A" : s.color);
  const trouserMat = fabric(s.fabric === "velvet" ? "wool" : fab, trouserColor, { pattern: s.trousers ? "solid" : s.pattern });
  const facingColor = s.style === "dinner" ? s.color : trouserColor === s.color ? s.color : trouserColor;
  const facingMat = s.facing ? fabric("satin", facingColor) : jacketMat;
  const shirtMat = fabric("cotton", s.shirt);
  const ease = s.fit === "slim" ? 0.017 : 0.026;

  // ----- Shirt (only the front opening shows) -----
  const shirt = grid(30, COLS, (i, j) => {
    const th = -Math.PI + (j / COLS) * TAU;
    return b.torso(lerp(b.neckBaseY + 0.002, b.waistY - 0.06, i / 30), th, 0.004);
  }, true);
  group.add(new THREE.Mesh(shirt, shirtMat));
  // Collar band and points.
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.051, 0.056, 0.042, 32, 1, true), shirtMat);
  collar.position.set(0, b.neckBaseY + 0.024, 0.006);
  group.add(collar);
  for (const sd of [-1, 1]) {
    const pts: [number, number][] = [[sd * 0.006, b.neckBaseY + 0.004], [sd * 0.045, b.neckBaseY + 0.038], [sd * 0.05, b.neckBaseY + 0.012], [sd * (s.neckwear === "none" ? 0.05 : 0.032), b.neckBaseY - 0.035]];
    group.add(flatPiece(b, pts, 0.012, shirtMat));
  }

  // ----- Trousers -----
  const hemY = s.break === "full" ? 0.03 : s.break === "none" ? 0.05 : 0.105 * b.s;
  for (const [k, leg] of b.legs.entries()) {
    const curve = new THREE.CatmullRomCurve3(leg.pts);
    const pts: V3[] = [];
    const tEnd = clamp((leg.pts[0].y - hemY) / (leg.pts[0].y - leg.pts[2].y), 0, 1.04);
    for (let q = 0; q <= 10; q++) pts.push(curve.getPointAt(Math.min(1, (q / 10) * tEnd)));
    if (tEnd > 1) pts[pts.length - 1].y = hemY;
    const tr = (t: number) => {
      const legR = leg.r(t * Math.min(1, tEnd));
      const roomy = s.fit === "slim" ? 0.012 : 0.02;
      return Math.max(legR + roomy + 0.006 * (1 - t), lerp(0.07, s.fit === "slim" ? 0.047 : 0.055, smooth(0, 1, t)) * Math.sqrt(b.w));
    };
    const m = new THREE.Mesh(sweep(pts, tr, { segs: 28, radial: 22 }), trouserMat);
    m.castShadow = true;
    group.add(m);
    if (s.style === "tux") {
      // Satin side stripe.
      const stripe: V3[] = pts.map((p, q) => p.clone().add(v3((k === 0 ? -1 : 1) * (tr(q / 10) + 0.001), 0, 0)));
      group.add(new THREE.Mesh(sweep(stripe, () => 0.004, { segs: 20, radial: 4, squash: 0.25 }), fabric("satin", trouserColor === "#16171A" ? "#0E0E10" : trouserColor)));
    }
    // Socks show with cropped trousers.
    if (s.break === "cropped") {
      const ank = leg.pts[2];
      const sock = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.037, hemY - 0.03, 18, 1, true), fabric("cotton", s.socks));
      sock.position.set(ank.x, 0.03 + (hemY - 0.03) / 2, ank.z);
      group.add(sock);
    }
  }
  // Seat of the trousers.
  const seat = grid(14, COLS, (i, j) => {
    const th = -Math.PI + (j / COLS) * TAU;
    return b.torso(lerp(b.waistY - 0.03, b.crotchY - 0.02, i / 14), th, 0.012);
  }, true);
  group.add(new THREE.Mesh(seat, trouserMat));

  // ----- Shoes -----
  group.add(shoes(b, s));
  anchors.shoes = v3(b.legs[1].pts[2].x + 0.03, 0.06, 0.12);

  // ----- Vest / cummerbund -----
  const buttonY = s.buttons === "double" ? b.waistY - 0.005 : s.buttons === "two" ? b.waistY + 0.015 : b.waistY - 0.01;
  const vY = s.buttons === "double" ? b.bustY - 0.02 : buttonY; // where the jacket's front opening ends
  if (s.vest === "vest") {
    const vestMat = fabric(s.fabric === "velvet" ? "wool" : fab, s.vestColor ?? s.color, { pattern: s.vestColor ? "solid" : s.pattern });
    const vest = grid(24, COLS, (i, j) => {
      const th = -Math.PI + (j / COLS) * TAU;
      const phi = Math.abs(th);
      const top = lerp(b.bustY + 0.02, b.neckBaseY - 0.01, smooth(0, 0.55, phi));
      const bottom = b.waistY - 0.07 - 0.04 * Math.max(0, 1 - Math.abs(phi - 0.18) / 0.18);
      return b.torso(lerp(top, bottom, i / 24), th, 0.009);
    }, true);
    group.add(new THREE.Mesh(vest, vestMat));
    for (let k = 0; k < 4; k++) group.add(button(b, 0, lerp(b.bustY + 0.0, b.waistY - 0.06, k / 3), 0.012, "#2A2522", 0.006));
  } else if (s.vest === "cummerbund") {
    const cb = grid(6, COLS, (i, j) => {
      const th = -Math.PI + (j / COLS) * TAU;
      return b.torso(lerp(b.waistY + 0.015, b.waistY - 0.065, i / 6), th, 0.009 + 0.0015 * Math.sin(i * Math.PI));
    }, true);
    group.add(new THREE.Mesh(cb, fabric("satin", s.vestColor ?? s.neckColor)));
  }

  // ----- Neckwear -----
  const neckMat = fabric(s.neckwear === "cravat" ? "silk" : "satin", s.neckColor);
  const knotY = b.neckBaseY + 0.008;
  const neckZ = (y: number) => b.torso(y, 0, 0.012).z;
  if (s.neckwear === "bow") {
    for (const sd of [-1, 1]) {
      const wing = new THREE.SphereGeometry(1, 18, 12);
      const p = wing.getAttribute("position") as THREE.BufferAttribute;
      for (let q = 0; q < p.count; q++) {
        const x = p.getX(q);
        const pinch = 0.35 + 0.65 * Math.abs(x); // narrow at the knot, flared at the tips
        p.setY(q, p.getY(q) * pinch);
      }
      wing.computeVertexNormals();
      wing.scale(0.03, 0.022, 0.009);
      wing.translate(sd * 0.032, knotY, neckZ(knotY) + 0.016);
      group.add(new THREE.Mesh(wing, neckMat));
    }
    const knot = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 10), neckMat);
    knot.scale.set(0.011, 0.012, 0.01);
    knot.position.set(0, knotY, neckZ(knotY) + 0.022);
    group.add(knot);
  } else if (s.neckwear === "tie" || s.neckwear === "skinny") {
    const w = s.neckwear === "skinny" ? 0.026 : 0.04;
    const tipY = b.waistY - 0.035;
    const pts: [number, number][] = [[-0.012, knotY - 0.022], [0.012, knotY - 0.022], [w, tipY + 0.03], [0, tipY], [-w, tipY + 0.03]];
    group.add(flatPiece(b, pts, 0.011, neckMat, 0.002));
    const knot = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.011, 0.03, 12), neckMat);
    knot.position.set(0, knotY - 0.006, neckZ(knotY) + 0.015);
    knot.rotation.x = 0.25;
    group.add(knot);
  } else if (s.neckwear === "cravat") {
    const blob = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), neckMat);
    blob.scale.set(0.035, 0.045, 0.02);
    blob.position.set(0, knotY - 0.025, neckZ(knotY - 0.02) + 0.012);
    group.add(blob);
    group.add(flatPiece(b, [[-0.02, knotY - 0.05], [0.02, knotY - 0.05], [0.05, b.bustY - 0.02], [-0.045, b.bustY - 0.01]], 0.014, neckMat, 0.002));
    const pin = new THREE.Mesh(new THREE.SphereGeometry(0.004, 10, 8), metalMaterial("#D8B66A"));
    pin.position.set(0, knotY - 0.03, neckZ(knotY - 0.03) + 0.033);
    group.add(pin);
  }
  anchors.neck = v3(0, knotY - 0.01, neckZ(knotY) + 0.05);

  // ----- Jacket -----
  const jacketHem = b.crotchY - 0.04 * b.s;
  const openTop = (phi: number) => {
    // Front opening: closed below the button point, a V up to the collar.
    const vHalf = s.lapel === "shawl" ? 0.4 : 0.36;
    if (phi >= vHalf) return b.neckBaseY + 0.006;
    return lerp(vY, b.neckBaseY + 0.006, (phi / vHalf) ** 1.15);
  };
  const bottom = (phi: number) => (s.buttons === "double" ? jacketHem : jacketHem + 0.065 * Math.max(0, 1 - phi / 0.45) ** 1.8);
  const shoulderPad = (y: number) => 0.012 * smooth(b.underarmY, b.shoulderY, y) * (1 - smooth(b.shoulderY + 0.01, b.neckBaseY, y));
  const jacket = grid(56, COLS, (i, j) => {
    const th = -Math.PI + (j / COLS) * TAU;
    const phi = Math.abs(th);
    const y = lerp(openTop(phi), bottom(phi), i / 56);
    const flareHip = y < b.waistY ? 0.012 * smooth(b.waistY, b.crotchY, y) : 0;
    const side = Math.abs(Math.sin(th));
    return b.torso(Math.max(y, b.crotchY), th, ease + flareHip + shoulderPad(y) * side).setY(y);
  }, true);
  const jm = new THREE.Mesh(jacket, jacketMat);
  jm.castShadow = true;
  jm.name = "jacket";
  group.add(jm);
  // Collar at the back of the neck.
  const coll = grid(4, 48, (i, j) => {
    const th = Math.PI * 0.42 + (j / 48) * Math.PI * 1.16; // around the back
    const y = b.neckBaseY + 0.006 + (0.035 * (1 - i / 4));
    const r = 0.06 - 0.008 * (1 - i / 4);
    return v3(Math.sin(th) * r * 1.05, y, Math.cos(th) * r + 0.002);
  });
  group.add(new THREE.Mesh(coll, s.lapel === "shawl" ? facingMat : jacketMat));

  // Lapels.
  for (const sd of [-1, 1]) group.add(lapel(b, s, sd, vY, ease, facingMat));
  anchors.lapel = b.wrap(0.09, lerp(vY, b.neckBaseY, 0.6), ease + 0.03);

  // Buttons.
  const btnColor = s.style === "tux" || s.facing ? "#121214" : lum(s.color) > 0.5 ? "#6B5640" : "#1E1A18";
  if (s.buttons === "double") {
    for (const r of [0, 1, 2]) for (const sd of [-1, 1]) group.add(button(b, sd * 0.055, b.waistY + 0.04 - r * 0.07, ease, btnColor, 0.009));
  } else {
    group.add(button(b, 0.004, buttonY, ease, btnColor, 0.0095));
    if (s.buttons === "two") group.add(button(b, 0.004, buttonY - 0.1, ease, btnColor, 0.0095));
  }
  anchors.buttons = b.wrap(0.0, buttonY, ease + 0.04);
  // Pockets: hip flaps and a breast welt on the figure's left (+x).
  const flapMat = s.facing && s.style === "tux" ? facingMat : jacketMat;
  for (const sd of [-1, 1]) {
    const py = b.hipY + 0.015;
    if (s.style !== "tux") group.add(flatPiece(b, [[sd * 0.07, py], [sd * 0.17, py], [sd * 0.17, py - 0.045], [sd * 0.07, py - 0.045]], ease + 0.003, jacketMat));
    else group.add(flatPiece(b, [[sd * 0.075, py], [sd * 0.165, py], [sd * 0.165, py - 0.01], [sd * 0.075, py - 0.01]], ease + 0.003, flapMat));
  }
  const welt = { x0: 0.085, x1: 0.15, y: b.bustY + 0.025 };
  group.add(flatPiece(b, [[welt.x0, welt.y], [welt.x1, welt.y + 0.006], [welt.x1, welt.y - 0.006], [welt.x0, welt.y - 0.012]], ease + 0.003, jacketMat));

  // ----- Pocket square -----
  if (s.square !== "none") {
    const sqMat = fabric("silk", s.squareColor);
    const cx = (welt.x0 + welt.x1) / 2;
    if (s.square === "flat") {
      group.add(flatPiece(b, [[welt.x0 + 0.004, welt.y + 0.004], [welt.x1 - 0.004, welt.y + 0.01], [welt.x1 - 0.004, welt.y + 0.022], [welt.x0 + 0.004, welt.y + 0.016]], ease + 0.005, sqMat));
    } else if (s.square === "points") {
      for (let k = 0; k < 3; k++) {
        const x = welt.x0 + 0.012 + k * 0.019;
        group.add(flatPiece(b, [[x - 0.012, welt.y + 0.003], [x, welt.y + 0.03 + (k === 1 ? 0.008 : 0)], [x + 0.012, welt.y + 0.004]], ease + 0.005 + k * 0.001, sqMat));
      }
    } else {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), sqMat);
      puff.scale.set(0.03, 0.02, 0.014);
      puff.position.copy(b.wrap(cx, welt.y + 0.014, ease + 0.008));
      group.add(puff);
    }
  }
  anchors.square = b.wrap((welt.x0 + welt.x1) / 2, welt.y + 0.02, ease + 0.04);

  // ----- Sleeves and cuffs -----
  for (const arm of b.arms) {
    const curve = new THREE.CatmullRomCurve3(arm.pts, false, "centripetal");
    const pts: V3[] = [];
    for (let k = 0; k <= 14; k++) pts.push(curve.getPointAt(Math.min(0.97, k / 14)));
    const sl = new THREE.Mesh(sweep(pts, (t) => arm.r(t * 0.97) + (s.fit === "slim" ? 0.012 : 0.018) + 0.012 * (1 - smooth(0, 0.2, t)), { segs: 30, radial: 20 }), jacketMat);
    sl.castShadow = true;
    group.add(sl);
    const end = curve.getPointAt(0.985);
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(arm.r(1) + 0.008, arm.r(1) + 0.009, 0.022, 18, 1, true), shirtMat);
    cuff.position.copy(end);
    cuff.quaternion.setFromUnitVectors(v3(0, 1, 0), curve.getTangentAt(0.985));
    group.add(cuff);
    // Sleeve buttons.
    for (let k = 0; k < 3; k++) {
      const p = curve.getPointAt(0.9 - k * 0.025);
      const outward = v3(Math.sign(p.x), 0, -0.3).normalize();
      const bt = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.002, 10), new THREE.MeshStandardMaterial({ color: btnColor, roughness: 0.4 }));
      bt.position.copy(p).addScaledVector(outward, arm.r(0.9) + 0.02);
      bt.quaternion.setFromUnitVectors(v3(0, 1, 0), outward);
      group.add(bt);
    }
  }
  anchors.sleeve = new THREE.CatmullRomCurve3(b.arms[1].pts).getPointAt(0.4).add(v3(0.05, 0, 0.02));

  // ----- Boutonniere on the figure's left lapel -----
  if (s.bout !== "none") {
    const p = b.wrap(0.1, lerp(vY, b.neckBaseY, 0.62), ease + 0.02);
    if (s.bout === "billy") {
      const ballMat = new THREE.MeshStandardMaterial({ color: "#E4B83A", roughness: 0.8 });
      for (let k = 0; k < 3; k++) {
        const ball = new THREE.Mesh(new THREE.SphereGeometry(0.009, 14, 10), ballMat);
        ball.position.copy(p).add(v3(k * 0.008 - 0.008, 0.012 + (k % 2) * 0.01, 0.006));
        group.add(ball);
      }
    } else if (s.bout === "sprig") {
      const leafMat = new THREE.MeshPhysicalMaterial({ color: "#7E9470", roughness: 0.6, side: THREE.DoubleSide });
      for (let k = 0; k < 5; k++) {
        const l = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 6), leafMat);
        l.scale.set(0.006, 0.016, 0.002);
        l.position.copy(p).add(v3((k % 2 ? 1 : -1) * 0.006, k * 0.008, 0.004));
        l.rotation.z = (k % 2 ? -1 : 1) * 0.6;
        group.add(l);
      }
    } else {
      const fl = flowerCluster([s.boutColor], 1, 0.014, 4);
      fl.position.copy(p).add(v3(0, 0.005, 0.008));
      group.add(fl);
      const leaf = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 6), new THREE.MeshPhysicalMaterial({ color: "#6E8456", map: petals(), side: THREE.DoubleSide }));
      leaf.scale.set(0.007, 0.018, 0.002);
      leaf.position.copy(p).add(v3(0.012, -0.008, 0.004));
      leaf.rotation.z = -0.8;
      group.add(leaf);
    }
  }
  anchors.bout = b.wrap(0.1, lerp(vY, b.neckBaseY, 0.62), ease + 0.05);
  anchors.trousers = v3(b.legs[0].pts[1].x - 0.05, b.kneeY, 0.06);
  anchors.fabric = b.wrap(-0.11, b.waistY + 0.04, ease + 0.04);
  return { group, anchors };
}

/** A flat polygon in the front plane, finely subdivided and laid onto the body at offset `off`. */
function flatPiece(b: Body, pts: [number, number][], off: number, mat: THREE.Material, lift = 0): THREE.Mesh {
  const shape = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
  const geo = subdivide(new THREE.ShapeGeometry(shape), 0.008);
  const pos = geo.getAttribute("position") as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const p = b.wrap(pos.getX(i), pos.getY(i), off + lift);
    pos.setXYZ(i, p.x, p.y, p.z);
  }
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = true;
  return m;
}

/** Splits triangles until no edge is longer than maxEdge, so wrapped pieces follow curves. */
function subdivide(g: THREE.BufferGeometry, maxEdge: number): THREE.BufferGeometry {
  const src = g.index ? g.toNonIndexed() : g;
  let tris: number[][] = [];
  const p = src.getAttribute("position");
  for (let i = 0; i < p.count; i += 3) tris.push([p.getX(i), p.getY(i), p.getX(i + 1), p.getY(i + 1), p.getX(i + 2), p.getY(i + 2)]);
  for (let pass = 0; pass < 8; pass++) {
    const next: number[][] = [];
    let split = false;
    for (const [ax, ay, bx, by, cx, cy] of tris) {
      const ab = Math.hypot(bx - ax, by - ay), bc = Math.hypot(cx - bx, cy - by), ca = Math.hypot(ax - cx, ay - cy);
      const m = Math.max(ab, bc, ca);
      if (m <= maxEdge) { next.push([ax, ay, bx, by, cx, cy]); continue; }
      split = true;
      if (m === ab) { const mx = (ax + bx) / 2, my = (ay + by) / 2; next.push([ax, ay, mx, my, cx, cy], [mx, my, bx, by, cx, cy]); }
      else if (m === bc) { const mx = (bx + cx) / 2, my = (by + cy) / 2; next.push([ax, ay, bx, by, mx, my], [ax, ay, mx, my, cx, cy]); }
      else { const mx = (cx + ax) / 2, my = (cy + ay) / 2; next.push([ax, ay, bx, by, mx, my], [mx, my, bx, by, cx, cy]); }
    }
    tris = next;
    if (!split) break;
  }
  const pos = new Float32Array(tris.length * 9);
  tris.forEach((t, i) => {
    pos.set([t[0], t[1], 0, t[2], t[3], 0, t[4], t[5], 0], i * 9);
  });
  const out = new THREE.BufferGeometry();
  out.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  out.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(tris.length * 6).map((_, i) => pos[Math.floor(i / 2) * 3 + (i % 2)] * 8), 2));
  return out;
}

/** A lapel as a strip along the jacket's V edge. Notch, peak and shawl differ in the outer edge. */
function lapel(b: Body, s: Suit, sd: number, vY: number, ease: number, mat: THREE.Material): THREE.Mesh {
  const vHalf = s.lapel === "shawl" ? 0.4 : 0.36;
  // The V edge in front-plane coordinates, from the button point up to the gorge near the collar.
  const edgeAt = (u: number): [number, number] => {
    const phi = u * vHalf * 0.93;
    const y = lerp(vY, b.neckBaseY + 0.006, (phi / vHalf) ** 1.15);
    const p = b.torso(y, sd * phi, ease);
    return [p.x, y];
  };
  const w = 0.045 + 0.04 * s.lapelWidth;
  const rows = 70, cols = 6;
  const geo = grid(rows, cols, (i, j) => {
    const u = i / rows, v = j / cols;
    const [ex, ey] = edgeAt(u);
    const [nx, ny] = edgeAt(Math.min(1, u + 0.01));
    // Outward perpendicular (away from the center line).
    let px = ny - ey, py = -(nx - ex);
    const l = Math.hypot(px, py) || 1;
    px /= l; py /= l;
    if (px * sd < 0) { px = -px; py = -py; }
    let width: number, upLift = 0;
    if (s.lapel === "shawl") {
      width = w * Math.sin(Math.PI * clamp(u * 0.92 + 0.04)) ** 0.7 * (u > 0.9 ? 1 - (u - 0.9) * 3 : 1);
    } else {
      const grow = smooth(0, 0.3, u);
      const notchStart = 0.8, notchEnd = 0.88;
      if (u < notchStart) width = w * grow * (1 + 0.15 * u);
      else if (s.lapel === "peak") {
        const k = (u - notchStart) / (1 - notchStart);
        width = k < 0.35 ? w * (1.12 + 0.35 * k / 0.35) : k < 0.5 ? w * lerp(1.47, 0.32, (k - 0.35) / 0.15) : w * lerp(0.32, 0.45, (k - 0.5) / 0.5);
        upLift = k < 0.5 ? 0.028 * smooth(0, 0.35, k) * (1 - smooth(0.35, 0.5, k)) + 0.01 * smooth(0, 0.35, k) : 0;
      } else {
        const k = (u - notchStart) / (1 - notchStart);
        width = k < 0.33 ? w * 1.12 : k < 0.45 ? w * lerp(1.12, 0.4, (k - 0.33) / 0.12) : u < notchEnd + 0.3 ? w * lerp(0.4, 0.55, (k - 0.45) / 0.55) : w * 0.55;
      }
    }
    const x = ex + px * width * v, y = ey + py * width * v + upLift * v;
    // Lapels roll: lift off the chest more at the outer edge and near the roll line.
    return b.wrap(x, y, ease + 0.003 + 0.004 * v + 0.006 * (1 - u) * (1 - v));
  });
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = true;
  return m;
}

function button(b: Body, x: number, y: number, off: number, color: string, r: number) {
  const p = b.wrap(x, y, off + 0.003);
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.004, 16), new THREE.MeshPhysicalMaterial({ color, roughness: 0.35, clearcoat: 0.8 }));
  m.position.copy(p);
  const n = v3(p.x, 0, p.z).normalize();
  n.z = Math.max(n.z, 0.6);
  m.quaternion.setFromUnitVectors(v3(0, 1, 0), n.normalize());
  return m;
}

function shoes(b: Body, s: Suit) {
  const grp = new THREE.Group();
  const patent = s.shoes === "patent";
  const mat = new THREE.MeshPhysicalMaterial({ color: s.shoeColor, roughness: patent ? 0.12 : s.shoes === "sneaker" ? 0.7 : 0.42, clearcoat: patent ? 1 : 0.4, clearcoatRoughness: 0.15 });
  const sole = new THREE.MeshStandardMaterial({ color: s.shoes === "sneaker" ? "#FFFFFF" : "#1a1310", roughness: 0.8 });
  for (const leg of b.legs) {
    const a = leg.pts[leg.pts.length - 1];
    const upper = new THREE.SphereGeometry(1, 28, 16);
    const p = upper.getAttribute("position") as THREE.BufferAttribute;
    for (let q = 0; q < p.count; q++) {
      const y = p.getY(q);
      if (y < -0.2) p.setY(q, -0.2 - (y + 0.2) * 0.2); // flat sole
      const z = p.getZ(q);
      if (z > 0) p.setY(q, p.getY(q) * (1 - 0.35 * z)); // lower toe
    }
    upper.computeVertexNormals();
    upper.scale(0.042, 0.042, 0.135);
    const m = new THREE.Mesh(upper, mat);
    m.position.set(a.x * 1.05, 0.034, a.z + 0.05);
    m.castShadow = true;
    grp.add(m);
    const so = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 24), sole);
    so.scale.set(0.044, 0.012, 0.136);
    so.position.set(a.x * 1.05, 0.006, a.z + 0.05);
    grp.add(so);
    if (s.shoes === "boot") {
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.048, 0.1, 20), mat);
      shaft.position.set(a.x * 1.05, 0.07, a.z - 0.01);
      grp.add(shaft);
    }
    if (s.shoes === "loafer") {
      const strap = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.006, 0.02), new THREE.MeshStandardMaterial({ color: new THREE.Color(s.shoeColor).multiplyScalar(0.7) }));
      strap.position.set(a.x * 1.05, 0.06, a.z + 0.075);
      strap.rotation.x = 0.4;
      grp.add(strap);
    }
  }
  return grp;
}

export const _test = { mergeAll };
