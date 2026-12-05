"use client";
// Reception Table Studio. The table is the menu: tap the thing you want to change and only its choices appear.
// One mode switch decides reach: All (every table and seat) or Just this one (the table or chair you tapped).
import { ArrowLeft, Camera, Redo2, Undo2, Users, X } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  STEPS, applyStyle, baseStyle, commit, initialDesign, overrideCount, parseDesign, redo, resetAll, resetTable, resizeTable,
  seatStyle, snapToRental, startHistory, stepReady, tableStyle, undo,
  type Design, type History, type Mode, type Selection, type StepKey, type TableStyle,
} from "@/lib/studio/design";
import { LINEN_TABS, LinensPanel, SubTabs, TABLE_TABS, TablePanel, VenuePanel, planChip, type PanelApi } from "./panels";
import { HOTSPOT_STEP, StudioScene, type HandleKey, type HotspotKey, type ScreenPoint } from "./scene";

type Props = { weddingId: string; guestEstimate: number | null; closeHref: string };

const STEP_COPY: Record<StepKey, { title: string; hint: string }> = {
  venue: { title: "Where is it?", hint: "Pick a room. The light changes with it." },
  table: { title: "Tables and seating", hint: "Guests, shape and size move together, so the math always works." },
  linens: { title: "Linens", hint: "Start from a look, then change any piece." },
  setting: { title: "Place setting", hint: "Flatware, plates, glasses and paper." },
  centerpieces: { title: "Centerpieces", hint: "Flowers, height and fullness." },
  lighting: { title: "Lighting", hint: "Candles, overhead light and glow." },
  reveal: { title: "The reveal", hint: "House lights down, candles lit, a guest's-eye photo." },
};
const COMING: Partial<Record<StepKey, string>> = {
  setting: "Whole-setting looks (Classic Gold, Modern Black, Garden Rattan and more), one metal linked across flatware, charger and glass rims, then glaze, glasses and paper.",
  centerpieces: "Low or tall florals, garlands, bud vases and blossom trees, with palettes that match your linens and a warning when a tall piece blocks conversation.",
  lighting: "Mood recipes like Candlelit Classic and Garden Glow, overhead light, candles on the table, flame color and flicker.",
  reveal: "The lights dim, the candles light and the camera sweeps to a guest's seat. Then a photo, saved versions to compare and the shopping list.",
};
const HOTSPOT_LABEL: Record<HotspotKey, string> = {
  room: "Venue", chair: "Chairs and seating", cloth: "Linens", setting: "Place setting", centerpiece: "Centerpiece", candle: "Lighting",
};

/** Phone: the tray covers the bottom. Desktop: the panel covers the right. */
function applyInsets(scene: StudioScene | null, tray: HTMLElement, open: boolean) {
  if (!scene) return;
  const r = tray.getBoundingClientRect();
  if (window.matchMedia("(min-width: 1024px)").matches) scene.setInsets(0, r.width + 12);
  else scene.setInsets(open ? r.height : 56, 0);
}

const storeKey = (id: string) => `sixpence.studio.${id}`;
function readDraft(id: string): { design: Design; visited: StepKey[] | null } | null {
  try {
    const raw = JSON.parse(localStorage.getItem(storeKey(id)) ?? "null");
    const design = parseDesign(raw?.design);
    return design ? { design, visited: Array.isArray(raw.visited) ? raw.visited : null } : null;
  } catch {
    return null; // a bad draft just means a fresh start
  }
}

export function TableStudio({ weddingId, guestEstimate, closeHref }: Props) {
  const hostRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<StudioScene | null>(null);
  const hotspotRefs = useRef<Partial<Record<HotspotKey | HandleKey, HTMLElement | null>>>({});
  const lastKey = useRef<string | undefined>(undefined);

  // Start from the draft saved on this device, else the styled default. (Client only: see studio-loader.)
  const [saved] = useState(() => readDraft(weddingId));
  const [history, setHistory] = useState<History>(() => startHistory(saved?.design ?? initialDesign(guestEstimate)));
  const [step, setStep] = useState<StepKey>("venue");
  const [visited, setVisited] = useState<StepKey[]>(() => saved?.visited ?? ["venue"]);
  const [sub, setSub] = useState<Record<string, string>>({ table: "guests", linens: "look" });
  const [mode, setMode] = useState<Mode>("all");
  const [sel, setSel] = useState<Selection>({ table: 0, seat: null });
  const [orbiting, setOrbiting] = useState(false);
  const [noGl, setNoGl] = useState(() => !StudioScene.supported());
  const [trayOpen, setTrayOpen] = useState(true);
  const [toast, setToast] = useState<string | null>(null);

  const design = history.present;
  const historyRef = useRef(history);
  const trayRef = useRef<HTMLElement>(null);
  const trayOpenRef = useRef(trayOpen);
  useEffect(() => {
    trayOpenRef.current = trayOpen;
    const t = trayRef.current;
    if (t) applyInsets(sceneRef.current, t, trayOpen);
  }, [trayOpen]);

  // Autosave, always on.
  useEffect(() => {
    const t = setTimeout(() => {
      try { localStorage.setItem(storeKey(weddingId), JSON.stringify({ design, visited })); } catch { /* storage full or blocked */ }
    }, 400);
    return () => clearTimeout(t);
  }, [design, visited, weddingId]);

  // The scene.
  useEffect(() => {
    if (!hostRef.current || noGl) return;
    let scene: StudioScene;
    try {
      scene = new StudioScene(hostRef.current, { onOrbit: setOrbiting });
    } catch {
      requestAnimationFrame(() => setNoGl(true));
      return;
    }
    sceneRef.current = scene;
    scene.onProject = (pts) => {
      for (const [k, el] of Object.entries(hotspotRefs.current)) {
        const p = pts[k as HotspotKey | HandleKey] as ScreenPoint | undefined;
        if (!el || !p) continue;
        el.style.transform = `translate(${p.x}px, ${p.y}px) translate(-50%, -50%)`;
        el.style.visibility = p.visible ? "visible" : "hidden";
      }
    };
    const tray = trayRef.current;
    const ro = tray ? new ResizeObserver(() => applyInsets(scene, tray, trayOpenRef.current)) : null;
    if (tray) ro!.observe(tray);
    scene.setDesign(historyRef.current.present);
    scene.jumpTo("venue");
    return () => { ro?.disconnect(); scene.dispose(); sceneRef.current = null; };
  }, [noGl]);

  useEffect(() => { historyRef.current = history; sceneRef.current?.setDesign(history.present); }, [history]);
  useEffect(() => { sceneRef.current?.setSelection(mode === "one" ? sel : null); }, [mode, sel, design]);

  // ---------- Changes ----------

  const change = useCallback((next: Design, coalesce?: string) => {
    setHistory((h) => commit(h, next, coalesce, lastKey.current));
    lastKey.current = coalesce;
  }, []);

  const setStyle = useCallback<PanelApi["setStyle"]>((patch, coalesce, opts) => {
    setHistory((h) => {
      let next = applyStyle(h.present, patch, mode, sel);
      if (mode === "all" && (opts?.lock || opts?.clearLocks)) {
        const locked = opts.clearLocks ? { layerColor: false, napkinColor: false } : { ...next.linens.locked };
        opts.lock?.forEach((k) => { locked[k] = true; });
        next = { ...next, linens: { ...next.linens, locked } };
      }
      return commit(h, next, coalesce, lastKey.current);
    });
    lastKey.current = coalesce;
    navigator.vibrate?.(6);
  }, [mode, sel]);

  const doUndo = useCallback(() => { lastKey.current = undefined; setHistory(undo); }, []);
  const doRedo = useCallback(() => { lastKey.current = undefined; setHistory(redo); }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") { e.preventDefault(); if (e.shiftKey) doRedo(); else doUndo(); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [doUndo, doRedo]);

  const flash = (msg: string) => { setToast(msg); setTimeout(() => setToast(null), 2200); };

  // ---------- Navigation ----------

  const goStep = useCallback((k: StepKey, from?: HotspotKey) => {
    setStep(k);
    setTrayOpen(true);
    setVisited((v) => (v.includes(k) ? v : [...v, k]));
    sceneRef.current?.flyTo(from ?? k);
  }, []);
  const onHotspot = (e: React.MouseEvent<HTMLButtonElement>) => {
    const k = e.currentTarget.dataset.hotspot as HotspotKey;
    goStep(HOTSPOT_STEP[k], k);
  };
  const order = STEPS.map((s) => s.key);
  const nextStep = order[order.indexOf(step) + 1];
  const look = useCallback((w: "cloth" | "chair" | "room" | "table" | "linens") => sceneRef.current?.flyTo(w), []);

  // Taps on the scene pick a table or chair in Just this one mode.
  const down = useRef<{ x: number; y: number; t: number } | null>(null);
  const onPointerDown = (e: React.PointerEvent) => { down.current = { x: e.clientX, y: e.clientY, t: performance.now() }; };
  const onPointerUp = (e: React.PointerEvent) => {
    const d = down.current;
    down.current = null;
    if (!d || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 6 || performance.now() - d.t > 450) return;
    if (mode !== "one") return;
    const hit = sceneRef.current?.pick(e.clientX, e.clientY);
    if (!hit) return;
    setSel(hit);
    navigator.vibrate?.(8);
    if (hit.seat !== null && step !== "table" && step !== "linens") goStep("table", "chair");
  };

  // ---------- Drag handles ----------

  const dragging = useRef<HandleKey | null>(null);
  const onHandleDown = (k: HandleKey) => (e: React.PointerEvent) => {
    e.stopPropagation();
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    dragging.current = k;
    lastKey.current = undefined;
    sceneRef.current?.stopAutoRotate();
  };
  const onHandleMove = (e: React.PointerEvent) => {
    const k = dragging.current, s = sceneRef.current;
    if (!k || !s) return;
    if (k === "size") {
      const len = s.pointerToLength(e.clientX, e.clientY);
      if (len == null) return;
      const p = snapToRental(design.table.shape, len);
      if (p.length !== design.table.length || !!p.seatEnds !== design.table.seatEnds) {
        change(resizeTable({ ...design, table: { ...design.table, seatsByHand: false } }, p), "drag-size");
        navigator.vibrate?.(8);
      }
    } else {
      const r = s.pointerToHem(e.clientX, e.clientY);
      if (r == null) return;
      const drop = r < 0.42 ? "floor" : r < 0.9 ? "lap" : "bare";
      if (drop !== shown.drop) { setStyle({ drop }, "drag-hem"); }
    }
  };
  const onHandleUp = () => { dragging.current = null; lastKey.current = undefined; };

  // ---------- Derived ----------

  const shown: TableStyle =
    mode === "all" ? baseStyle(design)
    : sel.seat === null ? tableStyle(design, sel.table)
    : { ...tableStyle(design, sel.table), ...seatStyle(design, sel.table, sel.seat) };
  const chip = planChip(design);
  const counts = overrideCount(design);
  const styleStep = step === "linens" || (step === "table" && sub.table === "chairs");
  const api: PanelApi = {
    design, style: shown, change, setStyle, look,
    sub: sub[step] ?? "", setSub: (s) => setSub((x) => ({ ...x, [step]: s })),
    fromEstimate: !!guestEstimate && design.table.guests === guestEstimate,
  };

  const saveImage = () => {
    const s = sceneRef.current;
    if (!s) return;
    const a = document.createElement("a");
    a.href = s.snapshot();
    a.download = "table-design.jpg";
    a.click();
    flash("Picture saved");
  };

  const fade = orbiting ? "opacity-25 pointer-events-none" : "opacity-100";
  const hotspotKeys: HotspotKey[] = ["room", "chair", "cloth", "setting", "centerpiece", "candle"];

  return (
    <div className="fixed inset-0 z-50 overflow-hidden bg-[#1E2430] text-text" onPointerMove={onHandleMove} onPointerUp={onHandleUp}>
      <div ref={hostRef} className="absolute inset-0" onPointerDown={onPointerDown} onPointerUp={onPointerUp} aria-label="3D table preview. Drag to look around." role="img" />

      {noGl && (
        <div className="absolute inset-x-0 top-24 mx-auto max-w-sm px-6 text-center text-sm text-white/80">
          The 3D preview can&apos;t start on this device, but every choice below still works and is saved.
        </div>
      )}

      {/* Hotspots on the scene. Filled once you've visited that step. */}
      {!noGl && hotspotKeys.map((k) => {
        const target = HOTSPOT_STEP[k];
        const ready = stepReady(target);
        const done = visited.includes(target);
        const active = step === target;
        return (
          <button key={k} type="button" ref={(el) => { hotspotRefs.current[k] = el; }}
            data-hotspot={k} onClick={onHotspot}
            className={`group absolute top-0 left-0 grid size-11 place-items-center transition-opacity ${fade}`}
            style={{ visibility: "hidden" }} aria-label={`${HOTSPOT_LABEL[k]}${ready ? "" : " (coming next)"}`}>
            <span className={`block rounded-full border-2 border-white shadow-[0_0_0_4px_rgba(30,36,48,0.25)] transition ${active ? "size-5 bg-[var(--color-brass)]" : done && ready ? "size-4 bg-white" : "size-4 bg-white/10"} ${ready ? "" : "opacity-60"} ${!done && ready ? "motion-safe:animate-pulse" : ""}`} />
            <span className="pointer-events-none absolute top-full mt-0.5 rounded-pill bg-black/55 px-2 py-0.5 text-[11px] whitespace-nowrap text-white opacity-0 transition group-hover:opacity-100 group-focus-visible:opacity-100">
              {HOTSPOT_LABEL[k]}{ready ? "" : " · soon"}
            </span>
          </button>
        );
      })}

      {/* Drag handles: size on the table edge, hem on the cloth. */}
      {!noGl && (["size", "hem"] as HandleKey[]).map((k) => {
        const on = (k === "size" && step === "table" && sub.table === "size") || (k === "hem" && step === "linens" && sub.linens === "cloth");
        return (
          <button key={k} type="button" ref={(el) => { hotspotRefs.current[k] = el; }}
            onPointerDown={onHandleDown(k)}
            className={`absolute top-0 left-0 grid size-11 cursor-grab touch-none place-items-center active:cursor-grabbing ${on ? "" : "hidden"} ${fade}`}
            style={{ visibility: "hidden" }} aria-label={k === "size" ? "Drag to resize the table" : "Drag to change the cloth length"}>
            <span className={`grid size-7 place-items-center rounded-full border-2 border-white bg-[var(--color-brass)] text-[10px] font-semibold text-white shadow-lg ${k === "size" ? "cursor-ew-resize" : "cursor-ns-resize"}`}>
              {k === "size" ? "↔" : "↕"}
            </span>
          </button>
        );
      })}

      {/* Top: close, step rail, undo. */}
      <div className={`absolute inset-x-0 top-0 flex items-center gap-2 px-3 pt-[max(env(safe-area-inset-top),12px)] transition-opacity ${fade}`}>
        <Link href={closeHref} className="grid size-10 shrink-0 place-items-center rounded-full bg-black/35 text-white backdrop-blur hover:bg-black/50" aria-label="Close the studio">
          <X size={20} />
        </Link>
        <nav aria-label="Steps" className="mx-auto flex min-w-0 items-center gap-1 rounded-pill bg-black/35 px-2 py-1.5 backdrop-blur">
          {STEPS.map((s, i) => {
            const ready = stepReady(s.key);
            const done = visited.includes(s.key);
            return (
              <button key={s.key} type="button" onClick={() => goStep(s.key)} aria-current={step === s.key ? "step" : undefined}
                title={ready ? s.label : `${s.label} (coming next)`}
                className="group flex items-center gap-1.5 rounded-pill px-1.5 py-1 text-xs text-white/80 aria-[current=step]:bg-white/15 aria-[current=step]:text-white">
                <span className={`grid size-2.5 place-items-center rounded-full border border-white/80 ${done ? "bg-white" : ""} ${ready ? "" : "border-dashed opacity-50"}`} />
                <span className={`${step === s.key ? "inline" : "hidden"} md:inline`}>{s.label}</span>
                <span className="sr-only">{`Step ${i + 1} of ${STEPS.length}`}</span>
              </button>
            );
          })}
        </nav>
        <div className="flex shrink-0 gap-1">
          <button type="button" onClick={doUndo} disabled={!history.past.length} className="grid size-10 place-items-center rounded-full bg-black/35 text-white backdrop-blur disabled:opacity-40" aria-label="Undo"><Undo2 size={18} /></button>
          <button type="button" onClick={doRedo} disabled={!history.future.length} className="hidden size-10 place-items-center rounded-full bg-black/35 text-white backdrop-blur disabled:opacity-40 sm:grid" aria-label="Redo"><Redo2 size={18} /></button>
        </div>
      </div>

      {/* Pinned seating chip. */}
      <div className={`absolute inset-x-0 top-[calc(max(env(safe-area-inset-top),12px)+52px)] flex justify-center transition-opacity ${fade}`}>
        <button type="button" onClick={() => { setSub((x) => ({ ...x, table: "guests" })); goStep("table"); }}
          className="flex items-center gap-1.5 rounded-pill bg-black/35 px-3 py-1 text-xs text-white backdrop-blur">
          <Users size={13} /> {chip.text}
          {chip.comfort.warn && <span className="ml-1 rounded-pill bg-[var(--color-brass)] px-1.5 text-[10px] font-semibold text-[#1E2430]">Tight</span>}
        </button>
      </div>

      {toast && <div role="status" className="absolute top-28 left-1/2 -translate-x-1/2 rounded-pill bg-white px-3 py-1.5 text-sm text-[#1E2430] shadow-lg">{toast}</div>}

      {/* Bottom tray. */}
      <section ref={trayRef} aria-label={STEP_COPY[step].title}
        className={`absolute inset-x-0 bottom-0 mx-auto max-w-2xl transition-[opacity,transform] duration-300 lg:inset-x-auto lg:top-[72px] lg:right-3 lg:bottom-3 lg:w-[400px] lg:max-w-none lg:translate-y-0 ${fade} ${trayOpen ? "translate-y-0" : "translate-y-[calc(100%-56px)]"}`}>
        <div className="max-h-[56dvh] overflow-y-auto rounded-t-[22px] bg-bg px-4 pt-2 pb-[max(env(safe-area-inset-bottom),16px)] shadow-[0_-8px_30px_rgba(0,0,0,0.25)] sm:mb-3 sm:rounded-[22px] lg:mb-0 lg:h-full lg:max-h-none lg:pt-4">
          <button type="button" onClick={() => setTrayOpen(!trayOpen)} className="mx-auto mb-2 block h-1.5 w-10 rounded-full bg-border lg:hidden" aria-label={trayOpen ? "Lower the tray" : "Raise the tray"} />
          <div className="mb-3 flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="font-display text-xl leading-tight text-text">{STEP_COPY[step].title}</h2>
              <p className="text-sm text-text-muted">{STEP_COPY[step].hint}</p>
            </div>
            {!noGl && <button type="button" onClick={saveImage} className="btn btn-secondary btn-sm shrink-0" aria-label="Save a picture of this view"><Camera size={16} /> <span className="hidden sm:inline">Picture</span></button>}
          </div>

          {styleStep && (
            <ModeBar mode={mode} setMode={(m) => { setMode(m); if (m === "one") setSel((s) => ({ ...s })); }} sel={sel} counts={counts}
              onResetTable={() => change(resetTable(design, sel.table))} onResetAll={() => change(resetAll(design))} />
          )}

          {step === "table" && <div className="mb-3"><SubTabs tabs={TABLE_TABS} value={sub.table} onChange={(k) => { api.setSub(k); if (k === "chairs") look("chair"); }} /></div>}
          {step === "linens" && <div className="mb-3"><SubTabs tabs={LINEN_TABS} value={sub.linens} onChange={api.setSub} /></div>}

          {step === "venue" && <VenuePanel {...api} />}
          {step === "table" && <TablePanel {...api} />}
          {step === "linens" && <LinensPanel {...api} />}
          {!stepReady(step) && (
            <div className="rounded-md border border-dashed border-border bg-surface p-4">
              <p className="eyebrow mb-1">Coming next</p>
              <p className="text-sm text-text">{COMING[step]}</p>
              <p className="mt-2 text-sm text-text-muted">For now the table keeps a styled default, so it&apos;s never bare.</p>
            </div>
          )}

          <div className="mt-4 flex items-center justify-between gap-2">
            {order.indexOf(step) > 0 ? (
              <button type="button" className="btn btn-quiet" onClick={() => goStep(order[order.indexOf(step) - 1])}><ArrowLeft size={16} /> Back</button>
            ) : <span />}
            {nextStep && (
              <button type="button" className={stepReady(nextStep) ? "btn btn-primary" : "btn btn-secondary"} onClick={() => goStep(nextStep)}>
                {stepReady(step) ? `Next: ${STEPS.find((s) => s.key === nextStep)!.label}` : "Peek at the next step"}
              </button>
            )}
          </div>
          <p className="mt-3 text-center text-[11px] text-text-muted">Saved on this device as you go. Nothing here changes your plan or budget.</p>
        </div>
      </section>
    </div>
  );
}

function ModeBar({ mode, setMode, sel, counts, onResetTable, onResetAll }: {
  mode: Mode; setMode: (m: Mode) => void; sel: Selection; counts: { tables: number; seats: number };
  onResetTable: () => void; onResetAll: () => void;
}) {
  const what = sel.seat === null ? `Table ${sel.table + 1}` : `Table ${sel.table + 1}, seat ${sel.seat + 1}`;
  const changed = counts.tables + counts.seats;
  return (
    <div className="mb-3 flex flex-col gap-2">
      <div role="radiogroup" aria-label="What your changes apply to" className="grid grid-cols-2 rounded-pill border border-border bg-surface p-1 text-sm font-medium">
        {(["all", "one"] as Mode[]).map((m) => (
          <button key={m} type="button" role="radio" aria-checked={mode === m} onClick={() => setMode(m)}
            className="rounded-pill px-3 py-2 text-text-muted transition aria-checked:bg-primary aria-checked:text-on-primary">
            {m === "all" ? "Every table" : "Just this one"}
          </button>
        ))}
      </div>
      <p className="text-xs text-text-muted">
        {mode === "all"
          ? changed ? `Changes here go everywhere. ${changed} one-off ${changed === 1 ? "change keeps" : "changes keep"} their own look unless you change the same thing.` : "Changes here go on every table and chair."
          : <>Changing <span className="font-medium text-text">{what}</span>. Tap any table or chair to pick another.</>}
        {mode === "one" && <button type="button" className="ml-1 text-primary underline-offset-2 hover:underline" onClick={onResetTable}>Match the rest</button>}
        {mode === "all" && changed > 0 && <button type="button" className="ml-1 text-primary underline-offset-2 hover:underline" onClick={onResetAll}>Make them all match</button>}
      </p>
    </div>
  );
}
