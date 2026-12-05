// Fabrics, skin, hair and faces for the fitting rooms. Textures are drawn on canvases, so nothing is
// downloaded and every pixel is ours. Textures are cached; materials are made per build.
import * as THREE from "three";
import type { Person } from "@/lib/attire/model";
import { rng } from "./geo";

const cache = new Map<string, THREE.Texture>();

function canvasTex(key: string, w: number, h: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void, opts: { color?: boolean; repeat?: [number, number] } = {}) {
  const hit = cache.get(key);
  if (hit) return hit;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d")!, w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (opts.repeat) t.repeat.set(...opts.repeat);
  t.anisotropy = 8;
  if (opts.color !== false) t.colorSpace = THREE.SRGBColorSpace;
  cache.set(key, t);
  return t;
}

// ---------- Fabric textures ----------

/** Fine weave bump, tiled small. */
export function weave(repeat = 60) {
  return canvasTex(`weave${repeat}`, 128, 128, (g, s) => {
    const r = rng(3);
    g.fillStyle = "#808080";
    g.fillRect(0, 0, s, s);
    const n = 16, w = s / n;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const over = (i + j) % 2 === 0, v = over ? 150 + r() * 30 : 100 + r() * 20;
      g.fillStyle = `rgb(${v},${v},${v})`;
      if (over) g.fillRect(i * w, j * w + 1, w, w - 2); else g.fillRect(i * w + 1, j * w, w - 2, w);
    }
  }, { color: false, repeat: [repeat, repeat] });
}

/** Tweed: flecked, uneven. */
export function tweedBump() {
  return canvasTex("tweed", 256, 256, (g, s) => {
    const r = rng(17);
    g.fillStyle = "#808080";
    g.fillRect(0, 0, s, s);
    for (let i = 0; i < 5000; i++) {
      const v = Math.floor(70 + r() * 120);
      g.fillStyle = `rgb(${v},${v},${v})`;
      g.fillRect(r() * s, r() * s, 1 + r() * 4, 1 + r() * 1.5);
    }
  }, { color: false, repeat: [24, 24] });
}

/** Sparkle: bright discs on dark, for sequins and beading (used as roughness and metalness). */
export function sparkle(repeat = 50) {
  return canvasTex(`sparkle${repeat}`, 256, 256, (g, s) => {
    const r = rng(11);
    g.fillStyle = "#444";
    g.fillRect(0, 0, s, s);
    const k = 22, st = s / k;
    for (let y = 0; y < k; y++) for (let x = 0; x < k; x++) {
      const v = 90 + Math.floor(r() * 165);
      g.fillStyle = `rgb(${v},${v},${v})`;
      g.beginPath();
      g.arc(x * st + (y % 2) * st / 2, y * st, st * 0.45, 0, Math.PI * 2);
      g.fill();
    }
  }, { color: false, repeat: [repeat, repeat] });
}

/** Lace: an alpha map of scrolling flowers on a fine net, drawn once. */
export function laceAlpha(repeat: [number, number] = [10, 8]) {
  return canvasTex(`lace${repeat.join("x")}`, 512, 512, (g, s) => {
    const r = rng(29);
    g.fillStyle = "#000";
    g.fillRect(0, 0, s, s);
    // Net.
    g.strokeStyle = "rgba(255,255,255,0.28)";
    g.lineWidth = 1;
    for (let i = -s; i < s * 2; i += 9) {
      g.beginPath(); g.moveTo(i, 0); g.lineTo(i + s, s); g.stroke();
      g.beginPath(); g.moveTo(i, s); g.lineTo(i + s, 0); g.stroke();
    }
    // Motifs: flowers with petals, leaves and scrolling vines.
    g.strokeStyle = "#fff";
    g.fillStyle = "#fff";
    const flower = (x: number, y: number, rad: number) => {
      for (let p = 0; p < 6; p++) {
        const a = (p / 6) * Math.PI * 2;
        g.beginPath();
        g.ellipse(x + Math.cos(a) * rad * 0.7, y + Math.sin(a) * rad * 0.7, rad * 0.55, rad * 0.28, a, 0, Math.PI * 2);
        g.lineWidth = 2.2;
        g.stroke();
      }
      g.beginPath(); g.arc(x, y, rad * 0.25, 0, Math.PI * 2); g.fill();
    };
    for (let i = 0; i < 14; i++) {
      const x = r() * s, y = r() * s, rad = 14 + r() * 16;
      for (const dx of [-s, 0, s]) for (const dy of [-s, 0, s]) flower(x + dx, y + dy, rad);
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(x, y);
      g.bezierCurveTo(x + 40 * (r() - 0.5) * 2, y + 50, x + 60 * (r() - 0.5) * 2, y + 80, x + 30 * (r() - 0.5), y + 110);
      g.stroke();
    }
    for (let i = 0; i < 40; i++) {
      const x = r() * s, y = r() * s;
      g.beginPath(); g.ellipse(x, y, 7, 3, r() * Math.PI, 0, Math.PI * 2); g.fill();
    }
  }, { color: false, repeat });
}

/** Tulle: a fine hex net alpha map. */
export function netAlpha(repeat = 40) {
  return canvasTex(`net${repeat}`, 128, 128, (g, s) => {
    g.fillStyle = "#3a3a3a";
    g.fillRect(0, 0, s, s);
    g.strokeStyle = "#fff";
    g.lineWidth = 2;
    const k = 8, w = s / k;
    for (let y = 0; y <= k; y++) for (let x = 0; x <= k; x++) {
      g.beginPath();
      g.arc(x * w + (y % 2) * w / 2, y * w, w * 0.5, 0, Math.PI * 2);
      g.stroke();
    }
  }, { color: false, repeat: [repeat, repeat] });
}

/** Suit patterns as color maps (multiplied with the suit color). */
export function suitPattern(pattern: string) {
  return canvasTex(`pat-${pattern}`, 256, 256, (g, s) => {
    g.fillStyle = "#fff";
    g.fillRect(0, 0, s, s);
    if (pattern === "pinstripe") {
      g.fillStyle = "rgba(255,255,255,1)";
      g.fillRect(0, 0, s, s);
      g.globalCompositeOperation = "source-over";
      for (let x = 0; x < s; x += 32) { g.fillStyle = "#ffffff"; g.fillRect(x, 0, 2, s); }
    } else if (pattern === "windowpane") {
      for (let x = 0; x < s; x += 128) { g.fillStyle = "#ffffff"; g.fillRect(x, 0, 3, s); g.fillRect(0, x, s, 3); }
    } else if (pattern === "herringbone") {
      const r = rng(5);
      for (let y = 0; y < s; y += 8) for (let x = 0; x < s; x += 16) {
        const flip = Math.floor(x / 16) % 2 === 0;
        const v = 205 + Math.floor(r() * 30);
        g.strokeStyle = `rgb(${v},${v},${v})`;
        g.lineWidth = 3;
        g.beginPath();
        g.moveTo(x, y + (flip ? 0 : 8));
        g.lineTo(x + 16, y + (flip ? 8 : 0));
        g.stroke();
      }
    }
  }, { repeat: pattern === "windowpane" ? [3, 3] : pattern === "herringbone" ? [18, 18] : [6, 6] });
}

/** Pinstripes need light lines on a dark suit: a separate emissive-ish mask. */
export function stripeMask(pattern: string) {
  return canvasTex(`mask-${pattern}`, 256, 256, (g, s) => {
    g.fillStyle = "#000";
    g.fillRect(0, 0, s, s);
    g.fillStyle = "#fff";
    if (pattern === "pinstripe") for (let x = 0; x < s; x += 32) g.fillRect(x, 0, 2, s);
    if (pattern === "windowpane") for (let x = 0; x < s; x += 128) { g.fillRect(x, 0, 3, s); g.fillRect(0, x, s, 3); }
    if (pattern === "herringbone") {
      g.strokeStyle = "rgba(255,255,255,0.35)";
      g.lineWidth = 2;
      for (let y = 0; y < s; y += 8) for (let x = 0; x < s; x += 16) {
        const flip = Math.floor(x / 16) % 2 === 0;
        g.beginPath(); g.moveTo(x, y + (flip ? 0 : 8)); g.lineTo(x + 16, y + (flip ? 8 : 0)); g.stroke();
      }
    }
  }, { color: false, repeat: pattern === "windowpane" ? [3, 3] : pattern === "herringbone" ? [18, 18] : [6, 6] });
}

/** Hair: soft strands as a bump map. */
export function strands() {
  return canvasTex("strands", 256, 256, (g, s) => {
    const r = rng(41);
    g.fillStyle = "#808080";
    g.fillRect(0, 0, s, s);
    for (let i = 0; i < 900; i++) {
      const x = r() * s, v = Math.floor(60 + r() * 140);
      g.strokeStyle = `rgba(${v},${v},${v},0.6)`;
      g.lineWidth = 0.6 + r() * 1.4;
      g.beginPath();
      g.moveTo(x, 0);
      g.bezierCurveTo(x + (r() - 0.5) * 10, s * 0.33, x + (r() - 0.5) * 10, s * 0.66, x + (r() - 0.5) * 6, s);
      g.stroke();
    }
  }, { color: false, repeat: [6, 2] });
}

/** Rose petals: a spiral of soft arcs, used on bloom heads. */
export function petals() {
  return canvasTex("petals", 256, 256, (g, s) => {
    g.fillStyle = "#fff";
    g.fillRect(0, 0, s, s);
    const cx = s / 2, cy = s / 2;
    for (let i = 0; i < 26; i++) {
      const a = i * 2.4, rad = 6 + i * 4.4;
      g.strokeStyle = `rgba(0,0,0,${0.32 - i * 0.008})`;
      g.lineWidth = 2.5;
      g.beginPath();
      g.arc(cx + Math.cos(a) * 3, cy + Math.sin(a) * 3, rad, a, a + 2.2);
      g.stroke();
    }
  });
}

// ---------- Faces ----------

function shade(hex: string, k: number) {
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k)));
  return `rgb(${f((n >> 16) & 255)},${f((n >> 8) & 255)},${f(n & 255)})`;
}

/**
 * A painted face on an equirectangular map: the front of the head sits at u = 0.25.
 * Stylized on purpose (big soft eyes, simple brows and lips), so figures read as characters, not people.
 */
export function faceTexture(p: Person) {
  const lashes = p.curve > 0.35;
  const key = `face-${p.skin}-${p.lips}-${p.facial}-${lashes}-${p.hairColor}`;
  return canvasTex(key, 1024, 512, (g, W, H) => {
    g.fillStyle = p.skin;
    g.fillRect(0, 0, W, H);
    const cx = W * 0.25;
    const rad = W / (2 * Math.PI); // pixels per radian across
    const vy = (yn: number) => (Math.acos(yn) / Math.PI) * H; // y_n (−1..1, up) to canvas y
    const ux = (a: number) => cx + a * rad; // angle from the front, to the right on screen
    // Soft shading under brows and jaw.
    const jaw = g.createRadialGradient(cx, vy(-0.75), 10, cx, vy(-0.75), rad * 1.2);
    jaw.addColorStop(0, "rgba(0,0,0,0)");
    jaw.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = jaw;
    // Stubble and beard shadow.
    if (p.facial === "stubble" || p.facial === "beard") {
      const r = rng(9);
      g.fillStyle = shade(p.hairColor, 0.15);
      for (let i = 0; i < (p.facial === "beard" ? 9000 : 4500); i++) {
        const a = (r() - 0.5) * 2.1, yn = -0.25 - r() * 0.75;
        const edge = Math.abs(a) > 0.95 - (yn + 1) * 0.2 ? 0 : 1;
        if (!edge && r() > 0.2) continue;
        if (yn > -0.38 && Math.abs(a) < 0.45) continue; // above the lip line stays clear around the nose
        g.globalAlpha = (p.facial === "beard" ? 0.32 : 0.18) * Math.min(1, (-yn - 0.25) * 3);
        g.fillRect(ux(a), vy(yn), 2, 2);
      }
      g.globalAlpha = 1;
    }
    // Blush.
    for (const s of [-1, 1]) {
      const b = g.createRadialGradient(ux(s * 0.42), vy(-0.18), 2, ux(s * 0.42), vy(-0.18), rad * 0.2);
      b.addColorStop(0, "rgba(214,110,110,0.30)");
      b.addColorStop(1, "rgba(214,110,110,0)");
      g.fillStyle = b;
      g.beginPath(); g.arc(ux(s * 0.42), vy(-0.18), rad * 0.2, 0, Math.PI * 2); g.fill();
    }
    // Eyes.
    const eyeY = vy(0.05);
    for (const s of [-1, 1]) {
      const ex = ux(s * 0.34), ew = rad * 0.13, eh = rad * 0.075;
      g.fillStyle = "#FBF8F4";
      g.beginPath(); g.ellipse(ex, eyeY, ew, eh, 0, 0, Math.PI * 2); g.fill();
      g.save();
      g.beginPath(); g.ellipse(ex, eyeY, ew, eh, 0, 0, Math.PI * 2); g.clip();
      g.fillStyle = "#4A3426";
      g.beginPath(); g.arc(ex + s * ew * 0.08, eyeY + eh * 0.1, eh * 0.95, 0, Math.PI * 2); g.fill();
      g.fillStyle = "#1A120E";
      g.beginPath(); g.arc(ex + s * ew * 0.08, eyeY + eh * 0.1, eh * 0.48, 0, Math.PI * 2); g.fill();
      g.fillStyle = "rgba(255,255,255,0.95)";
      g.beginPath(); g.arc(ex + s * ew * 0.08 - eh * 0.3, eyeY - eh * 0.25, eh * 0.22, 0, Math.PI * 2); g.fill();
      g.restore();
      // Upper lid line and lashes.
      g.strokeStyle = "#2A1C16";
      g.lineCap = "round";
      g.lineWidth = lashes ? 5 : 3.5;
      g.beginPath(); g.ellipse(ex, eyeY + 1, ew * 1.04, eh * 1.08, 0, Math.PI * 1.06, Math.PI * 1.94); g.stroke();
      if (lashes) {
        g.lineWidth = 2.4;
        for (let k = 0; k < 4; k++) {
          const a = Math.PI * (1.62 + k * 0.1) + (s < 0 ? -Math.PI * 0.24 : 0);
          const x0 = ex + Math.cos(a) * ew, y0 = eyeY + Math.sin(a) * eh;
          g.beginPath(); g.moveTo(x0, y0); g.lineTo(x0 + Math.cos(a) * 9 + s * 6, y0 + Math.sin(a) * 9 - 2); g.stroke();
        }
      }
      // Brows.
      g.strokeStyle = shade(p.hairColor, -0.1);
      g.lineWidth = p.curve > 0.35 ? 5 : 8;
      g.beginPath();
      g.moveTo(ux(s * 0.2), vy(0.3));
      g.quadraticCurveTo(ux(s * 0.34), vy(0.37), ux(s * 0.5), vy(0.29));
      g.stroke();
    }
    // Nose shadow, mouth.
    g.strokeStyle = shade(p.skin, -0.18);
    g.lineWidth = 3;
    g.beginPath(); g.moveTo(cx - 8, vy(-0.32)); g.quadraticCurveTo(cx, vy(-0.36), cx + 8, vy(-0.32)); g.stroke();
    const my = vy(-0.52), mw = rad * 0.17;
    if (p.facial === "beard" || p.facial === "mustache") {
      g.fillStyle = shade(p.hairColor, 0.05);
      g.beginPath();
      g.moveTo(cx - mw * 1.1, my - 2);
      g.quadraticCurveTo(cx, my - 26, cx + mw * 1.1, my - 2);
      g.quadraticCurveTo(cx, my - 10, cx - mw * 1.1, my - 2);
      g.fill();
    }
    g.fillStyle = p.lips;
    g.beginPath();
    g.moveTo(cx - mw, my);
    g.quadraticCurveTo(cx - mw * 0.4, my - 9, cx, my - 4);
    g.quadraticCurveTo(cx + mw * 0.4, my - 9, cx + mw, my);
    g.quadraticCurveTo(cx, my + 14, cx - mw, my);
    g.fill();
    g.strokeStyle = shade(p.lips, -0.35);
    g.lineWidth = 2.5;
    g.beginPath(); g.moveTo(cx - mw * 0.95, my); g.quadraticCurveTo(cx, my + 4, cx + mw * 0.95, my); g.stroke();
  });
}

// ---------- Materials ----------

export function skinMaterial(hex: string) {
  return new THREE.MeshPhysicalMaterial({ color: hex, roughness: 0.52, sheen: 0.4, sheenRoughness: 0.6, sheenColor: new THREE.Color("#ffd9cc") });
}

export function hairMaterial(hex: string) {
  const m = new THREE.MeshPhysicalMaterial({ color: hex, roughness: 0.42, bumpMap: strands(), bumpScale: 1.2, sheen: 0.6, sheenColor: new THREE.Color(hex).offsetHSL(0, 0, 0.25), sheenRoughness: 0.35 });
  return m;
}

export type FabricKey = "satin" | "crepe" | "mikado" | "chiffon" | "tulle" | "velvet" | "sequin" | "wool" | "linen" | "tweed" | "cotton" | "silk";

/** One material per fabric. Finish is chosen before color, so each reads differently in the light. */
export function fabric(key: FabricKey, hex: string, opts: { side?: THREE.Side; pattern?: string } = {}): THREE.MeshPhysicalMaterial {
  const side = opts.side ?? THREE.DoubleSide;
  const c = new THREE.Color(hex);
  const base = { color: c, side };
  switch (key) {
    case "satin":
    case "silk":
      return new THREE.MeshPhysicalMaterial({ ...base, roughness: 0.32, sheen: 1, sheenRoughness: 0.25, sheenColor: c.clone().offsetHSL(0, -0.05, 0.12), clearcoat: 0.25, clearcoatRoughness: 0.35, bumpMap: weave(120), bumpScale: 0.15 });
    case "mikado":
      return new THREE.MeshPhysicalMaterial({ ...base, roughness: 0.45, sheen: 0.8, sheenRoughness: 0.4, sheenColor: c.clone().offsetHSL(0, 0, 0.1), bumpMap: weave(90), bumpScale: 0.6 });
    case "crepe":
      return new THREE.MeshPhysicalMaterial({ ...base, roughness: 0.85, sheen: 0.3, sheenRoughness: 0.8, bumpMap: tweedBump(), bumpScale: 0.25 });
    case "chiffon":
      return new THREE.MeshPhysicalMaterial({ ...base, roughness: 0.7, sheen: 0.7, sheenRoughness: 0.6, sheenColor: c.clone().offsetHSL(0, 0, 0.15), bumpMap: weave(160), bumpScale: 0.2 });
    case "tulle":
      return new THREE.MeshPhysicalMaterial({ ...base, roughness: 0.75, sheen: 0.6, alphaMap: netAlpha(70), transparent: true, opacity: 0.9, depthWrite: false });
    case "velvet":
      return new THREE.MeshPhysicalMaterial({ ...base, color: c.clone().multiplyScalar(0.8), roughness: 0.95, sheen: 1, sheenRoughness: 0.55, sheenColor: c.clone().offsetHSL(0, -0.1, 0.25) });
    case "sequin": {
      const sp = sparkle(80);
      return new THREE.MeshPhysicalMaterial({ ...base, roughness: 0.3, roughnessMap: sp, metalness: 0.65, metalnessMap: sp, clearcoat: 0.6, bumpMap: sp, bumpScale: 0.6 });
    }
    case "wool": {
      const m = new THREE.MeshPhysicalMaterial({ ...base, roughness: 0.78, sheen: 0.45, sheenRoughness: 0.7, sheenColor: c.clone().offsetHSL(0, 0, 0.18), bumpMap: weave(140), bumpScale: 0.35 });
      return withPattern(m, opts.pattern);
    }
    case "linen":
      return withPattern(new THREE.MeshPhysicalMaterial({ ...base, roughness: 0.9, sheen: 0.25, bumpMap: tweedBump(), bumpScale: 0.5 }), opts.pattern);
    case "tweed":
      return withPattern(new THREE.MeshPhysicalMaterial({ ...base, roughness: 0.95, sheen: 0.3, bumpMap: tweedBump(), bumpScale: 1.4 }), opts.pattern);
    case "cotton":
    default:
      return new THREE.MeshPhysicalMaterial({ ...base, roughness: 0.7, sheen: 0.3, bumpMap: weave(150), bumpScale: 0.2 });
  }
}

/** Light pattern lines on top of a suit color, via the emissive channel so they read on dark cloth. */
function withPattern(m: THREE.MeshPhysicalMaterial, pattern?: string) {
  if (!pattern || pattern === "solid") return m;
  const lum = m.color.r * 0.3 + m.color.g * 0.59 + m.color.b * 0.11;
  m.emissiveMap = stripeMask(pattern);
  m.emissive = lum < 0.35 ? new THREE.Color(0.32, 0.32, 0.34) : new THREE.Color(0.06, 0.06, 0.07);
  if (lum >= 0.35) m.color.multiplyScalar(0.92);
  return m;
}

export function metalMaterial(hex: string, rough = 0.25) {
  return new THREE.MeshStandardMaterial({ color: hex, metalness: 1, roughness: rough });
}
export function pearlMaterial() {
  return new THREE.MeshPhysicalMaterial({ color: "#F6F1E7", roughness: 0.25, clearcoat: 1, sheen: 0.8, sheenColor: new THREE.Color("#f5d9e6"), iridescence: 0.6 });
}
export function gemMaterial() {
  return new THREE.MeshPhysicalMaterial({ color: "#ffffff", metalness: 0, roughness: 0.02, transmission: 0.9, thickness: 0.01, ior: 2.2, clearcoat: 1 });
}
