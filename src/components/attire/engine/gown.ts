// The gown builder (also bridesmaid dresses): bodice, skirt, train, sleeves, overlays, veil, bouquet.
// Every piece wraps the figure's own body functions, so changing build or height refits the dress.
import * as THREE from "three";
import type { Gown } from "@/lib/attire/model";
import type { Body, Figure } from "./body";
import { clamp, grid, lerp, mergeAll, rng, smooth, sweep, v3, type V3 } from "./geo";
import { fabric, gemMaterial, laceAlpha, metalMaterial, pearlMaterial, sparkle } from "./materials";

const TAU = Math.PI * 2;
const COLS = 120;

export type Anchors = Record<string, V3>;
export type GownOpts = { bridal: boolean; /** 0..1 how far into a twirl the skirt is */ twirl?: number; spin?: number };

/** Where the waist seam sits: empire (under the bust) to dropped (at the hip). */
export function waistSeam(b: Body, w: number) {
  return w < 0.5 ? lerp(b.underbustY - 0.01, b.waistY, w / 0.5) : lerp(b.waistY, b.hipY - 0.02, (w - 0.5) / 0.5);
}

/** The hem height for a dress length. */
export function hemHeight(b: Body, len: Gown["length"]) {
  return len === "floor" ? 0.012 : len === "tea" ? 0.2 * b.s : len === "midi" ? 0.34 * b.s : 0.6 * b.s;
}

/** Top edge of the bodice by angle (phi = |theta|, 0 front … PI back). */
export function necklineTop(g: Gown, b: Body, phi: number): number {
  const bust = b.bustY, top = b.neckBaseY - 0.004, arm = b.underarmY;
  const strapW = 0.22; // half-width of a strap around phi = PI/2, in radians
  const nearStrap = smooth(Math.PI / 2 - strapW - 0.06, Math.PI / 2 - strapW + 0.02, phi) * (1 - smooth(Math.PI / 2 + strapW - 0.02, Math.PI / 2 + strapW + 0.06, phi));
  // Back line, for necklines with straps or sleeves.
  const lowBack = g.back === "open" ? waistSeam(b, g.waist) + 0.07 : g.back === "low" ? bust - 0.04 : top - 0.03;
  const backT = clamp((phi - Math.PI / 2) / (Math.PI / 2));
  const backLine = lerp(top, lowBack, smooth(0, 1, backT) ** (g.back === "closed" || g.back === "keyhole" ? 1 : 0.7));
  const strapless = (front: number) => {
    const sides = arm - 0.012;
    const back = g.back === "open" ? waistSeam(b, g.waist) + 0.1 : g.back === "low" ? Math.min(sides, bust) : sides;
    return phi < Math.PI / 2 ? lerp(front, sides, smooth(0.4, Math.PI / 2, phi)) : lerp(sides, back, smooth(0, 1, backT));
  };
  switch (g.neckline) {
    case "strapless": return strapless(bust + 0.045 - 0.008 * Math.exp(-((phi / 0.1) ** 2)));
    case "sweetheart": {
      const peaks = 0.03 * Math.exp(-(((phi - 0.36) / 0.24) ** 2));
      const dip = 0.026 * Math.exp(-((phi / 0.1) ** 2));
      return strapless(bust + 0.018 + peaks - dip);
    }
    case "offshoulder": {
      const front = bust + 0.065 - 0.01 * Math.exp(-((phi / 0.2) ** 2));
      const band = arm + 0.012;
      return phi < Math.PI / 2 ? lerp(front, band, smooth(0.3, Math.PI / 2, phi)) : lerp(band, g.back === "open" ? waistSeam(b, g.waist) + 0.1 : band - 0.02, smooth(0, 1, backT));
    }
    case "vneck": {
      const v = lerp(bust - 0.025, top, smooth(0, 1, clamp(phi / (Math.PI / 2 - strapW))) ** 0.85);
      return phi < Math.PI / 2 ? Math.max(v, lerp(v, top, nearStrap)) : backLine;
    }
    case "square": {
      const sq = bust + 0.06;
      const front = phi < 0.62 ? sq : lerp(sq, top, smooth(0.62, 0.7, phi));
      return phi < Math.PI / 2 ? front : backLine;
    }
    case "scoop": {
      const front = lerp(bust + 0.05, top, smooth(0, Math.PI / 2 - strapW, phi) ** 1.6);
      return phi < Math.PI / 2 ? front : backLine;
    }
    case "high":
      return phi < Math.PI / 2 ? top : backLine;
    case "halter": {
      // A front panel up to the neck, bare shoulders and back.
      const panel = phi < 0.55 ? top : lerp(top, arm - 0.03, smooth(0.55, 0.95, phi));
      const back = g.back === "closed" || g.back === "keyhole" ? arm - 0.03 : g.back === "low" ? bust - 0.06 : waistSeam(b, g.waist) + 0.08;
      return phi < Math.PI / 2 ? panel : lerp(arm - 0.03, back, smooth(0, 1, backT));
    }
  }
}

/** Skirt flare (meters added to the body hull) at fraction t (0 waist … 1 floor). */
export function flare(g: Gown, t: number, twirl: number) {
  const v = g.volume;
  const tw = 1 + twirl * 0.9;
  switch (g.silhouette) {
    case "ballgown": return (0.32 + 0.36 * v) * (1 - (1 - t) ** 2.4) * (0.9 + 0.1 * tw) + twirl * 0.12 * t;
    case "aline": return (0.07 + 0.34 * v) * t ** 1.05 * tw;
    case "mermaid": return t < 0.58 ? 0.004 + 0.01 * t : 0.004 + (0.12 + 0.3 * v) * ((t - 0.58) / 0.42) ** 1.7 * tw;
    case "fitflare": return t < 0.32 ? 0.006 : (0.08 + 0.3 * v) * ((t - 0.32) / 0.68) ** 1.2 * tw;
    case "sheath": return (0.01 + 0.05 * v) * t * tw + twirl * 0.06 * t;
  }
}

/** Folds by fabric: how deep and how many. */
function folds(g: Gown) {
  switch (g.fabric) {
    case "satin": return { amp: 0.014, n: 16 };
    case "mikado": return { amp: 0.012, n: 12 };
    case "crepe": return { amp: 0.007, n: 14 };
    case "chiffon": return { amp: 0.02, n: 22 };
    case "tulle": return { amp: 0.008, n: 28 };
    case "velvet": return { amp: 0.016, n: 14 };
    case "sequin": return { amp: 0.006, n: 12 };
  }
}

function keyholeMask() {
  const c = document.createElement("canvas");
  c.width = 256; c.height = 128;
  const x = c.getContext("2d")!;
  x.fillStyle = "#fff";
  x.fillRect(0, 0, 256, 128);
  x.fillStyle = "#000";
  // u = 0 is theta = −PI (back), 0.5 the front, 1 the back again; v up. Keyhole centered at the back (u = 0 and 1).
  for (const cx of [0, 256]) {
    x.beginPath();
    x.ellipse(cx, 40, 16, 30, 0, 0, TAU);
    x.fill();
  }
  const t = new THREE.CanvasTexture(c);
  return t;
}

export function buildGown(fig: Figure, g: Gown, opts: GownOpts): { group: THREE.Group; anchors: Anchors } {
  const b = fig.body;
  const group = new THREE.Group();
  const anchors: Anchors = {};
  const twirl = opts.twirl ?? 0, spin = opts.spin ?? 0;
  const mat = fabric(g.fabric, g.color);
  const yWaist = waistSeam(b, g.waist);
  const hem = hemHeight(b, g.length);
  const ease = g.fabric === "mikado" || g.fabric === "velvet" ? 0.007 : 0.0045;
  const rand = rng(21);
  const phase = Array.from({ length: 6 }, () => rand() * TAU);

  // ----- Bodice -----
  const bodRows = 34;
  const bodice = grid(bodRows, COLS, (i, j) => {
    const th = -Math.PI + (j / COLS) * TAU;
    const top = necklineTop(g, b, Math.abs(th));
    const y = lerp(top, yWaist, i / bodRows);
    // Ease a touch more toward the waist seam so the bodice sits on the body, not in it.
    return b.torso(y, th, ease + 0.002 * (i / bodRows));
  }, true);
  const bodMat = mat.clone();
  if (g.back === "keyhole" && g.neckline !== "halter") {
    bodMat.alphaMap = keyholeMask();
    bodMat.alphaTest = 0.5;
  }
  const bodMesh = new THREE.Mesh(bodice, bodMat);
  bodMesh.castShadow = true;
  bodMesh.name = "bodice";
  group.add(bodMesh);
  // Piping along the neckline: a finished edge catches the light like a real seam.
  {
    const pts: V3[] = [];
    for (let k = 0; k <= 160; k++) {
      const th = -Math.PI + (k / 160) * TAU;
      pts.push(b.torso(necklineTop(g, b, Math.abs(th)), th, ease + 0.001));
    }
    const pipe = new THREE.Mesh(sweep(pts, () => 0.0028, { segs: 320, radial: 6 }), mat);
    group.add(pipe);
  }
  anchors.neckline = b.torso(necklineTop(g, b, 0) - 0.01, 0, 0.02);
  anchors.waist = b.torso(yWaist, 0.55, 0.02);
  anchors.back = b.torso(lerp(b.bustY, yWaist, 0.4), Math.PI, 0.02);

  // Off-the-shoulder band: a soft roll across the chest and over both arms.
  if (g.neckline === "offshoulder") {
    const pts: V3[] = [];
    const yb = b.underarmY + 0.012;
    for (let k = 0; k <= 64; k++) {
      const th = -Math.PI + (k / 64) * TAU;
      const front = Math.cos(th) > 0;
      const y = lerp(necklineTop(g, b, Math.abs(th)), yb, 0.15);
      const p = b.torso(y, th, 0.012);
      // Push outward over the upper arms.
      const side = Math.abs(Math.sin(th));
      p.x *= 1 + 0.38 * side ** 6;
      if (!front) p.z -= 0.004;
      pts.push(p);
    }
    const band = sweep(pts, () => 0.016, { segs: 128, radial: 10 });
    group.add(new THREE.Mesh(band, mat));
  }

  // Halter: a band around the neck.
  if (g.neckline === "halter" || g.neckline === "high") {
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.054, g.neckline === "high" ? 0.06 : 0.03, 32, 1, true), mat);
    collar.position.set(0, b.neckBaseY + (g.neckline === "high" ? 0.03 : 0.025), 0.004);
    group.add(collar);
  }

  // ----- Skirt -----
  const skirtRows = 60;
  const trainRows = g.length === "floor" && g.train > 0.02 ? 24 : 0;
  const f = folds(g);
  const slitAt = 0.42; // radians, on the figure's left front
  const skirtPoint = (yTop: number, t: number, th: number, extra = 0): V3 => {
    // t: 0 at the seam, 1 at the hem.
    const yFloorT = (yWaist - lerp(yTop, hem, t)) / Math.max(0.1, yWaist);
    const y = lerp(yTop, hem, t);
    const fl = flare(g, clamp(yFloorT), twirl) + extra;
    const foldK = f.amp * (0.3 + 1.4 * t ** 1.3) * (1 + twirl * 1.5);
    // Folds only push outward, so the body never shows through a valley.
    const fold = foldK * (1 + Math.sin(f.n * th + phase[0] + spin * 0.6 + y * 3) + 0.5 * (1 + Math.sin(f.n * 0.5 * th + phase[1] - spin))) * 0.5;
    let base: V3;
    if (y >= b.crotchY) base = b.torso(y, th, 0);
    else { const hull = b.hull(y); base = v3(Math.sin(th) * hull.a, y, Math.cos(th) * hull.b); }
    const out = v3(base.x, 0, base.z);
    const L = out.length() || 1;
    out.divideScalar(L);
    const push = ease + 0.007 + fl + fold;
    const p = v3(base.x + out.x * push, y, base.z + out.z * push * (1 - 0.08 * Math.min(1, fl * 3)));
    // A ball gown sits a little back, like a real petticoat.
    p.z -= g.silhouette === "ballgown" ? 0.03 * t : 0.008 * t;
    return p;
  };
  const slitLift = (th: number) => (g.slit > 0.02 && g.length !== "mini" ? clamp(1 - Math.abs(th - slitAt) / 0.09) * g.slit * (yWaist - hem) * 0.75 : 0);
  const trainLen = (th: number) => {
    if (!trainRows) return 0;
    const fromBack = Math.abs(Math.abs(th) - Math.PI);
    return g.train * 2.4 * b.s * Math.max(0, Math.cos(clamp(fromBack / 1.25) * Math.PI / 2)) ** 1.3;
  };
  const skirt = grid(skirtRows + trainRows, COLS, (i, j) => {
    const th = -Math.PI + (j / COLS) * TAU;
    if (i <= skirtRows) {
      const t = i / skirtRows;
      const lift = slitLift(th);
      const p = skirtPoint(yWaist, t, th);
      if (lift) p.y = Math.max(p.y, hem + lift * smooth(0.6, 1, t) * (1 - 0) );
      // Near the back, ease the last stretch outward so the skirt meets the train smoothly.
      const L = trainLen(th);
      if (L > 0) {
        const k = smooth(0.82, 1, t);
        const out = v3(p.x, 0, p.z).normalize();
        p.addScaledVector(out, L * 0.06 * k);
      }
      return p;
    }
    // Train rows lie on the floor, fanning out behind.
    const k = (i - skirtRows) / trainRows;
    const L = trainLen(th);
    const base = skirtPoint(yWaist, 1, th);
    const out = v3(base.x, 0, base.z).normalize();
    out.z -= 0.6 * smooth(0, 1, Math.abs(Math.sin(th)) > 0 ? 1 : 1);
    out.normalize();
    const r = L * (0.06 + 0.94 * k);
    const wob = 0.012 * Math.sin(th * 9 + k * 4 + phase[2]) * k;
    return v3(base.x + out.x * r + wob, 0.004 + 0.012 * (1 - k) ** 3 * Math.min(1, L * 3), base.z + out.z * r);
  }, true);
  const skirtMesh = new THREE.Mesh(skirt, mat);
  skirtMesh.castShadow = true;
  skirtMesh.receiveShadow = true;
  skirtMesh.name = "skirt";
  group.add(skirtMesh);
  anchors.skirt = skirtPoint(yWaist, 0.55, 0.9);
  anchors.hem = skirtPoint(yWaist, 1, 0);
  anchors.hem.y = hem + 0.02;
  anchors.side = skirtPoint(yWaist, 0.75, Math.PI / 2);
  anchors.train = trainRows ? v3(0, 0.02, skirtPoint(yWaist, 1, Math.PI).z - trainLen(Math.PI) * 0.85) : skirtPoint(yWaist, 0.95, Math.PI);
  anchors.slit = skirtPoint(yWaist, 0.75, slitAt);

  // ----- Overlays -----
  if (g.overlay === "lace" || g.overlay === "tulle") {
    const laceMat = new THREE.MeshPhysicalMaterial({
      color: g.overlay === "lace" ? new THREE.Color(g.color).offsetHSL(0, 0, 0.04) : g.color, side: THREE.DoubleSide,
      ...(g.overlay === "lace" ? { alphaMap: laceAlpha([14, 6]) } : {}), alphaTest: g.overlay === "lace" ? 0.45 : 0,
      transparent: g.overlay === "tulle", opacity: g.overlay === "tulle" ? 0.38 : 1, roughness: 0.7, sheen: 0.8, depthWrite: g.overlay !== "tulle",
    });
    if (g.overlay === "lace") {
      const lb = grid(bodRows, COLS, (i, j) => {
        const th = -Math.PI + (j / COLS) * TAU;
        const top = necklineTop(g, b, Math.abs(th));
        return b.torso(lerp(top + 0.004, yWaist, i / bodRows), th, ease + 0.0045);
      }, true);
      group.add(new THREE.Mesh(lb, laceMat));
    }
    const lsk = grid(skirtRows, COLS, (i, j) => {
      const th = -Math.PI + (j / COLS) * TAU;
      const t = i / skirtRows;
      const p = skirtPoint(yWaist, t, th, g.overlay === "tulle" ? 0.03 * t + 0.004 : 0.004);
      const lift = slitLift(th);
      if (lift) p.y = Math.max(p.y, hem + lift * smooth(0.6, 1, t));
      return p;
    }, true);
    group.add(new THREE.Mesh(lsk, laceMat));
  }
  if (g.overlay === "beaded") {
    // Hand-sewn beads on the bodice, thinning down into the skirt.
    const r2 = rng(77);
    const beads = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.0022, 0), gemMaterial(), 520);
    const m = new THREE.Matrix4();
    let n = 0;
    for (let k = 0; k < 520; k++) {
      const th = -Math.PI + r2() * TAU;
      const top = necklineTop(g, b, Math.abs(th));
      const intoSkirt = r2() < 0.35;
      const p = intoSkirt ? skirtPoint(yWaist, r2() ** 2 * 0.5, th, 0.002) : b.torso(lerp(top - 0.004, yWaist, r2()), th, ease + 0.003);
      m.makeTranslation(p.x, p.y, p.z);
      beads.setMatrixAt(n++, m);
    }
    beads.count = n;
    group.add(beads);
    // Sparkle on the bodice fabric itself.
    bodMat.roughnessMap = sparkle(60);
    bodMat.metalness = 0.25;
    bodMat.metalnessMap = sparkle(60);
  }

  // ----- Sleeves -----
  if (g.sleeves !== "none") {
    const sheer = g.sleeves === "bishop";
    const slMat = sheer
      ? new THREE.MeshPhysicalMaterial({ color: g.color, transparent: true, opacity: 0.42, roughness: 0.6, sheen: 0.7, side: THREE.DoubleSide, depthWrite: false })
      : mat;
    for (const arm of b.arms) {
      const span = g.sleeves === "cap" ? 0.2 : g.sleeves === "puff" ? 0.36 : 1;
      const pts = arm.pts;
      const curve = new THREE.CatmullRomCurve3(pts, false, "centripetal");
      const sub: V3[] = [];
      for (let k = 0; k <= 12; k++) sub.push(curve.getPointAt((k / 12) * span));
      const r = (t: number) => {
        const tt = t * span;
        const base = arm.r(tt);
        if (g.sleeves === "puff") return base + 0.006 + 0.03 * Math.sin(Math.PI * clamp(t * 1.05)) ** 0.8;
        if (g.sleeves === "cap") return base + 0.007 + 0.01 * t;
        if (g.sleeves === "bishop") return base + 0.008 + 0.05 * smooth(0.3, 0.92, t) * (1 - smooth(0.93, 1, t) * 0.7);
        return base + 0.004;
      };
      const geo = sweep(sub, r, { segs: 30, radial: 20 });
      const sl = new THREE.Mesh(geo, slMat);
      sl.castShadow = !sheer;
      group.add(sl);
      if (g.sleeves === "puff" || g.sleeves === "bishop") {
        const end = sub[sub.length - 1];
        const cuff = new THREE.Mesh(new THREE.TorusGeometry(r(1) + 0.002, 0.004, 8, 24), mat);
        cuff.position.copy(end);
        cuff.lookAt(end.clone().add(curve.getTangentAt(span)));
        group.add(cuff);
      }
    }
    anchors.sleeve = new THREE.CatmullRomCurve3(b.arms[1].pts).getPointAt(0.15).add(v3(0.04, 0, 0.02));
  } else {
    anchors.sleeve = b.arms[1].pts[0].clone().add(v3(0.05, -0.04, 0.02));
  }

  // ----- Sash -----
  if (g.sash !== "none") {
    const sashMat = g.sash === "jeweled" ? metalMaterial("#D9C08A", 0.35) : fabric("satin", g.sashColor);
    const h = g.sash === "jeweled" ? 0.022 : 0.045;
    const sash = grid(4, COLS, (i, j) => {
      const th = -Math.PI + (j / COLS) * TAU;
      return b.torso(yWaist + h / 2 - (i / 4) * h, th, ease + 0.006);
    }, true);
    group.add(new THREE.Mesh(sash, sashMat));
    if (g.sash === "jeweled") {
      const gems = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.0045), gemMaterial(), 60);
      const m = new THREE.Matrix4();
      for (let k = 0; k < 60; k++) {
        const th = -1.2 + (k / 59) * 2.4;
        const p = b.torso(yWaist, th, ease + 0.011);
        m.makeTranslation(p.x, p.y, p.z);
        gems.setMatrixAt(k, m);
      }
      group.add(gems);
    }
  }

  // ----- Shoes for shorter hems -----
  if (g.length !== "floor") group.add(heels(b, g));

  // ----- Veil and hair piece (bridal only) -----
  if (opts.bridal && g.veil !== "none") {
    const veil = buildVeil(b, g, twirl, spin);
    group.add(veil.mesh);
    anchors.veil = veil.anchor;
  }
  if (g.hairPiece !== "none") group.add(hairPiece(b, g));
  anchors.hair = b.head().c.clone().add(v3(0.07, 0.07, 0));

  // ----- Bouquet -----
  if (g.bouquet !== "none" && fig.body.pose === "bouquet") {
    const bq = bouquet(b, g, opts.bridal);
    group.add(bq.group);
    anchors.bouquet = bq.anchor;
  }

  return { group, anchors };
}

function heels(b: Body, g: Gown) {
  const grp = new THREE.Group();
  const col = g.color;
  const mat = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(col).lerp(new THREE.Color("#d8c3a5"), 0.4), roughness: 0.3, clearcoat: 1 });
  for (const leg of b.legs) {
    const a = leg.pts[leg.pts.length - 1];
    const foot = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 12), mat);
    foot.scale.set(0.034, 0.03, 0.095);
    foot.position.set(a.x, 0.045, a.z + 0.05);
    foot.rotation.x = 0.35;
    grp.add(foot);
    const heel = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.004, 0.07, 10), mat);
    heel.position.set(a.x, 0.035, a.z - 0.03);
    grp.add(heel);
  }
  return grp;
}

function buildVeil(b: Body, g: Gown, twirl: number, spin: number): { mesh: THREE.Object3D; anchor: V3 } {
  const h = b.head();
  const mat = new THREE.MeshPhysicalMaterial({
    color: "#FFFFFF", transparent: true, opacity: g.veil === "mantilla" ? 0.5 : 0.28, roughness: 0.6, sheen: 1, sheenColor: new THREE.Color("#ffffff"),
    side: THREE.DoubleSide, depthWrite: false,
    ...(g.veil === "mantilla" ? { alphaMap: laceAlpha([6, 6]) } : {}),
  });
  if (g.veil === "birdcage") {
    // A short net across the eyes, pinned at one side.
    const geo = new THREE.SphereGeometry(1.12, 32, 16, -Math.PI * 0.55 + Math.PI / 2, Math.PI * 1.1, Math.PI * 0.18, Math.PI * 0.42);
    geo.rotateY(-Math.PI / 2 + Math.PI / 2);
    geo.scale(h.r.x, h.r.y, h.r.z);
    geo.translate(h.c.x, h.c.y, h.c.z);
    mat.alphaMap = null;
    mat.opacity = 0.35;
    const net = new THREE.MeshPhysicalMaterial({ color: "#f4f1ea", transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false });
    const m = new THREE.Mesh(geo, net);
    return { mesh: m, anchor: v3(h.c.x + 0.07, h.c.y + 0.03, h.c.z + 0.08) };
  }
  const endY = g.veil === "elbow" ? b.waistY + 0.02 : g.veil === "fingertip" ? b.hipY - 0.12 : g.veil === "mantilla" ? b.hipY - 0.2 : 0.004;
  const floorLen = g.veil === "cathedral" ? 1.5 * b.s + g.train * 0.8 : 0;
  const top = v3(0, h.c.y + h.r.y * 0.62, h.c.z - h.r.z * 0.5);
  const rows = 48, cols = 32;
  const geo = grid(rows, cols, (i, j) => {
    const t = i / rows;
    const u = j / cols - 0.5; // −0.5 … 0.5 across
    const fallLen = top.y - endY;
    const totalLen = fallLen + floorLen;
    const s = t * totalLen;
    let y: number, zBack: number;
    if (s <= fallLen) {
      y = top.y - s;
      // Drape out over the hair and shoulders, then fall behind.
      const ring = b.ring(clamp(y, b.waistY, b.neckBaseY));
      zBack = -(lerp(h.r.z * 0.6, ring.b + 0.07, smooth(top.y, b.shoulderY - 0.05, y))) - 0.08 * smooth(b.waistY, 0, y) * (g.veil === "cathedral" ? 1 : 0);
    } else {
      y = 0.006;
      zBack = -(b.ring(b.waistY).b + 0.15) - (s - fallLen);
    }
    const widthAt = lerp(0.07, g.veil === "mantilla" ? 0.38 : 0.34, smooth(0, 0.45, t)) + (s > fallLen ? 0.25 * ((s - fallLen) / Math.max(0.01, floorLen)) : 0);
    const wave = 0.012 * Math.sin(u * 20 + t * 5 + spin * 2) * t + twirl * 0.12 * t * Math.sin(spin + u * 3);
    const x = u * widthAt * 2;
    // Wrap the sides around a little.
    const curl = -(Math.abs(u) ** 2) * 0.25 * smooth(0, 0.4, t);
    return v3(x + twirl * 0.25 * t * Math.cos(spin), y, top.z + zBack + curl + wave * 0.5 + (s <= fallLen ? 0 : 0));
  });
  const m = new THREE.Mesh(geo, mat);
  m.renderOrder = 2;
  return { mesh: m, anchor: v3(0.12, lerp(top.y, Math.max(endY, 0.3), 0.45), -0.25) };
}

function hairPiece(b: Body, g: Gown) {
  const h = b.head();
  const grp = new THREE.Group();
  if (g.hairPiece === "tiara") {
    const band = new THREE.Mesh(new THREE.TorusGeometry(1, 0.035, 8, 48, Math.PI * 0.9), metalMaterial("#E3D3B0", 0.2));
    band.rotation.set(-Math.PI / 2 + 0.35, 0, Math.PI * 0.05);
    band.scale.set(h.r.x * 1.12, h.r.z * 1.1, 0.06);
    band.position.set(h.c.x, h.c.y + h.r.y * 0.62, h.c.z + 0.005);
    band.rotation.z = Math.PI * 0.05;
    grp.add(band);
    const gems = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.006), gemMaterial(), 9);
    const m = new THREE.Matrix4();
    for (let k = 0; k < 9; k++) {
      const a = Math.PI * (0.18 + 0.64 * (k / 8));
      const peak = 1 - Math.abs(k - 4) / 5;
      m.makeTranslation(h.c.x + Math.cos(a) * h.r.x * 1.1, h.c.y + h.r.y * 0.66 + 0.012 * peak, h.c.z + Math.sin(a) * h.r.z * 0.95);
      gems.setMatrixAt(k, m);
    }
    grp.add(gems);
  } else if (g.hairPiece === "comb") {
    const pearls = new THREE.InstancedMesh(new THREE.SphereGeometry(0.0055, 12, 10), pearlMaterial(), 14);
    const m = new THREE.Matrix4();
    for (let k = 0; k < 14; k++) {
      const a = -0.6 + (k / 13) * 1.2;
      m.makeTranslation(h.c.x + Math.sin(a) * h.r.x * 1.02, h.c.y + h.r.y * 0.05 + Math.cos(a * 2) * 0.012, h.c.z - h.r.z * 1.12);
      pearls.setMatrixAt(k, m);
    }
    grp.add(pearls);
  } else if (g.hairPiece === "flowers") {
    const cl = flowerCluster(g.blooms, 7, 0.022, 31);
    cl.position.set(h.c.x + h.r.x * 0.85, h.c.y + h.r.y * 0.35, h.c.z - 0.02);
    grp.add(cl);
  } else if (g.hairPiece === "bow") {
    const bowMat = fabric("satin", g.sashColor === "#E7D6B4" ? "#FFFFFF" : g.sashColor);
    for (const sd of [-1, 1]) {
      const loop = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10), bowMat);
      loop.scale.set(0.035, 0.02, 0.012);
      loop.position.set(h.c.x + sd * 0.03, h.c.y - h.r.y * 0.1, h.c.z - h.r.z * 1.1);
      loop.rotation.z = sd * 0.25;
      grp.add(loop);
    }
  }
  return grp;
}

let roseGeo: THREE.BufferGeometry | null = null;
/** One rose head, about 1 unit across: a bud and three rings of cupped petals opening outward. Built once, instanced everywhere. */
export function roseGeometry(): THREE.BufferGeometry {
  if (roseGeo) return roseGeo;
  const parts: THREE.BufferGeometry[] = [];
  const bud = new THREE.SphereGeometry(0.16, 12, 10);
  bud.scale(1, 1.25, 1);
  bud.translate(0, 0.12, 0);
  parts.push(bud);
  const rings = [{ n: 3, r: 0.12, s: 0.32, tilt: 0.25, y: 0.12 }, { n: 5, r: 0.22, s: 0.42, tilt: 0.55, y: 0.06 }, { n: 6, r: 0.33, s: 0.5, tilt: 0.95, y: 0.0 }, { n: 7, r: 0.42, s: 0.52, tilt: 1.3, y: -0.06 }];
  rings.forEach((ring, ri) => {
    for (let k = 0; k < ring.n; k++) {
      const pet = new THREE.SphereGeometry(1, 10, 8, Math.PI * 0.05, Math.PI * 0.9, 0, Math.PI * 0.5);
      // A cupped petal facing +z, tip up.
      pet.rotateX(-Math.PI / 2);
      pet.scale(ring.s * 0.75, ring.s * 0.95, ring.s * 0.32);
      pet.rotateX(-ring.tilt);
      pet.translate(0, ring.y, ring.r);
      pet.rotateY((k / ring.n) * Math.PI * 2 + ri * 0.7);
      parts.push(pet);
    }
  });
  const g = mergeAll(parts);
  // Darker toward the heart for depth.
  const pos = g.getAttribute("position");
  const col = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const d = Math.hypot(pos.getX(i), pos.getZ(i));
    const k = 0.62 + 0.38 * Math.min(1, d / 0.45);
    col.set([k, k, k], i * 3);
  }
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  roseGeo = g;
  return g;
}

/** Many roses in one draw call: positions, facing directions, sizes and colors. */
export function roses(items: { p: V3; dir: V3; size: number; color: string }[]) {
  const mat = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.55, sheen: 0.8, sheenRoughness: 0.5, side: THREE.DoubleSide });
  const m = new THREE.InstancedMesh(roseGeometry(), mat, items.length);
  const q = new THREE.Quaternion(), sc = new THREE.Vector3(), mtx = new THREE.Matrix4();
  const r = rng(items.length + 3);
  items.forEach((it, i) => {
    q.setFromUnitVectors(v3(0, 1, 0), it.dir.clone().normalize());
    q.multiply(new THREE.Quaternion().setFromAxisAngle(v3(0, 1, 0), r() * TAU));
    sc.setScalar(it.size);
    mtx.compose(it.p, q, sc);
    m.setMatrixAt(i, mtx);
    m.setColorAt(i, new THREE.Color(it.color));
  });
  m.castShadow = true;
  return m;
}

/** A small cluster of blooms (hair flowers, boutonnieres). */
export function flowerCluster(colors: string[], n: number, size: number, seed: number) {
  const grp = new THREE.Group();
  const r = rng(seed);
  const items = Array.from({ length: n }, (_, k) => {
    const a = r() * TAU, d = n === 1 ? 0 : Math.sqrt(r()) * size * 1.6;
    return { p: v3(Math.cos(a) * d, Math.sin(a) * d * 0.8, (r() - 0.5) * size * 0.5), dir: v3((r() - 0.5) * 0.6, (r() - 0.5) * 0.6, 1), size: size * 2 * (0.8 + r() * 0.4), color: colors[k % colors.length] };
  });
  grp.add(roses(items));
  return grp;
}

function bouquet(b: Body, g: Gown, bridal: boolean) {
  const grp = new THREE.Group();
  const hands = b.hands;
  const c = hands[0].pos.clone().lerp(hands[1].pos, 0.5).add(v3(0, 0.03, 0.03));
  const r = rng(bridal ? 3 : 8);
  const leaf = new THREE.MeshPhysicalMaterial({ color: "#5E7A4C", roughness: 0.6, sheen: 0.3, side: THREE.DoubleSide });
  const kind = g.bouquet;
  const size = kind === "round" ? (bridal ? 0.13 : 0.1) : kind === "cascade" ? 0.13 : kind === "posy" ? 0.075 : 0.03;
  // Stems and ribbon.
  const stems = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.012, 0.16, 16), new THREE.MeshStandardMaterial({ color: "#6E8456", roughness: 0.7 }));
  stems.position.copy(c).add(v3(0, -0.06, -0.01));
  stems.rotation.x = 0.35;
  if (kind !== "single") grp.add(stems);
  const ribbon = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.019, 0.05, 16), fabric("satin", bridal ? "#F6F0E1" : g.color));
  ribbon.position.copy(stems.position);
  ribbon.rotation.x = 0.35;
  if (kind !== "single") grp.add(ribbon);
  const heads: { p: V3; dir: V3; size: number; color: string }[] = [];
  const leaves: THREE.BufferGeometry[] = [];
  const addHead = (p: V3, rad: number, color: string, dir?: V3) => {
    heads.push({ p, dir: dir ?? p.clone().sub(c).add(v3(0, 0.02, 0.03)), size: rad * 2.3, color });
  };
  const addLeaf = (p: V3, dir: V3) => {
    const l = new THREE.SphereGeometry(1, 10, 6);
    l.scale(0.02, 0.003, 0.034);
    const q = new THREE.Quaternion().setFromUnitVectors(v3(0, 0, 1), dir.clone().normalize());
    l.applyQuaternion(q);
    l.translate(p.x, p.y, p.z);
    leaves.push(l);
  };
  if (kind === "single") {
    grp.add(new THREE.Mesh(sweep([c.clone().add(v3(0, -0.12, -0.02)), c.clone(), c.clone().add(v3(0, 0.16, 0.04))], () => 0.004, { segs: 12, radial: 6 }), new THREE.MeshStandardMaterial({ color: "#5E7A4C" })));
    addHead(c.clone().add(v3(0, 0.17, 0.05)), 0.03, g.blooms[0]);
    addLeaf(c.clone().add(v3(0.02, 0.06, 0.02)), v3(1, 0.6, 0.3));
  } else {
    const count = kind === "posy" ? 16 : kind === "round" ? 34 : 30;
    for (let k = 0; k < count; k++) {
      // Points on a dome facing out and forward.
      const u = r(), v = r();
      const th = u * TAU, ph = Math.acos(1 - v * 0.95);
      const dir = v3(Math.sin(ph) * Math.cos(th), Math.cos(ph) * 0.7 + 0.1, Math.sin(ph) * Math.sin(th) * 0.8 + 0.5).normalize();
      const p = c.clone().addScaledVector(dir, size * 0.85);
      const color = g.blooms[k % 5 === 0 ? 2 : k % 3 === 0 ? 1 : 0] ?? g.blooms[0];
      addHead(p, size * (kind === "posy" ? 0.26 : 0.22) * (0.8 + r() * 0.4), color, dir);
      if (k % 4 === 0) addLeaf(c.clone().addScaledVector(dir, size * 0.95), dir.clone().add(v3(0, -0.4, 0)));
    }
    if (kind === "cascade") {
      for (let k = 0; k < 22; k++) {
        const t = k / 21;
        const p = c.clone().add(v3((r() - 0.5) * 0.08 * (1 - t), -0.05 - t * 0.38, 0.05 + 0.04 * Math.sin(t * 3)));
        addHead(p, 0.022 * (1 - t * 0.5), g.blooms[k % g.blooms.length]);
        addLeaf(p.clone().add(v3((r() - 0.5) * 0.03, 0, 0.01)), v3(r() - 0.5, -1, 0.3));
      }
    }
  }
  if (heads.length) grp.add(roses(heads));
  if (leaves.length) grp.add(new THREE.Mesh(mergeAll(leaves), leaf));
  return { group: grp, anchor: c.clone().add(v3(0, size * 0.9, size * 0.6)) };
}
