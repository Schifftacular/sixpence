"use client";
// Reception Table Studio. The table is the menu: tap the thing you want to change and only its choices appear.
// One mode switch decides reach: All (every table and seat) or Just this one (the table or chair you tapped).
import { ArrowLeft, Camera, Copy, FlipHorizontal2, Redo2, Repeat2, RotateCw, Trash2, Undo2, Unlink, Users, X } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  CP_HEIGHT, RECIPES, STEPS, applyStyle, baseStyle, commit, initialDesign, overrideCount, parseDesign, redo, resetAll, resetTable, resizeTable,
  seatStyle, snapToRental, startHistory, stepReady, suggestGlaze, tableStyle, undo,
  type Design, type History, type ItemKind, type Mode, type Selection, type StepKey, type TableStyle,
} from "@/lib/studio/design";
import {
  applyRepeat, clampToTable, defaultPattern, deleteItem, duplicateItem, itemAt, itemsPatch, kindInfo, mirrorItem, moveItem, placeItem, reflow, repeatPositions,
  rotateItem, unlinkItem, type Axis, type Pattern,
} from "@/lib/studio/items";
import { WHOLE_LOOKS, applyRecipe, applyWholeLook, recipeForVenue, surpriseLook } from "@/lib/studio/looks";
import type { SavedDesign } from "@/actions/studio";
import { stableJson, type ServerDraft } from "@/lib/studio-sync/resolve";
import { bootDraft, useStudioDraft, type DraftSource } from "@/lib/studio-sync/use-studio-draft";
import { LINEN_TABS, LinensPanel, SubTabs, TABLE_TABS, TablePanel, VenuePanel, planChip, type PanelApi } from "./panels";
import { CP_TABS, CenterpiecePanel, LIGHT_TABS, LightingPanel, SETTING_TABS, SettingPanel } from "./panels2";
import { HOTSPOT_STEP, StudioScene, type HandleKey, type HotspotKey, type ScreenPoint } from "./scene";
import { PhotoSheet, RevealPanel, SavedSheet, ShoppingSheet, StartPanel, type SheetKey } from "./sheets";
import { capture } from "@/lib/analytics/client";

type Props = {
  weddingId: string; guestEstimate: number | null; closeHref: string; saved: SavedDesign[]; canSave: boolean;
  /** The wedding's working draft (shared by both partners), and whether drafts can be kept on the wedding. */
  draft: ServerDraft | null; draftsReady: boolean; canEdit: boolean;
};

const STEP_COPY: Record<StepKey, { title: string; hint: string }> = {
  venue: { title: "Where is it?", hint: "Pick a room. The light changes with it." },
  table: { title: "Tables and seating", hint: "Guests, shape and size move together, so the math always works." },
  linens: { title: "Linens", hint: "Start from a look, then change any piece." },
  setting: { title: "Place setting", hint: "Start from a look. One metal runs through it all." },
  centerpieces: { title: "Centerpieces", hint: "Type first, then flowers, colors and fullness." },
  lighting: { title: "Lighting", hint: "Pick a mood, then change any light." },
  reveal: { title: "The reveal", hint: "House lights down, candles lit. Then a photo, a saved version or your list." },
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
/** A stored draft ({design, visited}), from this device or the wedding. */
function readPayload(raw: unknown): { design: Design; visited: StepKey[] | null } | null {
  try {
    const r = raw as { design?: unknown; visited?: unknown } | null;
    const parsed = parseDesign(r?.design);
    const design = parsed ? reflow(parsed) : null;
    return design ? { design, visited: Array.isArray(r!.visited) ? (r!.visited as StepKey[]) : null } : null;
  } catch {
    return null; // a bad draft just means a fresh start
  }
}
const designJson = (raw: unknown) => { const p = readPayload(raw); return p ? stableJson(p.design) : null; };
const sameDesign = (a: unknown, b: unknown) => { const x = designJson(a); return x !== null && x === designJson(b); };

const onTable = (t: Design["table"], x: number, z: number) =>
  t.shape === "round" ? Math.hypot(x, z) <= t.length / 2 : Math.abs(x) <= t.length / 2 && Math.abs(z) <= t.width / 2;
/** What the studio opens on the first time: a fully dressed Candlelit Classic table. */
const firstDesign = (guestEstimate: number | null) => applyWholeLook(initialDesign(guestEstimate), WHOLE_LOOKS[0]);

export function TableStudio({ weddingId, guestEstimate, closeHref, saved: savedInitial, canSave, draft, draftsReady, canEdit }: Props) {
  const hostRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<StudioScene | null>(null);
  const hotspotRefs = useRef<Partial<Record<HotspotKey | HandleKey, HTMLElement | null>>>({});
  const lastKey = useRef<string | undefined>(undefined);

  // Start from the wedding's draft (or this device's, carried over), else the styled default. (Client only: see studio-loader.)
  const [source] = useState<DraftSource>(() => ({ weddingId, studio: "table", storageKey: storeKey(weddingId), server: draft, serverReady: draftsReady, canEdit, same: sameDesign }));
  const [boot] = useState(() => bootDraft(source));
  const [saved] = useState(() => readPayload(boot.initial));
  const [history, setHistory] = useState<History>(() => startHistory(saved?.design ?? firstDesign(guestEstimate)));
  // First visit: the start screen with whole looks. Returning: straight to the last design.
  const [started, setStarted] = useState(() => !!saved);
  const [lookKey, setLookKey] = useState<string | null>("candlelit");
  const [arm, setArm] = useState<ItemKind | null>(null);
  const [itemSel, setItemSel] = useState<string | null>(null);
  const [repeat, setRepeat] = useState<{ pattern: Pattern; n: number } | null>(null);
  const [mirrorLines, setMirrorLines] = useState<Axis[]>([]);
  const [dragPos, setDragPos] = useState<{ x: number; z: number } | null>(null);
  const [heightDrag, setHeightDrag] = useState(false);
  const [revealing, setRevealing] = useState(false);
  const [sheet, setSheet] = useState<SheetKey | null>(null);
  const [wipe, setWipe] = useState<{ before: string; after: string; at: number } | null>(null);
  const [savedList, setSavedList] = useState(savedInitial);
  const [step, setStep] = useState<StepKey>("venue");
  const [visited, setVisited] = useState<StepKey[]>(() => saved?.visited ?? ["venue"]);
  const [sub, setSub] = useState<Record<string, string>>({ table: "guests", linens: "look", setting: "look", centerpieces: "type", lighting: "mood" });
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
    scene.jumpTo("hero");
    return () => { ro?.disconnect(); scene.dispose(); sceneRef.current = null; };
  }, [noGl]);

  useEffect(() => { historyRef.current = history; sceneRef.current?.setDesign(history.present); }, [history]);
  useEffect(() => { sceneRef.current?.setSelection(mode === "one" ? sel : null); }, [mode, sel, design]);

  // ---------- Changes ----------

  const change = useCallback((next: Design, coalesce?: string) => {
    // reflow keeps the arranged centerpieces and lights in step with the table and its style.
    setHistory((h) => commit(h, reflow(next), coalesce, lastKey.current));
    lastKey.current = coalesce;
  }, []);

  const setStyle = useCallback<PanelApi["setStyle"]>((patch, coalesce, opts) => {
    setHistory((h) => {
      const cur = h.present;
      let p = patch;
      // The plate glaze follows the linen for contrast until one is picked by hand.
      if (mode === "all" && ("cloth" in p || "drop" in p) && !("glaze" in p) && !cur.linens.locked.glaze)
        p = { ...p, glaze: suggestGlaze(p.cloth ?? cur.linens.cloth, (p.drop ?? cur.linens.drop) === "bare") };
      let next = applyStyle(cur, p, mode, sel);
      if (mode === "all" && (opts?.lock || opts?.clearLocks)) {
        const locked = opts.clearLocks ? { ...next.linens.locked, layerColor: false, napkinColor: false } : { ...next.linens.locked };
        opts.lock?.forEach((k) => { locked[k] = true; });
        next = { ...next, linens: { ...next.linens, locked } };
      }
      if (opts?.lightLock) next = { ...next, lighting: { ...next.lighting, locked: { ...next.lighting.locked, ...Object.fromEntries(opts.lightLock.map((k) => [k, true])) } } };
      return commit(h, reflow(next), coalesce, lastKey.current);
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

  // Autosave, always on: this device right away, the wedding a moment later, and a partner's changes picked up.
  const payload = useMemo(() => (started ? { design, visited } : null), [started, design, visited]);
  const sync = useStudioDraft(source, boot, payload, (data) => {
    const p = readPayload(data);
    if (!p) return;
    lastKey.current = undefined;
    setHistory((h) => commit(h, p.design));
    if (p.visited) setVisited(p.visited);
    setStarted(true);
    flash("Updated with the latest changes");
  }, () => flash("Saved on this device. It will be shared once you're back online."));
  const takeOffer = () => {
    const p = readPayload(sync.offer);
    sync.dismissOffer();
    if (!p) return;
    lastKey.current = undefined;
    setHistory((h) => commit(h, p.design)); // undo goes back to the shared one
    flash("Opened the version from this device. Undo to go back.");
  };

  // ---------- Navigation ----------

  const startReveal = useCallback(() => {
    const s = sceneRef.current;
    setRevealing(true);
    s?.setAids(null);
    s?.setDim(Math.min(historyRef.current.present.venue.houseLights, 0.24));
    if (s) s.playReveal(6000, () => setRevealing(false));
    else setRevealing(false);
  }, []);
  const goStep = useCallback((k: StepKey, from?: HotspotKey) => {
    const s = sceneRef.current;
    setStep(k);
    setTrayOpen(true);
    setSheet(null);
    setArm(null);
    setItemSel(null);
    setRepeat(null);
    setMirrorLines([]);
    setVisited((v) => (v.includes(k) ? v : [...v, k]));
    capture("studio.step_opened", { studio: "table", step: k, via: from ? "hotspot" : "nav" });
    if (k === "reveal") { startReveal(); return; }
    s?.stopReveal();
    s?.setDim(null);
    setRevealing(false);
    // The first time at Lighting, the room drops to evening with the venue's own mood already lit.
    const d = historyRef.current.present;
    if (k === "lighting" && d.lighting.recipe === null) {
      const r = recipeForVenue(d.venue.key);
      setHistory((h) => commit(h, applyRecipe(h.present, r)));
      setToast(`Lights down: ${r.name}`);
      setTimeout(() => setToast(null), 2200);
    }
    s?.flyTo(from ?? k);
  }, [startReveal]);
  const onHotspot = (e: React.MouseEvent<HTMLButtonElement>) => {
    const k = e.currentTarget.dataset.hotspot as HotspotKey;
    goStep(HOTSPOT_STEP[k], k);
  };
  const order = STEPS.map((s) => s.key);
  const nextStep = order[order.indexOf(step) + 1];
  const look = useCallback<PanelApi["look"]>((w) => { sceneRef.current?.flyTo(w); }, []);

  // ---------- Taps and drags on the scene ----------
  // Just this one: a tap picks a table or chair. Placing: a touch that starts on a piece moves it;
  // a touch on cloth or empty space looks around; a tap on the table places the armed item.
  const down = useRef<{ x: number; y: number; t: number } | null>(null);
  const drag = useRef<{ id: string; x: number; y: number; moved: boolean; pos: { x: number; z: number } | null; press: ReturnType<typeof setTimeout> | null } | null>(null);
  const onPointerDownCapture = (e: React.PointerEvent) => {
    const s = sceneRef.current;
    if (!arranging || !s || !e.isPrimary) return;
    const pt = s.pointerToTable(e.clientX, e.clientY);
    const hit = pt && itemAt(shown.items, pt.x, pt.z);
    if (!hit) return;
    s.setOrbit(false);
    s.stopAutoRotate();
    const id = hit.id;
    // Long-press a linked copy to unlink it and move it alone.
    const press = hit.link ? setTimeout(() => {
      if (!drag.current || drag.current.moved) return;
      setStyle(itemsPatch(unlinkItem(shown.items, id)));
      flash("Unlinked. It moves alone now.");
      navigator.vibrate?.(14);
    }, 600) : null;
    drag.current = { id, x: e.clientX, y: e.clientY, moved: false, pos: null, press };
  };
  const onPointerDown = (e: React.PointerEvent) => { down.current = { x: e.clientX, y: e.clientY, t: e.timeStamp }; };
  const onPointerUp = (e: React.PointerEvent) => {
    const d = down.current;
    down.current = null;
    if (drag.current) return; // the root handler finishes a drag
    if (!d || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 6 || e.timeStamp - d.t > 450) return;
    const s = sceneRef.current;
    if (arranging && s) {
      const pt = s.pointerToTable(e.clientX, e.clientY);
      if (pt && onTable(design.table, pt.x, pt.z)) {
        if (arm) {
          const r = placeItem(design.table, shown.items, arm, pt.x, pt.z);
          setStyle(itemsPatch(r.items));
          navigator.vibrate?.(8);
        } else { setItemSel(null); setRepeat(null); setMirrorLines([]); }
        return;
      }
    }
    if (mode !== "one") return;
    const hit = s?.pick(e.clientX, e.clientY);
    if (!hit) return;
    setSel(arranging ? { table: hit.table, seat: null } : hit);
    setItemSel(null);
    navigator.vibrate?.(8);
    if (hit.seat !== null && !arranging && step !== "table" && step !== "linens" && step !== "setting") goStep("table", "chair");
  };
  const endDrag = () => {
    const g = drag.current;
    if (!g) return false;
    drag.current = null;
    if (g.press) clearTimeout(g.press);
    sceneRef.current?.setOrbit(true);
    setDragPos(null);
    const it = shown.items.find((i) => i.id === g.id);
    if (it && g.moved && g.pos) { setStyle(itemsPatch(moveItem(design.table, shown.items, g.id, g.pos.x, g.pos.z), it)); navigator.vibrate?.(8); }
    setItemSel(g.id);
    setArm(null);
    setRepeat(null);
    return true;
  };

  // ---------- Drag handles ----------

  const dragging = useRef<HandleKey | null>(null);
  const onHandleDown = (k: HandleKey) => (e: React.PointerEvent) => {
    e.stopPropagation();
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    dragging.current = k;
    if (k === "height") setHeightDrag(true);
    lastKey.current = undefined;
    sceneRef.current?.stopAutoRotate();
  };
  const onHandleMove = (e: React.PointerEvent) => {
    const k = dragging.current, s = sceneRef.current;
    const g = drag.current;
    if (g && s) {
      if (!g.moved && Math.hypot(e.clientX - g.x, e.clientY - g.y) > 5) g.moved = true;
      const pt = g.moved ? s.pointerToTable(e.clientX, e.clientY) : null;
      if (pt) { g.pos = clampToTable(design.table, Math.abs(pt.x) < 1.2 ? 0 : pt.x, Math.abs(pt.z) < 1.2 ? 0 : pt.z); setDragPos(g.pos); }
      return;
    }
    if (!k || !s) return;
    if (k === "height") {
      const y = s.pointerToHeight(e.clientX, e.clientY);
      if (y == null) return;
      const h = Math.round(Math.max(CP_HEIGHT.min, Math.min(CP_HEIGHT.max, y - (shown.items.some((i) => i.kind === "tall") ? 6 : 10))));
      if (h !== shown.cpHeight) setStyle({ cpHeight: h }, "drag-height");
      return;
    }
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
  const onHandleUp = () => { endDrag(); dragging.current = null; lastKey.current = undefined; setHeightDrag(false); };

  // ---------- Derived ----------

  const shown: TableStyle =
    mode === "all" ? baseStyle(design)
    : sel.seat === null ? tableStyle(design, sel.table)
    : { ...tableStyle(design, sel.table), ...seatStyle(design, sel.table, sel.seat) };
  const chip = planChip(design);
  const counts = overrideCount(design);
  const styleStep = step === "linens" || (step === "table" && sub.table === "chairs") || step === "setting" || step === "centerpieces"
    || (step === "lighting" && sub.lighting !== "mood" && sub.lighting !== "overhead");
  const arranging = started && !revealing && !sheet && (step === "centerpieces" || step === "lighting") && sub[step] === "arrange";
  const selItem = arranging ? shown.items.find((i) => i.id === itemSel) ?? null : null;
  const tallOnTable = shown.items.some((i) => i.kind === "tall" || i.kind === "tree");

  // What the placement tool draws on the table.
  useEffect(() => {
    const s = sceneRef.current;
    if (!s) return;
    if (!arranging) { s.setAids(heightDrag ? { eyeLine: true } : null); return; }
    const r = selItem ? kindInfo(selItem.kind).r : 3;
    s.setAids({
      marker: dragPos ? { ...dragPos, r } : selItem ? { x: selItem.x, z: selItem.z, r } : null,
      ghosts: repeat && selItem ? repeatPositions(design.table, selItem, repeat.pattern, repeat.n).map((p) => ({ ...p, r })) : [],
      lines: dragPos ? ["across", "along"] : mirrorLines,
    });
  }, [arranging, selItem, dragPos, repeat, mirrorLines, design, heightDrag, mode, sel]);

  const editItems = (items: ReturnType<typeof rotateItem>) => { if (selItem) setStyle(itemsPatch(items, selItem)); };
  const onRotate = () => { if (selItem) editItems(rotateItem(shown.items, selItem.id)); };
  const onDuplicate = () => { if (!selItem) return; const r = duplicateItem(design.table, shown.items, selItem.id); setStyle(itemsPatch(r.items)); setItemSel(r.id); };
  const onRepeat = () => setRepeat({ pattern: defaultPattern(design.table), n: 5 });
  const onUnlink = () => { if (!selItem) return; setStyle(itemsPatch(unlinkItem(shown.items, selItem.id))); flash("Unlinked. It moves alone now."); };
  const onDelete = () => { if (!selItem) return; editItems(deleteItem(shown.items, selItem.id)); setItemSel(null); setMirrorLines([]); };
  const doMirror = () => {
    if (!selItem) return;
    const axis: Axis | undefined = (["across", "along"] as Axis[]).find((a) => !mirrorLines.includes(a));
    if (!axis) { setMirrorLines([]); return; }
    editItems(mirrorItem(shown.items, selItem.id, axis));
    setMirrorLines([...mirrorLines, axis]);
  };
  const api: PanelApi = {
    design, style: shown, change, setStyle, look, mode,
    place: { arm, setArm, sel: itemSel, setSel: setItemSel },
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
    capture("studio.picture_saved", { studio: "table" });
    flash("Picture saved");
  };

  const shoot = (d: Design) => sceneRef.current?.snapshotOf(d) ?? "";
  const openDesign = (d: Design, name: string) => { change(d); flash(`Showing ${name}. Undo brings yours back.`); };
  const showWipe = () => {
    const s = sceneRef.current;
    if (s) setWipe({ before: s.snapshotOf(firstDesign(guestEstimate)), after: s.snapshot(), at: 50 });
  };
  const closeSheet = () => { setSheet(null); if (step === "reveal") sceneRef.current?.flyTo("guest"); };

  const fade = revealing ? "opacity-0 pointer-events-none" : orbiting || dragPos ? "opacity-25 pointer-events-none" : "opacity-100";
  const hotspotKeys: HotspotKey[] = ["room", "chair", "cloth", "setting", "centerpiece", "candle"];

  return (
    <div className="fixed inset-0 z-50 overflow-hidden bg-[#1E2430] text-text" onPointerMove={onHandleMove} onPointerUp={onHandleUp}>
      <div ref={hostRef} className="absolute inset-0" onPointerDownCapture={onPointerDownCapture} onPointerDown={onPointerDown} onPointerUp={onPointerUp} aria-label="3D table preview. Drag to look around." role="img" />

      {noGl && (
        <div className="absolute inset-x-0 top-24 mx-auto max-w-sm px-6 text-center text-sm text-white/80">
          The 3D preview can&apos;t start on this device, but every choice below still works and is saved.
        </div>
      )}

      {/* Hotspots on the scene. Filled once you've visited that step. */}
      {!noGl && started && !arranging && step !== "reveal" && hotspotKeys.map((k) => {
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
      {!noGl && (["size", "hem", "height"] as HandleKey[]).map((k) => {
        const on = (k === "size" && step === "table" && sub.table === "size") || (k === "hem" && step === "linens" && sub.linens === "cloth")
          || (k === "height" && step === "centerpieces" && sub.centerpieces === "type" && tallOnTable);
        return (
          <button key={k} type="button" ref={(el) => { hotspotRefs.current[k] = el; }}
            onPointerDown={onHandleDown(k)}
            className={`absolute top-0 left-0 grid size-11 cursor-grab touch-none place-items-center active:cursor-grabbing ${on ? "" : "hidden"} ${fade}`}
            style={{ visibility: "hidden" }} aria-label={k === "size" ? "Drag to resize the table" : k === "hem" ? "Drag to change the cloth length" : "Drag to change the centerpiece height"}>
            <span className={`grid size-7 place-items-center rounded-full border-2 border-white bg-[var(--color-brass)] text-[10px] font-semibold text-white shadow-lg ${k === "size" ? "cursor-ew-resize" : "cursor-ns-resize"}`}>
              {k === "size" ? "↔" : "↕"}
            </span>
          </button>
        );
      })}

      {/* The selected piece's bar: Rotate, Duplicate, Repeat, Mirror, Delete. Moving is a drag, not a button. */}
      {!noGl && (
        <div ref={(el) => { hotspotRefs.current.item = el; }} className={`absolute top-0 left-0 z-10 ${selItem && !dragPos ? "" : "hidden"}`} style={{ visibility: "hidden" }}>
          {selItem && (
            <div role="toolbar" aria-label={`${kindInfo(selItem.kind).name} tools`} className="-translate-y-[calc(100%+18px)] rounded-[18px] bg-white p-1 text-[#1E2430] shadow-xl">
              {repeat ? (
                <div className="flex items-center gap-1">
                  {(["row", "ring"] as Pattern[]).map((p) => (
                    <button key={p} type="button" aria-pressed={repeat.pattern === p} onClick={() => setRepeat({ ...repeat, pattern: p })}
                      className="rounded-pill px-2.5 py-2 text-xs font-medium aria-pressed:bg-[#1E2430] aria-pressed:text-white">{p === "row" ? "Row" : "Ring"}</button>
                  ))}
                  <button type="button" className="grid size-9 place-items-center rounded-full hover:bg-black/5" aria-label="Fewer copies" onClick={() => setRepeat({ ...repeat, n: Math.max(2, repeat.n - 1) })}>−</button>
                  <span className="min-w-5 text-center text-sm font-semibold tabular-nums">{repeat.n}</span>
                  <button type="button" className="grid size-9 place-items-center rounded-full hover:bg-black/5" aria-label="More copies" onClick={() => setRepeat({ ...repeat, n: Math.min(12, repeat.n + 1) })}>+</button>
                  <button type="button" className="rounded-pill bg-[var(--color-brass)] px-3 py-2 text-xs font-semibold" onClick={() => {
                    const r = applyRepeat(design.table, shown.items, selItem.id, repeat.pattern, repeat.n);
                    setStyle(itemsPatch(r.items, selItem));
                    setRepeat(null);
                  }}>Done</button>
                  <button type="button" className="grid size-9 place-items-center rounded-full hover:bg-black/5" aria-label="Cancel repeat" onClick={() => setRepeat(null)}><X size={16} /></button>
                </div>
              ) : (
                <div className="flex items-center">
                  <BarButton label="Rotate" onClick={onRotate}><RotateCw size={17} /></BarButton>
                  <BarButton label="Duplicate" onClick={onDuplicate}><Copy size={17} /></BarButton>
                  <BarButton label="Repeat" onClick={onRepeat}><Repeat2 size={17} /></BarButton>
                  <BarButton label="Mirror" onClick={doMirror} on={mirrorLines.length > 0}><FlipHorizontal2 size={17} /></BarButton>
                  {selItem.link && <BarButton label="Unlink" onClick={onUnlink}><Unlink size={17} /></BarButton>}
                  <BarButton label="Delete" onClick={onDelete}><Trash2 size={17} /></BarButton>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* The reveal's cinema bars. */}
      <div aria-hidden className={`pointer-events-none absolute inset-x-0 top-0 bg-black transition-[height] duration-700 ${revealing ? "h-[11dvh]" : "h-0"}`} />
      <div aria-hidden className={`pointer-events-none absolute inset-x-0 bottom-0 bg-black transition-[height] duration-700 ${revealing ? "h-[11dvh]" : "h-0"}`} />
      {revealing && (
        <button type="button" className="absolute right-4 bottom-[calc(11dvh+12px)] rounded-pill bg-black/45 px-3 py-1.5 text-xs text-white backdrop-blur"
          onClick={() => { sceneRef.current?.stopReveal(); sceneRef.current?.jumpTo("guest"); setRevealing(false); }}>Skip</button>
      )}

      {/* Before and after: the starting look against yours, from the same camera. */}
      {wipe && (
        <div className="absolute inset-0 z-20 bg-black" role="dialog" aria-label="Before and after">
          {/* eslint-disable-next-line @next/next/no-img-element -- pictures made in the browser a moment ago */}
          <img src={wipe.after} alt="Your design" className="absolute inset-0 size-full object-cover" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={wipe.before} alt="The starting look" className="absolute inset-0 size-full object-cover" style={{ clipPath: `inset(0 ${100 - wipe.at}% 0 0)` }} />
          <div className="pointer-events-none absolute inset-y-0 w-0.5 bg-white" style={{ left: `${wipe.at}%` }} />
          <span className="absolute top-[max(env(safe-area-inset-top),16px)] left-4 rounded-pill bg-black/55 px-2.5 py-1 text-xs text-white">Before</span>
          <span className="absolute top-[max(env(safe-area-inset-top),16px)] right-16 rounded-pill bg-black/55 px-2.5 py-1 text-xs text-white">After</span>
          <button type="button" className="absolute top-[max(env(safe-area-inset-top),12px)] right-3 grid size-10 place-items-center rounded-full bg-black/55 text-white" onClick={() => setWipe(null)} aria-label="Close before and after"><X size={20} /></button>
          <input type="range" min={0} max={100} value={wipe.at} onChange={(e) => setWipe({ ...wipe, at: Number(e.target.value) })} aria-label="Slide between before and after"
            className="absolute inset-x-6 bottom-[max(env(safe-area-inset-bottom),28px)] accent-white" />
        </div>
      )}

      {/* Top: close, step rail, undo. */}
      <div className={`absolute inset-x-0 top-0 flex items-center gap-2 px-3 pt-[max(env(safe-area-inset-top),12px)] transition-opacity ${fade}`}>
        <Link href={closeHref} className="grid size-10 shrink-0 place-items-center rounded-full bg-black/35 text-white backdrop-blur hover:bg-black/50" aria-label="Close the studio">
          <X size={20} />
        </Link>
        <nav aria-label="Steps" className={`mx-auto flex min-w-0 items-center gap-1 rounded-pill bg-black/35 px-2 py-1.5 backdrop-blur ${started ? "" : "invisible"}`}>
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

      {sync.offer != null && started && (
        <div role="dialog" aria-label="A different version on this device" className="absolute inset-x-3 top-[calc(max(env(safe-area-inset-top),12px)+92px)] z-10 mx-auto max-w-md rounded-[18px] bg-white p-3 text-[#1E2430] shadow-xl">
          <p className="text-sm font-semibold">This device has a different version</p>
          <p className="mt-0.5 text-[13px] text-[#1E2430]/70">You&apos;re looking at the one you both share. The other one was made here before designs were shared, or while offline.</p>
          <div className="mt-2.5 flex gap-2">
            <button type="button" onClick={takeOffer} className="rounded-pill bg-[#1E2430] px-3 py-1.5 text-sm font-semibold text-white">Open this device&apos;s</button>
            <button type="button" onClick={sync.dismissOffer} className="rounded-pill px-3 py-1.5 text-sm font-semibold text-[#1E2430]/70 hover:bg-black/5">Keep the shared one</button>
          </div>
        </div>
      )}

      {/* Bottom tray. */}
      <section ref={trayRef} aria-label={started ? STEP_COPY[step].title : "Pick a look"}
        className={`absolute inset-x-0 bottom-0 mx-auto max-w-2xl transition-[opacity,transform] duration-300 lg:inset-x-auto lg:top-[72px] lg:right-3 lg:bottom-3 lg:w-[400px] lg:max-w-none lg:translate-y-0 ${fade} ${trayOpen ? "translate-y-0" : "translate-y-[calc(100%-56px)]"}`}>
        <div className="max-h-[56dvh] overflow-y-auto rounded-t-[22px] bg-bg px-4 pt-2 pb-[max(env(safe-area-inset-bottom),16px)] shadow-[0_-8px_30px_rgba(0,0,0,0.25)] sm:mb-3 sm:rounded-[22px] lg:mb-0 lg:h-full lg:max-h-none lg:pt-4">
          <button type="button" onClick={() => setTrayOpen(!trayOpen)} className="mx-auto mb-2 block h-1.5 w-10 rounded-full bg-border lg:hidden" aria-label={trayOpen ? "Lower the tray" : "Raise the tray"} />
          {!started ? (
            <>
              <div className="mb-3">
                <h2 className="font-display text-xl leading-tight text-text">Pick a look to start from</h2>
                <p className="text-sm text-text-muted">Tap one and the whole table changes. Then make it yours.</p>
              </div>
              <StartPanel picked={lookKey}
                onPick={(l) => { setLookKey(l.key); change(applyWholeLook(design, l)); }}
                onSurprise={() => { setLookKey("surprise"); change(surpriseLook(design)); }}
                onStart={() => { capture("studio.started", { studio: "table" }); setStarted(true); lastKey.current = undefined; setHistory((h) => startHistory(h.present)); goStep("venue"); }} />
            </>
          ) : sheet === "photo" ? (
            <PhotoSheet recipe={design.lighting.recipe} onBack={closeSheet} onSave={saveImage}
              onShot={(k) => sceneRef.current?.flyTo(k)}
              onMood={(key) => change(applyRecipe({ ...design, lighting: { ...design.lighting, locked: { overhead: false, dimmer: false, candles: false } } }, RECIPES.find((r) => r.key === key)!))} />
          ) : sheet === "saved" ? (
            <SavedSheet weddingId={weddingId} design={design} saved={savedList} setSaved={setSavedList} canSave={canSave} shoot={shoot} onOpen={openDesign} onBack={closeSheet} flash={flash} />
          ) : sheet === "list" ? (
            <ShoppingSheet design={design} onBack={closeSheet} onCopied={(ok) => flash(ok ? "List copied" : "Couldn't copy. Select the text instead.")}
              onFocus={(k) => sceneRef.current?.flyTo(k === "table" ? "table" : k)} />
          ) : (
            <>
              <div className="mb-3 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="font-display text-xl leading-tight text-text">{STEP_COPY[step].title}</h2>
                  <p className="text-sm text-text-muted">{STEP_COPY[step].hint}</p>
                </div>
                {!noGl && step !== "reveal" && <button type="button" onClick={saveImage} className="btn btn-secondary btn-sm shrink-0" aria-label="Save a picture of this view"><Camera size={16} /> <span className="hidden sm:inline">Picture</span></button>}
              </div>

              {styleStep && (
                <ModeBar mode={mode} setMode={(m) => { setMode(m); setItemSel(null); if (m === "one") setSel((s) => ({ ...s })); }} sel={sel} counts={counts}
                  onResetTable={() => change(resetTable(design, sel.table))} onResetAll={() => change(resetAll(design))} />
              )}

              {step === "table" && <div className="mb-3"><SubTabs tabs={TABLE_TABS} value={sub.table} onChange={(k) => { api.setSub(k); if (k === "chairs") look("chair"); }} /></div>}
              {step === "linens" && <div className="mb-3"><SubTabs tabs={LINEN_TABS} value={sub.linens} onChange={api.setSub} /></div>}
              {step === "setting" && <div className="mb-3"><SubTabs tabs={SETTING_TABS} value={sub.setting} onChange={(k) => { api.setSub(k); look("setting"); }} /></div>}
              {step === "centerpieces" && <div className="mb-3"><SubTabs tabs={CP_TABS} value={sub.centerpieces} onChange={(k) => { api.setSub(k); look(k === "arrange" ? "arrange" : "centerpiece"); }} /></div>}
              {step === "lighting" && <div className="mb-3"><SubTabs tabs={LIGHT_TABS} value={sub.lighting} onChange={(k) => { api.setSub(k); look(k === "arrange" ? "arrange" : k === "overhead" ? "overheadLight" : "candle"); }} /></div>}

              {step === "venue" && <VenuePanel {...api} />}
              {step === "table" && <TablePanel {...api} />}
              {step === "linens" && <LinensPanel {...api} />}
              {step === "setting" && <SettingPanel {...api} />}
              {step === "centerpieces" && <CenterpiecePanel {...api} setSub={(k) => { api.setSub(k); if (k === "arrange") look("arrange"); }} />}
              {step === "lighting" && <LightingPanel {...api} setSub={(k) => { api.setSub(k); if (k === "arrange") look("arrange"); }} />}
              {step === "reveal" && (
                <RevealPanel playing={revealing} onReplay={startReveal} onWipe={showWipe} onOpen={setSheet}
                  onKeepEditing={() => goStep("lighting")} />
              )}

              {step !== "reveal" && (
                <div className="mt-4 flex items-center justify-between gap-2">
                  {order.indexOf(step) > 0 ? (
                    <button type="button" className="btn btn-quiet" onClick={() => goStep(order[order.indexOf(step) - 1])}><ArrowLeft size={16} /> Back</button>
                  ) : <span />}
                  {nextStep && (
                    <button type="button" className="btn btn-primary" onClick={() => goStep(nextStep)}>
                      {nextStep === "reveal" ? "See the reveal" : `Next: ${STEPS.find((s) => s.key === nextStep)!.label}`}
                    </button>
                  )}
                </div>
              )}
            </>
          )}
          <p className="mt-3 text-center text-[11px] text-text-muted">Saved as you go, for both of you. Nothing here changes your plan or budget.</p>
        </div>
      </section>
    </div>
  );
}

function BarButton({ label, onClick, on, children }: { label: string; onClick: () => void; on?: boolean; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} title={label} aria-label={label} aria-pressed={on}
      className="grid size-11 place-items-center rounded-full hover:bg-black/5 aria-pressed:text-[#8a6a1f]">{children}</button>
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
