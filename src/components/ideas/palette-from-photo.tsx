"use client";
import { useState } from "react";
import { extractPalette } from "@/lib/explore/color";

// Pulls five colors out of a saved photo, in the browser. Works when the image host allows
// cross-origin reads (Unsplash, Pexels, Commons do); otherwise says so quietly.
export function PaletteFromPhoto({ src }: { src: string }) {
  const [colors, setColors] = useState<string[] | null>(null);
  const [failed, setFailed] = useState(false);
  const run = () => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      try {
        const c = document.createElement("canvas");
        const scale = Math.min(1, 80 / Math.max(img.naturalWidth, img.naturalHeight));
        c.width = Math.max(1, Math.round(img.naturalWidth * scale));
        c.height = Math.max(1, Math.round(img.naturalHeight * scale));
        const ctx = c.getContext("2d");
        if (!ctx) throw new Error("no canvas");
        ctx.drawImage(img, 0, 0, c.width, c.height);
        setColors(extractPalette(ctx.getImageData(0, 0, c.width, c.height).data, 5));
      } catch {
        setFailed(true);
      }
    };
    img.onerror = () => setFailed(true);
    img.src = src;
  };
  if (failed) return <p className="px-3 pb-2 text-[11px] text-text-muted">Colors aren&apos;t available for this photo.</p>;
  if (!colors) return <button type="button" onClick={run} className="px-3 pb-2 text-left text-[11px] text-primary hover:underline">Get colors from this photo</button>;
  return (
    <div className="flex gap-1 px-3 pb-2" aria-label="Colors in this photo">
      {colors.map((c) => <span key={c} title={c} className="size-6 rounded-full border border-border" style={{ background: c }} />)}
    </div>
  );
}
