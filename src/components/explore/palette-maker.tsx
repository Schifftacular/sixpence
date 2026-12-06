"use client";
import { ImagePlus } from "lucide-react";
import Link from "next/link";
import { useRef, useState } from "react";
import { savePalette } from "@/actions/wedding";
import { HeartButton } from "@/components/hearts/hearts";
import { paletteKey } from "@/lib/hearts";
import { FormError, useAction } from "@/components/ui/sheet";
import { extractPalette, paletteQuery } from "@/lib/explore/color";

type P = { name: string; colors: string[] };

// Palette maker (Explore > Tools): start from one of ours, tweak any swatch, or pull colors from a photo
// on your phone (read in the browser, never uploaded). Saving makes it "your palette".
export function PaletteMaker({ weddingId, readOnly, starters, current }: { weddingId: string; readOnly: boolean; starters: (P & { key: string })[]; current: P | null }) {
  const [p, setP] = useState<P>(current ?? { name: starters[0].name, colors: starters[0].colors });
  const [saved, setSaved] = useState<P | null>(current);
  const [photoNote, setPhotoNote] = useState<string | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const { run, pending, error } = useAction(savePalette);
  const dirty = JSON.stringify(p) !== JSON.stringify(saved);

  const fromPhoto = (f: File) => {
    const url = URL.createObjectURL(f);
    const img = new Image();
    img.onload = () => {
      const c = document.createElement("canvas");
      const scale = Math.min(1, 120 / Math.max(img.naturalWidth, img.naturalHeight));
      c.width = Math.max(1, Math.round(img.naturalWidth * scale));
      c.height = Math.max(1, Math.round(img.naturalHeight * scale));
      const ctx = c.getContext("2d");
      if (!ctx) return;
      ctx.drawImage(img, 0, 0, c.width, c.height);
      const colors = extractPalette(ctx.getImageData(0, 0, c.width, c.height).data, 5);
      URL.revokeObjectURL(url);
      if (colors.length < 2) { setPhotoNote("That photo didn't have enough different colors. Try another."); return; }
      setP({ name: "From our photo", colors });
      setPhotoNote("Colors pulled from your photo. The photo stayed on your phone.");
    };
    img.onerror = () => setPhotoNote("That file couldn't be read as a photo.");
    img.src = url;
  };

  const [cloth, napkin, flowerA, flowerB, accent] = [p.colors[0], p.colors[1] ?? p.colors[0], p.colors[2] ?? p.colors[0], p.colors[3] ?? p.colors[1], p.colors[4] ?? p.colors[2]];

  return (
    <div className="flex flex-col gap-6">
      {/* Live preview: a little table in your colors */}
      <section className="card overflow-hidden">
        <svg viewBox="0 0 320 150" className="block w-full" role="img" aria-label={`A table set in ${p.name}`}>
          <rect width="320" height="150" fill="var(--bg)" />
          <ellipse cx="160" cy="92" rx="132" ry="40" fill={cloth} stroke="rgba(0,0,0,.08)" />
          <path d="M28 92 Q28 140 160 142 Q292 140 292 92" fill={cloth} opacity=".85" />
          {[-90, -45, 0, 45, 90].map((x, i) => (
            <g key={x} transform={`translate(${160 + x * 1.15} ${i % 2 ? 100 : 82})`}>
              <ellipse rx="13" ry="5" fill="#fff" stroke="rgba(0,0,0,.08)" />
              <path d="M-4 -2 l8 0 l-2 6 l-4 0 z" fill={napkin} />
            </g>
          ))}
          <g transform="translate(160 90)">
            <rect x="-6" y="-6" width="12" height="16" rx="3" fill={accent} opacity=".9" />
            {[[-14, -12, flowerA], [0, -20, flowerB], [14, -12, flowerA], [-7, -26, accent], [7, -26, flowerB]].map(([x, y, c], i) => (
              <circle key={i} cx={x as number} cy={y as number} r="10" fill={c as string} stroke="rgba(0,0,0,.06)" />
            ))}
          </g>
        </svg>
        <div className="flex">{p.colors.map((c, i) => <span key={i} className="h-3 flex-1" style={{ background: c }} />)}</div>
      </section>

      {/* Tweak */}
      <section className="card card-pad flex flex-col gap-3">
        <label className="label" htmlFor="pal-name">Name it</label>
        <input id="pal-name" className="input" maxLength={60} value={p.name} onChange={(e) => setP({ ...p, name: e.target.value })} />
        <p className="label mt-1">Tap a color to change it</p>
        <div className="flex gap-2">
          {p.colors.map((c, i) => (
            <label key={i} className="relative flex flex-1 flex-col items-center gap-1">
              <span className="block h-12 w-full rounded-sm border border-border" style={{ background: c }} />
              <span className="money text-[0.6875rem] text-text-muted">{c.toUpperCase()}</span>
              <input type="color" value={c} aria-label={`Color ${i + 1}`} className="absolute inset-0 h-12 w-full cursor-pointer opacity-0"
                onChange={(e) => setP({ ...p, colors: p.colors.map((x, j) => (j === i ? e.target.value : x)) })} />
            </label>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className="btn btn-secondary btn-sm inline-flex items-center gap-1.5" onClick={() => file.current?.click()}>
            <ImagePlus size={16} aria-hidden /> Pull colors from a photo
          </button>
          <input ref={file} type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && fromPhoto(e.target.files[0])} />
          <Link href={`/w/${weddingId}/explore/ideas?q=${encodeURIComponent(paletteQuery(p.colors))}&label=${encodeURIComponent(p.name)}`} className="btn btn-quiet">See ideas in these colors</Link>
        </div>
        {photoNote ? <p className="text-sm text-text-muted">{photoNote}</p> : null}
        {!readOnly ? (
          <div className="flex flex-wrap items-center gap-3 border-t border-border pt-3">
            <button type="button" className="btn btn-primary" disabled={pending || !dirty || !p.name.trim()} onClick={() => run({ weddingId, palette: p }, () => setSaved(p))}>
              {saved && !dirty ? "This is your palette" : "Make this our palette"}
            </button>
            {saved ? <button type="button" className="btn btn-quiet" disabled={pending} onClick={() => run({ weddingId, palette: null }, () => setSaved(null))}>Clear</button> : null}
            <HeartButton item={{ kind: "note", title: `Palette: ${p.name.trim() || "Our colors"}`.slice(0, 200), note: p.colors.join("  "), matchKey: paletteKey(p.colors), payload: { type: "palette", colors: p.colors } }} />
            <span className="text-sm text-text-muted">Your palette shapes the photos in Explore.</span>
          </div>
        ) : null}
        <FormError error={error} />
      </section>

      {/* Starters */}
      <section>
        <h2 className="h-section mb-2">Start from one of ours</h2>
        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {starters.map((s) => (
            <li key={s.key}>
              <button type="button" onClick={() => setP({ name: s.name, colors: s.colors })} className={`card card-link w-full overflow-hidden text-left ${p.name === s.name ? "ring-2 ring-primary" : ""}`}>
                <span className="flex">{s.colors.map((c) => <span key={c} className="h-8 flex-1" style={{ background: c }} />)}</span>
                <span className="block px-3 py-2 text-sm">{s.name}</span>
              </button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
