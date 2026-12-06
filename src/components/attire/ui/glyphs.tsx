"use client";
// Option-card art. Each card draws the look *with that option applied*, from the same measurements
// the 3D engine uses, so a card always previews what you'll get.
import { useMemo } from "react";
import { person, type Gown, type Suit } from "@/lib/attire/model";
import { Body } from "../engine/body";
import { flare, hemHeight, necklineTop, waistSeam } from "../engine/gown";

const S = 58; // svg units per meter
const TOP = 1.5;
const X = (x: number) => 32 + x * S;
const Y = (y: number) => 4 + (TOP - y) * S;

let gownBody: Body | null = null;
let suitBody: Body | null = null;
const bodyFor = (kind: "gown" | "suit") => {
  if (kind === "gown") return (gownBody ??= new Body(person({ curve: 0.7 }), "relaxed"));
  return (suitBody ??= new Body(person({ curve: 0.05, build: 0.15 }), "relaxed"));
};

const shade = (hex: string, k: number) => {
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k)));
  return `rgb(${f((n >> 16) & 255)},${f((n >> 8) & 255)},${f(n & 255)})`;
};
const light = (hex: string) => { const n = parseInt(hex.slice(1), 16); return ((n >> 16) & 255) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11 > 200; };

/** Front view of a gown, drawn from the gown's own rules. */
export function DressGlyph({ g, bridal = true, size = 64 }: { g: Gown; bridal?: boolean; size?: number }) {
  const d = useMemo(() => {
    const b = bodyFor("gown");
    const yW = waistSeam(b, g.waist);
    const hem = hemHeight(b, g.length);
    // Bodice top edge across the front, left to right.
    const top: [number, number][] = [];
    for (let k = 0; k <= 40; k++) {
      const th = -Math.PI / 2 + (k / 40) * Math.PI;
      const y = necklineTop(g, b, Math.abs(th));
      const r = b.ring(y);
      top.push([X(Math.sin(th) * (r.a + 0.004)), Y(y)]);
    }
    // Sides of the bodice down to the seam, then the skirt.
    const side = (sd: number) => {
      const pts: [number, number][] = [];
      const y0 = necklineTop(g, b, Math.PI / 2);
      for (let k = 0; k <= 10; k++) {
        const y = y0 + (yW - y0) * (k / 10);
        pts.push([X(sd * (b.ring(y).a + 0.005)), Y(y)]);
      }
      for (let k = 1; k <= 24; k++) {
        const t = k / 24;
        const y = yW + (hem - yW) * t;
        const ft = (yW - y) / yW;
        const hull = y >= b.crotchY ? b.ring(y).a : b.hull(y).a;
        pts.push([X(sd * (hull + 0.01 + flare(g, ft, 0))), Y(y)]);
      }
      return pts;
    };
    const right = side(1), left = side(-1).reverse();
    const path = [
      `M${top[0][0]},${top[0][1]}`,
      ...top.slice(1).map((p) => `L${p[0]},${p[1]}`),
      ...right.map((p) => `L${p[0]},${p[1]}`),
      `Q${X(0)},${Y(hem) + 2.5} ${left[0][0]},${left[0][1]}`,
      ...left.slice(1).map((p) => `L${p[0]},${p[1]}`),
      "Z",
    ].join(" ");
    // Arms (skin), for context.
    const arm = (sd: number) => `M${X(sd * 0.15)},${Y(b.shoulderY - 0.01)} Q${X(sd * 0.2)},${Y(b.waistY + 0.05)} ${X(sd * 0.19)},${Y(b.hipY - 0.06)}`;
    const sleeve = (sd: number) => {
      if (g.sleeves === "none") return null;
      const end = g.sleeves === "cap" ? 0.06 : g.sleeves === "puff" ? 0.11 : 0.42;
      const y1 = b.shoulderY - 0.01, y2 = y1 - end;
      const w = g.sleeves === "puff" ? 3.6 : g.sleeves === "bishop" ? 3.2 : 2.4;
      return `M${X(sd * 0.145)},${Y(y1)} L${X(sd * 0.195) + sd * w * 0.3},${Y(y2)} L${X(sd * 0.195) - sd * w},${Y(y2 + 0.01)} Z`;
    };
    const train = g.length === "floor" && g.train > 0.05 ? `M${X(-0.12)},${Y(hem)} Q${X(0.4 + g.train * 0.2)},${Y(hem) + 1} ${X(0.42 + g.train * 0.25)},${Y(hem) - 1} Q${X(0.3)},${Y(hem) - 5} ${X(0.12)},${Y(hem) - 6}` : null;
    const veilEnd = g.veil === "elbow" ? b.waistY : g.veil === "fingertip" ? b.hipY - 0.12 : g.veil === "mantilla" ? b.hipY - 0.2 : g.veil === "cathedral" ? 0 : null;
    const veil = bridal && veilEnd != null ? `M${X(-0.05)},${Y(b.headY + 0.08)} Q${X(-0.3)},${Y(b.shoulderY)} ${X(-0.28)},${Y(veilEnd)} L${X(0.28)},${Y(veilEnd)} Q${X(0.3)},${Y(b.shoulderY)} ${X(0.05)},${Y(b.headY + 0.08)} Z` : null;
    return { path, arm, sleeve, train, veil, head: { cx: X(0), cy: Y(b.headY), r: 0.09 * S }, neck: Y(b.neckBaseY), yW: Y(yW) };
  }, [g, bridal]);
  const fill = g.color;
  const stroke = light(fill) ? "#B9AA96" : shade(fill, -0.35);
  return (
    <svg viewBox="0 0 64 100" width={size} height={size * 1.56} aria-hidden className="block">
      {d.veil && <path d={d.veil} fill="#ffffff" opacity={0.55} stroke="#d9d2c6" strokeWidth={0.4} />}
      <circle cx={d.head.cx} cy={d.head.cy} r={d.head.r} fill="#E8C6A8" />
      <rect x={d.head.cx - 2.4} y={d.head.cy + d.head.r - 1} width={4.8} height={d.neck - d.head.cy - d.head.r + 2} fill="#E8C6A8" />
      <path d={d.arm(-1)} stroke="#E8C6A8" strokeWidth={4} fill="none" strokeLinecap="round" />
      <path d={d.arm(1)} stroke="#E8C6A8" strokeWidth={4} fill="none" strokeLinecap="round" />
      <path d={`M${X(-0.16)},${d.neck + 4} L${X(0.16)},${d.neck + 4} L${X(0.13)},${d.neck + 16} L${X(-0.13)},${d.neck + 16} Z`} fill="#E8C6A8" />
      {d.train && <path d={d.train} fill={fill} stroke={stroke} strokeWidth={0.6} />}
      <path d={d.path} fill={fill} stroke={stroke} strokeWidth={0.7} strokeLinejoin="round" />
      {g.overlay === "lace" && <path d={d.path} fill="url(#lace)" opacity={0.5} />}
      {g.overlay === "beaded" && <path d={d.path} fill="url(#beads)" opacity={0.7} />}
      {[-1, 1].map((sd) => { const p = d.sleeve(sd); return p ? <path key={sd} d={p} fill={fill} opacity={g.sleeves === "bishop" ? 0.55 : 1} stroke={stroke} strokeWidth={0.5} /> : null; })}
      {g.sash !== "none" && <rect x={20} y={d.yW - 1.4} width={24} height={2.8} rx={1} fill={g.sash === "jeweled" ? "#D9C08A" : g.sashColor} />}
      <defs>
        <pattern id="lace" width="5" height="5" patternUnits="userSpaceOnUse"><circle cx="2.5" cy="2.5" r="1.4" fill="none" stroke="#fff" strokeWidth="0.5" /></pattern>
        <pattern id="beads" width="3" height="3" patternUnits="userSpaceOnUse"><circle cx="1.5" cy="1.5" r="0.45" fill="#fff" /></pattern>
      </defs>
    </svg>
  );
}

/** Front view of a suit: jacket, lapels, shirt, neckwear, trousers, shoes. */
export function SuitGlyph({ s, size = 64 }: { s: Suit; size?: number }) {
  const b = bodyFor("suit");
  const jacket = s.color;
  const trousers = s.trousers ?? (s.style === "dinner" ? "#16171A" : s.color);
  const facing = s.facing ? (s.style === "dinner" ? s.color : "#0E0E10") : jacket;
  const stroke = light(jacket) ? "#9b927f" : shade(jacket, -0.45);
  const sh = Y(b.shoulderY), hem = Y(b.crotchY - 0.04), neck = Y(b.neckBaseY), btn = Y(s.buttons === "double" ? b.waistY : b.waistY + 0.01);
  const vTop = neck + 1.5;
  const lw = 3 + s.lapelWidth * 2.6;
  const lapel = (sd: number) => {
    const bx = X(0), nx = X(sd * 0.05);
    if (s.lapel === "shawl") return `M${bx},${btn} Q${X(sd * 0.1)},${(btn + vTop) / 2} ${nx},${vTop} L${nx + sd * 2},${vTop - 1} Q${X(sd * 0.1) + sd * lw * 1.4},${(btn + vTop) / 2} ${bx + sd * 1},${btn + 1} Z`;
    const tipY = vTop + 9;
    const tip = s.lapel === "peak" ? `L${nx + sd * (lw + 4)},${tipY - 4} L${nx + sd * (lw - 1)},${tipY + 1}` : `L${nx + sd * (lw + 1.5)},${tipY} L${nx + sd * (lw - 1)},${tipY - 2.5}`;
    return `M${bx},${btn} L${nx},${vTop} L${nx + sd * 3},${vTop - 1} ${tip} L${X(sd * 0.055) + sd * lw},${tipY + 4} Q${X(sd * 0.04) + sd * lw},${(btn + tipY) / 2} ${bx + sd},${btn + 1} Z`;
  };
  const tie = s.neckwear === "tie" || s.neckwear === "skinny"
    ? <path d={`M${X(-0.01)},${neck + 1} L${X(0.01)},${neck + 1} L${X(s.neckwear === "skinny" ? 0.018 : 0.028)},${Y(b.waistY) - 3} L${X(0)},${Y(b.waistY) - 1} L${X(s.neckwear === "skinny" ? -0.018 : -0.028)},${Y(b.waistY) - 3} Z`} fill={s.neckColor} />
    : s.neckwear === "bow" ? <path d={`M${X(-0.06)},${neck - 0.5} L${X(0)},${neck + 1.4} L${X(0.06)},${neck - 0.5} L${X(0.06)},${neck + 3.4} L${X(0)},${neck + 1.6} L${X(-0.06)},${neck + 3.4} Z`} fill={s.neckColor} />
      : s.neckwear === "cravat" ? <ellipse cx={X(0)} cy={neck + 5} rx={3} ry={5} fill={s.neckColor} /> : null;
  return (
    <svg viewBox="0 0 64 100" width={size} height={size * 1.56} aria-hidden className="block">
      <circle cx={X(0)} cy={Y(b.headY)} r={0.09 * S} fill="#E2B896" />
      {/* Trousers */}
      <path d={`M${X(-0.17)},${hem - 4} L${X(-0.13)},${Y(0.05)} L${X(-0.03)},${Y(0.05)} L${X(0)},${Y(b.crotchY)} L${X(0.03)},${Y(0.05)} L${X(0.13)},${Y(0.05)} L${X(0.17)},${hem - 4} Z`} fill={trousers} stroke={shade(trousers, -0.4)} strokeWidth={0.5} />
      {s.break === "cropped" && <><rect x={X(-0.13)} y={Y(0.07)} width={6} height={2.6} fill={s.socks} /><rect x={X(0.03)} y={Y(0.07)} width={6} height={2.6} fill={s.socks} /></>}
      <ellipse cx={X(-0.08)} cy={Y(0.02)} rx={5} ry={2} fill={s.shoeColor} />
      <ellipse cx={X(0.08)} cy={Y(0.02)} rx={5} ry={2} fill={s.shoeColor} />
      {/* Jacket */}
      <path d={`M${X(-0.06)},${neck} L${X(-0.22)},${sh + 2} L${X(-0.23)},${Y(b.hipY)} L${X(-0.2)},${hem} L${X(0.2)},${hem} L${X(0.23)},${Y(b.hipY)} L${X(0.22)},${sh + 2} L${X(0.06)},${neck} Z`} fill={jacket} stroke={stroke} strokeWidth={0.6} />
      <path d={`M${X(-0.235)},${sh + 3} L${X(-0.27)},${Y(b.hipY - 0.04)} L${X(-0.22)},${Y(b.hipY - 0.04)} Z M${X(0.235)},${sh + 3} L${X(0.27)},${Y(b.hipY - 0.04)} L${X(0.22)},${Y(b.hipY - 0.04)} Z`} fill={jacket} stroke={stroke} strokeWidth={0.5} />
      {/* Shirt and vest in the V */}
      <path d={`M${X(-0.05)},${vTop} L${X(0.05)},${vTop} L${X(0)},${btn} Z`} fill={s.shirt} />
      {s.vest === "vest" && <path d={`M${X(-0.045)},${vTop + 9} L${X(0)},${vTop + 13} L${X(0.045)},${vTop + 9} L${X(0.03)},${btn} L${X(-0.03)},${btn} Z`} fill={s.vestColor ?? jacket} />}
      {s.vest === "cummerbund" && <rect x={X(-0.03)} y={btn - 3} width={0.06 * S} height={3} fill={s.vestColor ?? s.neckColor} />}
      {tie}
      <path d={lapel(-1)} fill={facing} stroke={stroke} strokeWidth={0.4} />
      <path d={lapel(1)} fill={facing} stroke={stroke} strokeWidth={0.4} />
      {s.buttons === "double"
        ? [0, 1, 2].flatMap((r) => [-1, 1].map((sd) => <circle key={`${r}${sd}`} cx={X(sd * 0.05)} cy={btn + r * 4 - 2} r={0.9} fill="#222" />))
        : <><circle cx={X(0)} cy={btn + 1.5} r={0.9} fill="#222" />{s.buttons === "two" && <circle cx={X(0)} cy={btn + 7} r={0.9} fill="#222" />}</>}
      {s.square !== "none" && <path d={`M${X(0.09)},${Y(b.bustY + 0.03)} L${X(0.15)},${Y(b.bustY + 0.03)} L${X(0.14)},${Y(b.bustY + 0.06)} L${X(0.1)},${Y(b.bustY + 0.06)} Z`} fill={s.squareColor} />}
      {s.bout !== "none" && <circle cx={X(0.12)} cy={vTop + 9} r={1.8} fill={s.bout === "billy" ? "#E4B83A" : s.bout === "sprig" ? "#7E9470" : s.boutColor} />}
    </svg>
  );
}

/** Little face portrait for party member chips: skin and hair. */
export function Portrait({ skin, hair, size = 36, ring }: { skin: string; hair: string; size?: number; ring?: string }) {
  return (
    <svg viewBox="0 0 40 40" width={size} height={size} aria-hidden className="block rounded-full" style={{ boxShadow: ring ? `0 0 0 2px ${ring}` : undefined }}>
      <rect width="40" height="40" fill="#F1EAE0" />
      <ellipse cx="20" cy="24" rx="10" ry="12" fill={skin} />
      <path d="M9 22 Q10 9 20 9 Q30 9 31 22 Q27 14 20 14 Q13 14 9 22 Z" fill={hair} />
      <rect x="10" y="34" width="20" height="8" rx="4" fill={skin} />
    </svg>
  );
}
