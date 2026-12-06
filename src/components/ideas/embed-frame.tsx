"use client";
import { useEffect, useRef } from "react";
import { parseEmbed } from "@/lib/explore/feeds/embeds";

// Shows a pasted post the way its platform serves it. Pinterest boards need Pinterest's own
// widget script; everything else is the platform's official embed iframe.
export function EmbedFrame({ url, title }: { url: string; title: string }) {
  const e = parseEmbed(url);
  const ref = useRef<HTMLDivElement>(null);
  const isBoard = !("error" in e) && e.provider === "pinterest-board";

  useEffect(() => {
    if (!isBoard) return;
    const w = window as unknown as { PinUtils?: { build: () => void } };
    if (w.PinUtils) { w.PinUtils.build(); return; }
    if (!document.querySelector("script[data-pinit]")) {
      const s = document.createElement("script");
      s.src = "https://assets.pinterest.com/js/pinit.js";
      s.async = true;
      s.defer = true;
      s.dataset.pinit = "1";
      s.dataset.pinBuild = "doBuild";
      document.body.appendChild(s);
    }
  }, [isBoard]);

  if ("error" in e) return <a href={url} target="_blank" rel="noopener noreferrer" className="block p-4 text-sm text-primary hover:underline">{title}</a>;
  if (isBoard) {
    return (
      <div ref={ref} className="p-2">
        <a data-pin-do="embedBoard" data-pin-board-width="400" data-pin-scale-height="240" data-pin-scale-width="80" href={e.url}>{title}</a>
      </div>
    );
  }
  const h = e.aspect === "video" ? "aspect-video" : e.aspect === "square" ? "aspect-square" : "h-[560px]";
  return (
    <iframe
      src={e.src!}
      title={title}
      className={`block w-full border-0 ${h}`}
      loading="lazy"
      allow="encrypted-media; picture-in-picture; fullscreen"
      referrerPolicy="strict-origin-when-cross-origin"
      sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-presentation"
    />
  );
}
