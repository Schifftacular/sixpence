// Procedural textures for the studio, drawn on canvases so nothing is downloaded and every asset is ours.
import * as THREE from "three";

const cache = new Map<string, THREE.Texture>();

function make(key: string, size: number, draw: (g: CanvasRenderingContext2D, s: number) => void, color = true, repeat = 1) {
  const hit = cache.get(key);
  if (hit) return hit;
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d")!;
  draw(g, size);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  t.anisotropy = 4;
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  cache.set(key, t);
  return t;
}

// Deterministic noise so textures look the same on every visit.
function rng(seed: number) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

/** Grey bump map of a plain weave. UVs are in meters; one tile is 2.5 cm. */
export function weaveBump() {
  return make("weave", 128, (g, s) => {
    const r = rng(7);
    g.fillStyle = "#808080";
    g.fillRect(0, 0, s, s);
    const n = 16, w = s / n;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const over = (i + j) % 2 === 0;
      const v = over ? 150 + r() * 30 : 95 + r() * 25;
      g.fillStyle = `rgb(${v},${v},${v})`;
      if (over) g.fillRect(i * w, j * w + 1, w, w - 2);
      else g.fillRect(i * w + 1, j * w, w - 2, w);
    }
  }, false, 40);
}

/** Sequin field: bright discs on a dark ground, used as a roughness/metal sparkle map. */
export function sequinMap() {
  return make("sequin", 256, (g, s) => {
    const r = rng(11);
    g.fillStyle = "#555";
    g.fillRect(0, 0, s, s);
    const step = s / 24;
    for (let y = 0; y < 24; y++) for (let x = 0; x < 24; x++) {
      const v = 120 + Math.floor(r() * 135);
      g.fillStyle = `rgb(${v},${v},${v})`;
      g.beginPath();
      g.arc(x * step + (y % 2) * step / 2, y * step, step * 0.46, 0, Math.PI * 2);
      g.fill();
    }
  }, true, 60);
}

/** Wood grain, tinted at draw time by `base`. */
export function woodMap(base = "#8A5A36", key = "wood") {
  return make(`${key}:${base}`, 512, (g, s) => {
    const r = rng(3);
    g.fillStyle = base;
    g.fillRect(0, 0, s, s);
    for (let i = 0; i < 140; i++) {
      const y = r() * s, a = 0.04 + r() * 0.1;
      g.strokeStyle = r() > 0.5 ? `rgba(0,0,0,${a})` : `rgba(255,240,220,${a * 0.7})`;
      g.lineWidth = 1 + r() * 3;
      g.beginPath();
      g.moveTo(0, y);
      for (let x = 0; x <= s; x += 32) g.lineTo(x, y + Math.sin(x / 60 + i) * 4 + (r() - 0.5) * 2);
      g.stroke();
    }
  }, true, 1);
}

export function parquetMap() {
  return make("parquet", 512, (g, s) => {
    const r = rng(5);
    const tile = s / 8;
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
      const l = 30 + r() * 12;
      g.fillStyle = `hsl(28, 40%, ${l}%)`;
      g.fillRect(x * tile, y * tile, tile, tile);
      g.strokeStyle = "rgba(40,20,5,0.25)";
      const vertical = (x + y) % 2 === 0;
      for (let k = 1; k < 4; k++) {
        g.beginPath();
        if (vertical) { g.moveTo(x * tile + (k * tile) / 4, y * tile); g.lineTo(x * tile + (k * tile) / 4, (y + 1) * tile); }
        else { g.moveTo(x * tile, y * tile + (k * tile) / 4); g.lineTo((x + 1) * tile, y * tile + (k * tile) / 4); }
        g.stroke();
      }
      g.strokeRect(x * tile, y * tile, tile, tile);
    }
  }, true, 12);
}

export function plankMap() {
  return make("planks", 512, (g, s) => {
    const r = rng(9);
    const h = s / 8;
    for (let i = 0; i < 8; i++) {
      g.fillStyle = `hsl(26, 35%, ${30 + r() * 10}%)`;
      g.fillRect(0, i * h, s, h);
      g.fillStyle = "rgba(20,10,0,0.45)";
      g.fillRect(0, i * h, s, 2);
      const cut = r() * s;
      g.fillRect(cut, i * h, 2, h);
      for (let k = 0; k < 10; k++) {
        g.strokeStyle = `rgba(0,0,0,${0.05 + r() * 0.08})`;
        const y = i * h + r() * h;
        g.beginPath(); g.moveTo(0, y); g.lineTo(s, y + (r() - 0.5) * 4); g.stroke();
      }
    }
  }, true, 10);
}

export function grassMap() {
  return make("grass", 256, (g, s) => {
    const r = rng(13);
    g.fillStyle = "#4C6B3A";
    g.fillRect(0, 0, s, s);
    for (let i = 0; i < 4000; i++) {
      g.fillStyle = `hsl(${85 + r() * 25}, ${35 + r() * 20}%, ${22 + r() * 22}%)`;
      g.fillRect(r() * s, r() * s, 1, 2 + r() * 3);
    }
  }, true, 30);
}

export function concreteMap() {
  return make("concrete", 256, (g, s) => {
    const r = rng(17);
    g.fillStyle = "#8D8B87";
    g.fillRect(0, 0, s, s);
    for (let i = 0; i < 3000; i++) {
      const v = 110 + r() * 60;
      g.fillStyle = `rgba(${v},${v},${v - 4},0.25)`;
      g.fillRect(r() * s, r() * s, 2, 2);
    }
  }, true, 8);
}

export function brickMap() {
  return make("brick", 512, (g, s) => {
    const r = rng(19);
    g.fillStyle = "#cfc6bb";
    g.fillRect(0, 0, s, s);
    const bh = s / 16, bw = s / 4;
    for (let y = 0; y < 16; y++) for (let x = -1; x < 5; x++) {
      g.fillStyle = `hsl(${10 + r() * 10}, ${38 + r() * 15}%, ${30 + r() * 12}%)`;
      g.fillRect(x * bw + (y % 2) * (bw / 2) + 2, y * bh + 2, bw - 4, bh - 4);
    }
  }, true, 1);
}
