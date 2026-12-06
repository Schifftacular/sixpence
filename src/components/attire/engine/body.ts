// The figure: a stylized, doll-like body generated from a few measurements, with a painted face and
// sculpted hair. Garments wrap the same body functions, so a change of build refits every piece.
import * as THREE from "three";
import type { Glasses, HairStyle, Person } from "@/lib/attire/model";
import { clamp, grid, lerp, mergeAll, monotone, rng, smooth, sweep, v3, type V3 } from "./geo";
import { faceTexture, hairMaterial, metalMaterial, skinMaterial } from "./materials";

export type Pose = "bouquet" | "relaxed" | "pocket";

type Ring = { y: number; a: number; b: number; fz: number };

/** Base keys for a 1.68 m figure. a = half width (x), b = half depth (z), fz = forward shift. Curvy and straight frames. */
const KEYS_CURVY: Ring[] = [
  { y: 0.76, a: 0.150, b: 0.105, fz: 0 },
  { y: 0.86, a: 0.178, b: 0.112, fz: -0.004 },
  { y: 0.94, a: 0.158, b: 0.100, fz: 0 },
  { y: 1.03, a: 0.122, b: 0.088, fz: 0.004 },
  { y: 1.15, a: 0.132, b: 0.094, fz: 0.008 },
  { y: 1.215, a: 0.148, b: 0.118, fz: 0.022 },
  { y: 1.29, a: 0.158, b: 0.100, fz: 0.012 },
  { y: 1.365, a: 0.172, b: 0.084, fz: 0.004 },
  { y: 1.40, a: 0.128, b: 0.070, fz: 0 },
  { y: 1.425, a: 0.052, b: 0.050, fz: 0.002 },
];
const KEYS_STRAIGHT: Ring[] = [
  { y: 0.76, a: 0.150, b: 0.105, fz: 0 },
  { y: 0.86, a: 0.165, b: 0.106, fz: -0.004 },
  { y: 0.94, a: 0.158, b: 0.100, fz: 0 },
  { y: 1.03, a: 0.146, b: 0.098, fz: 0.004 },
  { y: 1.15, a: 0.156, b: 0.104, fz: 0.006 },
  { y: 1.215, a: 0.168, b: 0.112, fz: 0.010 },
  { y: 1.29, a: 0.180, b: 0.106, fz: 0.006 },
  { y: 1.365, a: 0.205, b: 0.090, fz: 0.002 },
  { y: 1.40, a: 0.150, b: 0.074, fz: 0 },
  { y: 1.425, a: 0.058, b: 0.054, fz: 0.002 },
];

export type Joint = { pts: V3[]; r: (t: number) => number };

/** Measurements and surface functions for one person. All lengths are in meters. */
export class Body {
  readonly s: number; // overall scale from height
  readonly w: number; // width multiplier from build
  readonly floor = 0;
  readonly hipY: number; readonly waistY: number; readonly underbustY: number; readonly bustY: number;
  readonly underarmY: number; readonly shoulderY: number; readonly neckBaseY: number; readonly crotchY: number;
  readonly kneeY: number; readonly ankleY: number; readonly headY: number; readonly headR: V3;
  private fa: (y: number) => number;
  private fb: (y: number) => number;
  private fz: (y: number) => number;
  readonly arms: [Joint, Joint];
  readonly legs: [Joint, Joint];
  readonly hands: { pos: V3; dir: V3; side: number }[];

  constructor(readonly p: Person, readonly pose: Pose) {
    this.s = 1 + p.height * 0.065;
    this.w = 1 + p.build * 0.16;
    const s = this.s, c = clamp(p.curve);
    const keys = KEYS_CURVY.map((k, i) => {
      const q = KEYS_STRAIGHT[i];
      const lowerFull = k.y < 1.0 ? 1 + p.build * 0.05 : 1;
      return { y: k.y * s, a: lerp(q.a, k.a, c) * this.w * lowerFull * (k.y > 1.41 ? 1 / this.w : 1), b: lerp(q.b, k.b, c) * this.w * (k.y > 1.41 ? 1 / this.w : 1), fz: lerp(q.fz, k.fz, c) * this.w };
    });
    const ys = keys.map((k) => k.y);
    this.fa = monotone(ys, keys.map((k) => k.a));
    this.fb = monotone(ys, keys.map((k) => k.b));
    this.fz = monotone(ys, keys.map((k) => k.fz));
    this.crotchY = 0.78 * s;
    this.hipY = 0.86 * s;
    this.waistY = 1.03 * s;
    this.underbustY = 1.15 * s;
    this.bustY = 1.215 * s;
    this.underarmY = 1.29 * s;
    this.shoulderY = 1.365 * s;
    this.neckBaseY = 1.425 * s;
    this.kneeY = 0.47 * s;
    this.ankleY = 0.075 * s;
    this.headY = 1.56 * s;
    this.headR = v3(0.086, 0.11, 0.097);

    // Legs: hip joint to ankle, slightly apart.
    const legR = (t: number) => {
      const thigh = 0.084 * this.w, knee = 0.048 * Math.sqrt(this.w), calf = 0.054 * Math.sqrt(this.w), ankle = 0.031;
      return t < 0.5 ? lerp(thigh, knee, smooth(0, 0.5, t)) : t < 0.7 ? lerp(knee, calf, smooth(0.5, 0.7, t)) : lerp(calf, ankle, smooth(0.7, 1, t));
    };
    this.legs = [-1, 1].map((sd) => ({
      pts: [v3(sd * 0.085 * this.w, 0.86 * s, -0.005), v3(sd * 0.078 * this.w, this.kneeY, 0.01), v3(sd * 0.072 * this.w, this.ankleY, -0.01)],
      r: legR,
    })) as [Joint, Joint];

    // Arms: shoulder, elbow, wrist, by pose.
    const shX = this.fa(this.shoulderY) - 0.035;
    const armR = (t: number) => {
      const top = 0.046 * this.w, elbow = 0.033 * Math.sqrt(this.w), wrist = 0.024;
      return t < 0.5 ? lerp(top, elbow, smooth(0, 0.5, t)) : lerp(elbow, wrist, smooth(0.5, 1, t));
    };
    const sh = (sd: number) => v3(sd * shX, this.shoulderY - 0.02 * s, -0.005);
    const upper = 0.29 * s, fore = 0.25 * s;
    this.hands = [];
    this.arms = [-1, 1].map((sd) => {
      const a = sh(sd);
      let elbow: V3, wrist: V3;
      if (pose === "bouquet") {
        elbow = a.clone().add(v3(sd * 0.05, -upper * 0.96, 0.05));
        wrist = v3(sd * 0.06, this.waistY - 0.02 * s, this.fb(this.waistY) + 0.12);
        // Keep the forearm its own length.
        const d = wrist.clone().sub(elbow).setLength(fore);
        wrist = elbow.clone().add(d);
      } else if (pose === "pocket" && sd > 0) {
        elbow = a.clone().add(v3(sd * 0.075, -upper * 0.94, -0.06));
        wrist = v3(sd * (this.fa(this.hipY) + 0.0), this.hipY + 0.03, 0.02);
        const d = wrist.clone().sub(elbow).setLength(fore * 0.92);
        wrist = elbow.clone().add(d);
      } else {
        elbow = a.clone().add(v3(sd * 0.045, -upper, -0.02));
        wrist = elbow.clone().add(v3(sd * 0.03, -fore * 0.98, 0.04));
      }
      const mid1 = a.clone().lerp(elbow, 0.5).add(v3(sd * 0.008, 0, 0));
      const mid2 = elbow.clone().lerp(wrist, 0.5);
      const dir = wrist.clone().sub(elbow).normalize();
      this.hands.push({ pos: wrist.clone().addScaledVector(dir, 0.045), dir, side: sd });
      return { pts: [a, mid1, elbow, mid2, wrist], r: armR };
    }) as [Joint, Joint];
  }

  /** Half width and depth of the torso at height y, plus forward shift. */
  ring(y: number) {
    return { a: this.fa(y), b: this.fb(y), fz: this.fz(y) };
  }

  /** A point on (or, with off, outside) the torso. theta 0 is the front, positive to the figure's left (+x). */
  torso(y: number, theta: number, off = 0): V3 {
    const { a, b, fz } = this.ring(y);
    // A gentle squareness on the back and chest reads more like a real torso than a pure ellipse.
    const sx = Math.sin(theta), cz = Math.cos(theta);
    const k = 1 + 0.04 * Math.cos(2 * theta) ** 2;
    return v3(sx * (a * k + off), y, cz * (b + off) + fz * (cz > 0 ? cz : 0.3 * cz));
  }

  /** The widest the lower body gets at height y (hips, or both legs together below the crotch). */
  hull(y: number) {
    if (y >= this.crotchY) { const r = this.ring(y); return { a: r.a, b: r.b }; }
    // Both legs together: the outer edge of each leg, plus a little room.
    const r0 = this.ring(this.crotchY);
    const leg = this.legs[1];
    const top = leg.pts[0].y, bot = leg.pts[2].y;
    const t = Math.min(1, Math.max(0, (top - y) / (top - bot)));
    const x = lerp(leg.pts[0].x, leg.pts[2].x, t);
    const outer = Math.abs(x) + leg.r(t) + 0.012;
    const k = smooth(this.crotchY, this.crotchY - 0.12, y);
    return { a: lerp(r0.a, outer, k), b: lerp(r0.b, leg.r(t) + 0.03, k) };
  }

  /** Front-plane point (x across the chest, y up) laid onto the torso surface: for lapels, ties, pockets. */
  wrap(x: number, y: number, off: number): V3 {
    const { a } = this.ring(y);
    const th = Math.asin(clamp(x / (a + off), -0.999, 0.999));
    return this.torso(y, th, off);
  }

  head() {
    return { c: v3(0, this.headY, 0.008), r: this.headR };
  }
}

// ---------- The figure ----------

export type Figure = { group: THREE.Group; body: Body; parts: Record<string, THREE.Object3D> };

/** Builds the body (skin), head, face and hair. Garments are added by the gown and suit builders. */
export function buildFigure(p: Person, pose: Pose, opts: { legs?: boolean; torso?: boolean } = {}): Figure {
  const body = new Body(p, pose);
  const group = new THREE.Group();
  const skin = skinMaterial(p.skin);
  const parts: Record<string, THREE.Object3D> = {};

  // Torso, from below the hips to the neck.
  if (opts.torso !== false) {
    const y0 = body.crotchY - 0.02, y1 = body.neckBaseY + 0.01;
    const rows = 40, cols = 48;
    const tg = grid(rows, cols, (i, j) => body.torso(lerp(y1, y0, i / rows), -Math.PI + (j / cols) * Math.PI * 2), true);
    const torso = new THREE.Mesh(tg, skin);
    torso.castShadow = true;
    group.add(torso);
  }

  // Neck.
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.047, 0.056, 0.14 * body.s, 24, 1, true), skin);
  neck.position.set(0, body.neckBaseY + 0.05 * body.s, 0.002);
  group.add(neck);

  // Arms and hands.
  for (const [k, arm] of body.arms.entries()) {
    const m = new THREE.Mesh(sweep(arm.pts, arm.r, { segs: 36, radial: 18 }), skin);
    m.castShadow = true;
    group.add(m);
    // Shoulder ball blends the arm into the torso.
    const ball = new THREE.Mesh(new THREE.SphereGeometry(arm.r(0) * 0.96, 20, 14), skin);
    ball.position.copy(arm.pts[0]).add(v3(-Math.sign(arm.pts[0].x) * 0.006, -0.006, 0));
    group.add(ball);
    group.add(handMesh(body.hands[k], skin, pose));
  }

  // Legs and feet (hidden under long gowns and trousers, but there for midi dresses and cropped trousers).
  if (opts.legs !== false) {
    for (const leg of body.legs) {
      const m = new THREE.Mesh(sweep(leg.pts, leg.r, { segs: 28, radial: 18 }), skin);
      m.castShadow = true;
      group.add(m);
    }
  }

  // Head and face.
  const h = body.head();
  const hg = new THREE.SphereGeometry(1, 64, 40);
  const pos = hg.getAttribute("position") as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    // Taper the jaw and soften the back of the skull.
    const jaw = y < 0 ? 1 - 0.22 * (-y) ** 1.4 : 1;
    pos.setX(i, pos.getX(i) * jaw);
    pos.setZ(i, pos.getZ(i) * (y < 0 ? 1 - 0.1 * (-y) : 1) * (pos.getZ(i) < 0 ? 0.96 : 1));
  }
  hg.computeVertexNormals();
  const faceMat = skinMaterial("#ffffff");
  faceMat.map = faceTexture(p);
  const head = new THREE.Mesh(hg, faceMat);
  head.scale.copy(h.r);
  head.position.copy(h.c);
  head.castShadow = true;
  group.add(head);
  parts.head = head;
  // Nose and ears.
  const nose = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), skin);
  nose.scale.set(0.0085, 0.016, 0.011);
  nose.position.set(0, h.c.y - 0.02, h.c.z + h.r.z * 0.955);
  group.add(nose);
  for (const sd of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 10), skin);
    ear.scale.set(0.008, 0.026, 0.017);
    ear.position.set(sd * h.r.x * 0.98, h.c.y - 0.005, h.c.z - 0.01);
    group.add(ear);
  }

  const hair = buildHair(p.hair, p.hairColor, body);
  group.add(hair);
  parts.hair = hair;
  if (p.facial === "beard") group.add(beard(body, p.hairColor));
  if (p.glasses !== "none") group.add(glasses(body, p.glasses));

  return { group, body, parts };
}

function handMesh(hand: { pos: V3; dir: V3; side: number }, skin: THREE.Material, pose: Pose) {
  const g = new THREE.Group();
  const palm = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), skin);
  palm.scale.set(0.019, 0.04, 0.033);
  g.add(palm);
  // Fingers: one tapered, slightly curled shape.
  const fg = new THREE.SphereGeometry(1, 16, 12);
  const fp = fg.getAttribute("position") as THREE.BufferAttribute;
  for (let q = 0; q < fp.count; q++) { const y = fp.getY(q); fp.setZ(q, fp.getZ(q) * (1 - 0.35 * Math.max(0, -y)) + 0.25 * Math.max(0, -y) ** 2); }
  fg.computeVertexNormals();
  const fingers = new THREE.Mesh(fg, skin);
  fingers.scale.set(0.0165, 0.034, 0.03);
  fingers.position.set(0, -0.036, 0.0);
  g.add(fingers);
  const thumb = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 10), skin);
  thumb.scale.set(0.009, 0.024, 0.01);
  thumb.position.set(0, -0.01, 0.025);
  thumb.rotation.x = 0.5;
  g.add(thumb);
  g.position.copy(hand.pos);
  // Point the hand along the forearm, palm facing in.
  const q = new THREE.Quaternion().setFromUnitVectors(v3(0, -1, 0), hand.dir);
  g.quaternion.copy(q);
  if (pose === "bouquet") g.rotateY(hand.side * 1.2);
  else g.rotateY(hand.side > 0 ? -Math.PI / 2 : Math.PI / 2);
  g.castShadow = true;
  return g;
}

// ---------- Hair ----------

/** Hairline height (−1..1 in head units) by angle from the front: high at the forehead, low at the nape. */
function hairline(az: number, style: HairStyle) {
  const back = (1 - Math.cos(az)) / 2; // 0 front … 1 back
  // A soft widow's curve: highest at the center of the forehead, dipping at the temples.
  const front = (style === "buzz" ? 0.55 : style === "quiff" || style === "crop" ? 0.54 : 0.5) + 0.06 * Math.cos(az * 3) * (back < 0.2 ? 1 : 0);
  const side = style === "buzz" || style === "crop" || style === "quiff" ? 0.05 : -0.08;
  const nape = style === "buzz" ? -0.42 : -0.62;
  return back < 0.5 ? lerp(front, side, smooth(0, 0.5, back)) : lerp(side, nape, smooth(0.5, 1, back));
}

/** A cap of hair over the skull. Vertices below the hairline tuck inside the head. */
function hairCap(body: Body, style: HairStyle, puff: number, bumps = 0): THREE.BufferGeometry {
  const h = body.head();
  const g = new THREE.SphereGeometry(1, 64, 40);
  const pos = g.getAttribute("position") as THREE.BufferAttribute;
  const r = rng(13);
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    const y = pos.getY(i), z = pos.getZ(i);
    const az = Math.atan2(x, z);
    const line = hairline(az, style);
    const inside = y < line - 0.03;
    const edge = smooth(line - 0.07, line + 0.03, y);
    let k = lerp(0.95, 1 + puff * (0.6 + 0.4 * smooth(line, 1, y)), edge);
    if (bumps && !inside) k += bumps * (Math.sin(x * 37 + r() * 0.3) * Math.sin(y * 41) * Math.sin(z * 39)) ;
    // A soft side part, swept across.
    if (!inside && style !== "buzz" && style !== "curls") k -= 0.025 * Math.exp(-(((az - 0.32) / 0.05) ** 2)) * smooth(0.3, 0.9, y);
    if (style === "quiff" && z > 0.2 && y > 0.4) k += 0.12 * smooth(0.4, 0.9, y) * smooth(0.2, 0.9, z);
    if (style === "quiff" || style === "crop") { if (y > 0.5) k += 0.04; }
    const jaw = y < 0 ? 1 - 0.22 * (-y) ** 1.4 : 1;
    x *= jaw;
    pos.setXYZ(i, x * k, y * k, z * k * (z < 0 ? 0.98 : 1));
  }
  g.computeVertexNormals();
  g.scale(h.r.x, h.r.y, h.r.z);
  g.translate(h.c.x, h.c.y, h.c.z);
  return g;
}

/** Long hair falling behind the shoulders: a curtain from the crown down to `endY`, wrapping `span` radians around the back. */
function curtain(body: Body, endY: number, span: number, wave: number, flare = 1): THREE.BufferGeometry {
  const h = body.head();
  const topY = h.c.y + h.r.y * 0.55;
  const rows = 36, cols = 40;
  return grid(rows, cols, (i, j) => {
    const t = i / rows;
    const y = lerp(topY, endY, t);
    const az = Math.PI + (j / cols - 0.5) * 2 * span; // centered on the back
    // Radius: hug the skull, then fall clear of the shoulders and back.
    const headPart = y > h.c.y - h.r.y * 0.9;
    let ra: number, rb: number;
    if (headPart) {
      const yn = clamp((y - h.c.y) / h.r.y, -1, 1);
      const k = Math.sqrt(Math.max(0.05, 1 - yn * yn * 0.85));
      ra = h.r.x * 1.09 * k + 0.01 * (1 - k);
      rb = h.r.z * 1.09 * k + 0.01 * (1 - k);
      ra = Math.max(ra, h.r.x * 0.9);
      rb = Math.max(rb, h.r.z * 0.85);
    } else {
      const ring = body.ring(Math.max(y, body.waistY));
      const below = smooth(h.c.y - h.r.y * 0.9, body.shoulderY - 0.02, y);
      ra = lerp(h.r.x * 1.0, (ring.a + 0.03) * flare, below);
      rb = lerp(h.r.z * 0.9, ring.b + 0.035, below);
    }
    const wv = wave * Math.sin(y * 48 + az * 3) * smooth(0, 0.3, t);
    const x = Math.sin(az) * (ra + wv);
    const z = Math.cos(az) * (rb + wv) + (headPart ? h.c.z : -0.01);
    // Tips spread a little.
    return v3(x * (1 + 0.08 * t * t), y, z - 0.01 * t);
  });
}

export function buildHair(style: HairStyle, color: string, body: Body): THREE.Group {
  const g = new THREE.Group();
  const mat = hairMaterial(color);
  const h = body.head();
  const geos: THREE.BufferGeometry[] = [];
  const add = (geo: THREE.BufferGeometry) => geos.push(geo);
  const blob = (x: number, y: number, z: number, sx: number, sy: number, sz: number) => {
    const s = new THREE.SphereGeometry(1, 28, 20);
    s.scale(sx, sy, sz);
    s.translate(h.c.x + x, h.c.y + y, h.c.z + z);
    return s;
  };
  switch (style) {
    case "updo":
      add(hairCap(body, style, 0.07));
      add(blob(0, h.r.y * 0.62, -h.r.z * 0.55, 0.06, 0.055, 0.055));
      add(twist(v3(h.c.x, h.c.y + h.r.y * 0.62, h.c.z - h.r.z * 0.55), 0.058));
      break;
    case "chignon":
      add(hairCap(body, style, 0.06));
      add(blob(0, -h.r.y * 0.45, -h.r.z * 0.98, 0.07, 0.045, 0.045));
      add(twist(v3(h.c.x, h.c.y - h.r.y * 0.45, h.c.z - h.r.z * 0.98), 0.065, true));
      break;
    case "waves":
      add(hairCap(body, style, 0.09));
      add(curtain(body, body.bustY - 0.02, 1.95, 0.012, 1.05));
      break;
    case "long":
      add(hairCap(body, style, 0.06));
      add(curtain(body, body.underbustY - 0.04, 1.9, 0.002, 1.0));
      break;
    case "halfup":
      add(hairCap(body, style, 0.08));
      add(curtain(body, body.underarmY - 0.03, 1.85, 0.01));
      add(blob(0, h.r.y * 0.25, -h.r.z * 1.0, 0.04, 0.035, 0.035));
      break;
    case "braid": {
      add(hairCap(body, style, 0.06));
      const crown = new THREE.TorusGeometry(1, 0.17, 12, 72);
      const p = crown.getAttribute("position") as THREE.BufferAttribute;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
        const a = Math.atan2(y, x);
        const bump = 1 + 0.25 * Math.abs(Math.sin(a * 22));
        const cx = Math.cos(a), cy = Math.sin(a);
        p.setXYZ(i, cx + (x - cx) * bump, cy + (y - cy) * bump, z * bump);
      }
      crown.rotateX(Math.PI / 2);
      crown.scale(h.r.x * 1.0, h.r.y * 0.55, h.r.z * 1.0);
      crown.translate(h.c.x, h.c.y + h.r.y * 0.38, h.c.z - 0.008);
      crown.computeVertexNormals();
      add(crown);
      break;
    }
    case "ponytail": {
      add(hairCap(body, style, 0.04));
      const root = v3(0, h.c.y + h.r.y * 0.45, h.c.z - h.r.z * 0.92);
      add(sweep([root, root.clone().add(v3(0, -0.02, -0.06)), root.clone().add(v3(0, -0.14, -0.09)), root.clone().add(v3(0, -0.3, -0.08))], (t) => 0.026 * (1 - 0.6 * t) + 0.008 * Math.sin(t * Math.PI), { segs: 24, radial: 14 }));
      add(blob(0, h.r.y * 0.45, -h.r.z * 0.94, 0.02, 0.02, 0.02));
      break;
    }
    case "bob":
      add(hairCap(body, style, 0.1));
      add(curtain(body, h.c.y - h.r.y * 0.85, 2.35, 0.004, 1));
      break;
    case "crop":
      add(hairCap(body, style, 0.05));
      break;
    case "quiff":
      add(hairCap(body, style, 0.06));
      break;
    case "curls":
      add(hairCap(body, style, 0.14, 0.05));
      break;
    case "buzz":
      add(hairCap(body, style, 0.015));
      break;
  }
  const merged = mergeAll(geos);
  const m = new THREE.Mesh(merged, mat);
  m.castShadow = true;
  g.add(m);
  return g;
}

/** A coiled bun surface: a few wraps of a fat strand. */
function twist(c: V3, r: number, flat = false): THREE.BufferGeometry {
  const pts: V3[] = [];
  for (let i = 0; i <= 40; i++) {
    const t = i / 40, a = t * Math.PI * 4.5, rad = r * (0.95 - 0.55 * t);
    pts.push(v3(c.x + Math.cos(a) * rad * (flat ? 1.25 : 1), c.y + Math.sin(a) * rad * (flat ? 0.65 : 1) , c.z - 0.012 - 0.02 * t));
  }
  return sweep(pts, (t) => r * 0.32 * (1 - 0.4 * t), { segs: 80, radial: 10 });
}

function beard(body: Body, color: string) {
  const h = body.head();
  const g = new THREE.SphereGeometry(1, 40, 24, Math.PI * 0.1, Math.PI * 0.8, Math.PI * 0.71, Math.PI * 0.29);
  const pos = g.getAttribute("position") as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const jaw = y < 0 ? 1 - 0.22 * (-y) ** 1.4 : 1;
    pos.setX(i, pos.getX(i) * jaw * 1.05);
    pos.setZ(i, pos.getZ(i) * 1.06);
    pos.setY(i, y * 1.03 - 0.02);
  }
  g.rotateY(0);
  g.computeVertexNormals();
  g.scale(h.r.x, h.r.y, h.r.z);
  g.translate(h.c.x, h.c.y, h.c.z);
  const m = new THREE.Mesh(g, hairMaterial(color));
  return m;
}

function glasses(body: Body, kind: Glasses) {
  const h = body.head();
  const grp = new THREE.Group();
  const mat = kind === "round" ? metalMaterial("#C8A15A", 0.3) : new THREE.MeshPhysicalMaterial({ color: "#1d1a19", roughness: 0.3, clearcoat: 1 });
  const z = h.c.z + h.r.z * 0.98, y = h.c.y + 0.004;
  for (const sd of [-1, 1]) {
    const x = sd * 0.033;
    const rim = kind === "round"
      ? new THREE.TorusGeometry(0.019, 0.0018, 8, 32)
      : (() => { const s = new THREE.TorusGeometry(0.02, 0.0028, 6, 4); s.rotateZ(Math.PI / 4); s.scale(1.25, 0.8, 1); return s; })();
    const m = new THREE.Mesh(rim, mat);
    m.position.set(x, y, z);
    grp.add(m);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(kind === "round" ? 0.018 : 0.019, 24), new THREE.MeshPhysicalMaterial({ color: "#ffffff", transmission: 1, roughness: 0, transparent: true, opacity: 0.25 }));
    if (kind === "square") lens.scale.set(1.3, 0.85, 1);
    lens.position.set(x, y, z - 0.001);
    grp.add(lens);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.0015, 0.0015, h.r.z * 1.0, 6), mat);
    arm.rotation.x = Math.PI / 2;
    arm.position.set(sd * h.r.x * 0.98, y + 0.004, h.c.z + h.r.z * 0.45);
    grp.add(arm);
  }
  const bridge = new THREE.Mesh(new THREE.CylinderGeometry(0.0016, 0.0016, 0.03, 6), mat);
  bridge.rotation.z = Math.PI / 2;
  bridge.position.set(0, y + 0.008, z + 0.002);
  grp.add(bridge);
  return grp;
}

export { lerp, clamp, smooth };
