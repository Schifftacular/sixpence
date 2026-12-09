"use client";
import "maplibre-gl/dist/maplibre-gl.css";
import { useEffect, useRef, useState } from "react";

export type MapPoint = { id: string; n: number; name: string; lat: number; lng: number; dist: string; href: string };

// Free vector map: MapLibre GL with OpenFreeMap tiles (no key, no tracking). Only our own listings are
// plotted here; Google's results and ratings never go on a non-Google map.
const STYLE = "https://tiles.openfreemap.org/styles/positron";

/**
 * The map beside the list. Pins carry the row numbers; pointing at a row lifts its pin, and pointing at
 * a pin lights its row, so the two read as one thing.
 */
export function DirectoryMap({ points, home, homeLabel, listId, small = false }: { points: MapPoint[]; home: { lat: number; lng: number }; homeLabel: string; listId: string; small?: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const markers = useRef(new Map<string, HTMLElement>());
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let map: import("maplibre-gl").Map | null = null;
    let cancelled = false;
    (async () => {
      const ml = await import("maplibre-gl");
      if (cancelled || !box.current) return;
      try {
        map = new ml.Map({ container: box.current, style: STYLE, center: [home.lng, home.lat], zoom: 10, attributionControl: { compact: true }, cooperativeGestures: true });
      } catch {
        setFailed(true);
        return;
      }
      map.addControl(new ml.NavigationControl({ showCompass: false }), "top-right");
      map.on("error", (e) => { if ((e.error as { status?: number })?.status) setFailed(true); });

      const homeEl = document.createElement("div");
      homeEl.className = "map-home";
      homeEl.setAttribute("role", "img");
      homeEl.setAttribute("aria-label", homeLabel);
      homeEl.title = homeLabel;
      new ml.Marker({ element: homeEl }).setLngLat([home.lng, home.lat]).addTo(map);

      const bounds = new ml.LngLatBounds([home.lng, home.lat], [home.lng, home.lat]);
      markers.current.clear();
      for (const p of points) {
        const el = document.createElement("a");
        el.className = "map-pin num";
        el.href = p.href;
        el.textContent = String(p.n);
        el.title = `${p.name} · ${p.dist}`;
        el.setAttribute("aria-label", `${p.n}. ${p.name}, ${p.dist}`);
        el.addEventListener("mouseenter", () => light(p.id, true));
        el.addEventListener("mouseleave", () => light(p.id, false));
        new ml.Marker({ element: el }).setLngLat([p.lng, p.lat]).addTo(map);
        markers.current.set(p.id, el);
        bounds.extend([p.lng, p.lat]);
      }
      if (points.length) map.fitBounds(bounds, { padding: 48, maxZoom: 13, duration: 0 });
    })();

    function light(id: string, on: boolean) {
      document.getElementById(listId)?.querySelector(`[data-place="${CSS.escape(id)}"]`)?.classList.toggle("dir-row-lit", on);
    }
    return () => { cancelled = true; map?.remove(); };
  }, [points, home.lat, home.lng, homeLabel, listId]);

  // Pointing at a row lifts its pin.
  useEffect(() => {
    const list = document.getElementById(listId);
    if (!list) return;
    const pin = (e: Event, on: boolean) => {
      const row = (e.target as HTMLElement).closest<HTMLElement>("[data-place]");
      if (row) markers.current.get(row.dataset.place!)?.classList.toggle("map-pin-lit", on);
    };
    const over = (e: Event) => pin(e, true);
    const out = (e: Event) => pin(e, false);
    list.addEventListener("mouseover", over);
    list.addEventListener("mouseout", out);
    list.addEventListener("focusin", over);
    list.addEventListener("focusout", out);
    return () => {
      list.removeEventListener("mouseover", over);
      list.removeEventListener("mouseout", out);
      list.removeEventListener("focusin", over);
      list.removeEventListener("focusout", out);
    };
  }, [listId]);

  return (
    <figure className={`card dir-map relative overflow-hidden ${small ? "dir-map-small" : ""}`}>
      <div ref={box} className="absolute inset-0" />
      {failed && (
        <figcaption className="absolute inset-0 grid place-items-center p-6 text-center text-sm text-text-muted">
          The map couldn&apos;t load right now. The list still has every distance.
        </figcaption>
      )}
    </figure>
  );
}
