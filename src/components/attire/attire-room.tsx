"use client";
// One fitting room of the Attire Studio. The figure is the menu: tap a part of the look to change it,
// drag the gold handles, twirl. Each room brings its own steps (steps.tsx) and its own set (engine/stage.ts).
import { ArrowLeft, Camera, Check, Download, Redo2, RotateCcw, Undo2, Volume2, VolumeX, X } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { addAttireToPlan } from "@/actions/attire";
import { bootData, readLocalEntry, stableJson, type ServerDraft, type StudioKey } from "@/lib/studio-sync/resolve";
import { bootDraft, useStudioDraft, type DraftSource } from "@/lib/studio-sync/use-studio-draft";
import {
  applyLook, colorName, commit, costLines, costRange, coupleCost, describeGown, describeSuit, dueDate, initialRoom, memberLook, money,
  moneyRange, overrideCount, parseRoom, planTasks, redo, startHistory, tidyGown, undo, updateMember,
  type BridesmaidsRoom, type Gown, type GroomsmenRoom, type History, type Kind, type Mode, type Person, type Room, type Suit,
} from "@/lib/attire/model";
import { AttireStage, type FigureSpec, type Focus, type ScreenPoint, type SetKey } from "./engine/stage";
import { HOTSPOT_LABEL, HOTSPOT_STEP, stepsFor, type Api, type Step } from "./steps";
import { DressGlyph, SuitGlyph } from "./ui/glyphs";
import { setSound, sfx, soundOn } from "./ui/sound";
import { capture } from "@/lib/analytics/client";
import { HeartButton } from "@/components/hearts/hearts";
import { fingerprint, type HeartItem, type HeartPayload } from "@/lib/hearts";
import { shrinkPicture } from "@/lib/thumb";

export type AttireRoomProps = {
  weddingId: string;
  kind: Kind;
  closeHref: string;
  planHref: string;
  weddingDate: string | null;
  today: string;
  /** The attire budget line, when this person can see the budget. */
  budget: { target: number; committed: number } | null;
  canEdit: boolean;
  /** The wedding's attire drafts (shared by both partners), and whether drafts can be kept on the wedding. */
  shared: AttireDrafts;
};
export type AttireDrafts = { drafts: Partial<Record<StudioKey, ServerDraft>>; ready: boolean };

const SET: Record<Kind, SetKey> = { gown: "atelier", suit: "tailor", bridesmaids: "lineup", groomsmen: "lineup" };
const ROOM_NAME: Record<Kind, { name: string; sub: string }> = {
  gown: { name: "The atelier", sub: "The gown" },
  suit: { name: "The tailor", sub: "The suit" },
  bridesmaids: { name: "The bridesmaids", sub: "Dresses for the party" },
  groomsmen: { name: "The groomsmen", sub: "Suits for the party" },
};
const LOOK_TITLE: Record<Kind, string> = { gown: "A gown look", suit: "A suit look", bridesmaids: "A bridesmaids look", groomsmen: "A groomsmen look" };
const isParty = (r: Room): r is BridesmaidsRoom | GroomsmenRoom => r.kind === "bridesmaids" || r.kind === "groomsmen";

export const draftKey = (weddingId: string, kind: Kind) => `sixpence.attire.${weddingId}.${kind}`;
/** A stored draft ({room, visited}), from this device or the wedding. */
function readPayload(raw: unknown, kind: Kind): { room: Room; visited: string[] } | null {
  try {
    const r = raw as { room?: unknown; visited?: unknown } | null;
    const room = parseRoom(r?.room, kind);
    return room ? { room, visited: Array.isArray(r!.visited) ? r!.visited.filter((v: unknown): v is string => typeof v === "string") : [] } : null;
  } catch {
    return null; // a bad draft just means a fresh start
  }
}
const sameRoom = (kind: Kind) => (a: unknown, b: unknown) => {
  const x = readPayload(a, kind), y = readPayload(b, kind);
  return !!x && !!y && stableJson(x.room) === stableJson(y.room);
};
const sourceFor = (weddingId: string, kind: Kind, shared: AttireDrafts, canEdit: boolean): DraftSource => ({
  weddingId, studio: `attire:${kind}`, storageKey: draftKey(weddingId, kind), server: shared.drafts[`attire:${kind}`] ?? null,
  serverReady: shared.ready, canEdit, same: sameRoom(kind),
});

/** The look a room would open with: the wedding's copy, or this device's when it is newer or not shared yet. */
export function readDraft(weddingId: string, kind: Kind, shared: AttireDrafts): { room: Room; visited: string[] } | null {
  let local = null;
  try { local = readLocalEntry(localStorage.getItem(draftKey(weddingId, kind))); } catch { /* storage blocked */ }
  const server = shared.ready ? shared.drafts[`attire:${kind}`] ?? null : null;
  return readPayload(bootData(local, server, sameRoom(kind)), kind);
}

function glSupported() {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

/** The people on stage for a room. */
function specsFor(room: Room): FigureSpec[] {
  switch (room.kind) {
    case "gown": return [{ id: "me", person: room.person, look: { type: "gown", gown: room.gown, bridal: true }, pose: room.gown.bouquet === "none" ? "relaxed" : "bouquet" }];
    case "suit": return [{ id: "me", person: room.person, look: { type: "suit", suit: room.suit }, pose: "relaxed" }];
    case "bridesmaids": return room.members.map((m, i) => {
      const g = memberLook(room, i);
      return { id: m.id, person: m, look: { type: "gown", gown: g, bridal: false }, pose: g.bouquet === "none" ? "relaxed" : "bouquet", honor: m.id === room.honorId };
    });
    case "groomsmen": return room.members.map((m, i) => ({ id: m.id, person: m, look: { type: "suit", suit: memberLook(room, i) }, pose: i % 3 === 2 ? "pocket" : "relaxed", honor: m.id === room.honorId }));
  }
}

const REVEAL: Step = { key: "reveal", label: "Reveal", title: "The reveal", hint: "", focus: "full", render: () => null };
type HandleKey = "waist" | "train" | "hem";
const HANDLE_ANCHOR: Record<HandleKey, string> = { waist: "waist", train: "train", hem: "hem" };
const HANDLE_LABEL: Record<HandleKey, string> = { waist: "Drag to move the waistline", train: "Drag to change the train length", hem: "Drag to change the dress length" };

export function AttireRoom(props: AttireRoomProps) {
  const { weddingId, kind, closeHref } = props;
  const steps = useMemo(() => [...stepsFor(kind), REVEAL], [kind]);
  const hostRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<AttireStage | null>(null);
  const trayRef = useRef<HTMLElement>(null);
  const pinRefs = useRef<Record<string, HTMLElement | null>>({});
  const lastKey = useRef<string | undefined>(undefined);

  const [source] = useState(() => sourceFor(weddingId, kind, props.shared, props.canEdit));
  const [draftBoot] = useState(() => bootDraft(source));
  const [boot] = useState(() => readPayload(draftBoot.initial, kind));
  const [history, setHistory] = useState<History<Room>>(() => startHistory(boot?.room ?? initialRoom(kind)));
  const room = history.present;
  const [stepIdx, setStepIdx] = useState(() => (boot && boot.visited.length > 1 ? 1 : 0));
  const step = steps[stepIdx];
  const [visited, setVisited] = useState<string[]>(() => boot?.visited ?? [steps[0].key]);
  const [mode, setMode] = useState<Mode>("all");
  const [sel, setSel] = useState(0);
  const [trayOpen, setTrayOpen] = useState(true);
  const [orbiting, setOrbiting] = useState(false);
  const [dragging, setDragging] = useState<HandleKey | null>(null);
  const [cinema, setCinema] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [sound, setSoundState] = useState(() => soundOn());
  const [noGl, setNoGl] = useState(() => !glSupported());
  const [intro, setIntro] = useState(true);
  const [floatBottom, setFloatBottom] = useState(80);
  const [shots, setShots] = useState<string[]>([]);
  const [flashOn, setFlashOn] = useState(false);
  const [planState, setPlanState] = useState<{ done: boolean; msg: string } | null>(null);
  const [adding, startAdding] = useTransition();

  const party = isParty(room) ? room : null;
  const scoped = !!step.scoped && !!party;
  const lookMode: Mode = scoped ? mode : "all";
  const hero = party ? Math.min(sel, party.members.length - 1) : 0;

  // ---------- Saving ----------

  useEffect(() => { const t = setTimeout(() => setIntro(false), 1400); return () => clearTimeout(t); }, []);
  const flash = useCallback((msg: string) => { setToast(msg); window.setTimeout(() => setToast((t) => (t === msg ? null : t)), 2200); }, []);

  // This device right away, the wedding a moment later, and a partner's changes picked up.
  const payload = useMemo(() => ({ room, visited }), [room, visited]);
  const sync = useStudioDraft(source, draftBoot, payload, (data) => {
    const p = readPayload(data, kind);
    if (!p) return;
    lastKey.current = undefined;
    setHistory((h) => commit(h, p.room));
    flash("Updated with the latest changes");
  }, () => flash("Saved on this device. It will be shared once you're back online."));
  const takeOffer = () => {
    const p = readPayload(sync.offer, kind);
    sync.dismissOffer();
    if (!p) return;
    lastKey.current = undefined;
    setHistory((h) => commit(h, p.room)); // undo goes back to the shared one
    flash("Opened the version from this device. Undo to go back.");
  };

  const change = useCallback((next: Room, coalesce?: string) => {
    setHistory((h) => commit(h, next, coalesce, lastKey.current));
    lastKey.current = coalesce;
  }, []);
  const doUndo = useCallback(() => { lastKey.current = undefined; setHistory(undo); sfx.tick(); }, []);
  const doRedo = useCallback(() => { lastKey.current = undefined; setHistory(redo); sfx.tick(); }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") { e.preventDefault(); if (e.shiftKey) doRedo(); else doUndo(); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [doUndo, doRedo]);

  // ---------- The look on show, and how to change it ----------

  const gown: Gown = room.kind === "gown" ? room.gown : room.kind === "bridesmaids" ? (lookMode === "one" ? memberLook(room, hero) : room.base) : initialRoomGown;
  const suit: Suit = room.kind === "suit" ? room.suit : room.kind === "groomsmen" ? (lookMode === "one" ? memberLook(room, hero) : room.base) : initialRoomSuit;
  const person: Person = room.kind === "gown" || room.kind === "suit" ? room.person : room.members[hero];

  const setGown = useCallback((patch: Partial<Gown>, c?: string) => {
    setHistory((h) => {
      const r = h.present;
      if (r.kind === "gown") return commit(h, { ...r, gown: tidyGown({ ...r.gown, ...patch }) }, c, lastKey.current);
      if (r.kind === "bridesmaids") return commit(h, { ...applyLook(r, patch, lookMode, hero), kind: "bridesmaids" } as Room, c, lastKey.current);
      return h;
    });
    lastKey.current = c;
  }, [lookMode, hero]);
  const setSuit = useCallback((patch: Partial<Suit>, c?: string) => {
    setHistory((h) => {
      const r = h.present;
      if (r.kind === "suit") return commit(h, { ...r, suit: { ...r.suit, ...patch } }, c, lastKey.current);
      if (r.kind === "groomsmen") return commit(h, { ...applyLook(r, patch, lookMode, hero), kind: "groomsmen" } as Room, c, lastKey.current);
      return h;
    });
    lastKey.current = c;
  }, [lookMode, hero]);
  const setPerson = useCallback((patch: Partial<Person>, c?: string) => {
    setHistory((h) => {
      const r = h.present;
      const next = r.kind === "gown" || r.kind === "suit" ? ({ ...r, person: { ...r.person, ...patch } } as Room) : (updateMember(r, hero, patch) as Room);
      return commit(h, next, c, lastKey.current);
    });
    lastKey.current = c;
  }, [hero]);

  const select = useCallback((i: number) => { setSel(i); stageRef.current?.setHero(i); stageRef.current?.select(i); }, []);
  const focus = useCallback((f: Focus) => stageRef.current?.focus(f, hero), [hero]);
  const peek = useCallback((k: Kind) => readDraft(weddingId, k, props.shared)?.room ?? null, [weddingId, props.shared]);

  const api: Api = { kind, room, change, gown, suit, setGown, setSuit, person, setPerson, sel: hero, select, focus, peek };

  // ---------- The stage ----------

  // Hotspots and handles follow the figure every frame, positioned without React.
  const placePins = useCallback((pts: Record<string, ScreenPoint>) => {
    for (const [k, el] of Object.entries(pinRefs.current)) {
      if (!el) continue;
      const anchor = k.startsWith("handle:") ? HANDLE_ANCHOR[k.slice(7) as HandleKey] : k;
      const p = pts[anchor];
      if (!p || !p.visible) { el.style.visibility = "hidden"; continue; }
      el.style.visibility = "visible";
      el.style.transform = `translate(${p.x - 22}px, ${p.y - 22}px)`;
    }
  }, []);

  const specs = useMemo(() => specsFor(room), [room]);
  const backdrop = room.kind === "bridesmaids" ? (room.colorMode === "same" ? room.base.color : room.palette[0]) : room.kind === "groomsmen" ? (room.colorMode === "same" ? room.base.neckColor : room.palette[0]) : null;

  useEffect(() => {
    if (!hostRef.current || noGl) return;
    let st: AttireStage;
    try {
      st = new AttireStage(hostRef.current, SET[kind], {
        onOrbit: setOrbiting,
      });
    } catch {
      queueMicrotask(() => setNoGl(true));
      return;
    }
    stageRef.current = st;
    st.onProject = (_i, pts) => placePins(pts);
    if (process.env.NODE_ENV !== "production") (window as unknown as { __attire: AttireStage }).__attire = st;
    return () => { st.dispose(); stageRef.current = null; };
  }, [kind, noGl, placePins]);

  const firstFrame = useRef(true);
  useEffect(() => {
    const st = stageRef.current;
    if (!st) return;
    if (party) st.setFormation(party.formation);
    st.setFigures(specs, { animate: !firstFrame.current });
    if (firstFrame.current) {
      firstFrame.current = false;
      st.setHero(hero);
      st.jump(step.focus === "group" || !party ? step.focus : "group", hero);
      // Opening shot: settle in from a little wider.
      requestAnimationFrame(() => st.focus(step.focus, hero, 1600));
    }
  }, [specs, party, hero, step.focus, noGl]);
  useEffect(() => { if (backdrop) stageRef.current?.setBackdrop(backdrop); }, [backdrop, noGl]);
  useEffect(() => { stageRef.current?.select(party && (scoped || step.key === "party") ? hero : null); }, [party, scoped, step.key, hero, noGl]);

  // Keep the figure clear of the tray: bottom on phones, right on desktop.
  useEffect(() => {
    const tray = trayRef.current;
    if (!tray) return;
    const apply = () => {
      const st = stageRef.current;
      if (!st) return;
      const r = tray.getBoundingClientRect();
      const desk = window.matchMedia("(min-width: 1024px)").matches;
      setFloatBottom(desk ? 20 : Math.round(window.innerHeight - r.top) + 12);
      if (desk) st.setInsets(0, cinema ? 0 : r.width + 12);
      else st.setInsets(cinema ? 0 : trayOpen ? r.height : 64, 0);
    };
    apply();
    const ro = new ResizeObserver(apply);
    ro.observe(tray);
    window.addEventListener("resize", apply);
    return () => { ro.disconnect(); window.removeEventListener("resize", apply); };
  }, [trayOpen, cinema, noGl]);

  // ---------- Hotspots and handles ----------

  const hotspots = Object.entries(HOTSPOT_STEP[kind]);
  const handles: HandleKey[] = [];
  if (kind === "gown" && step.key === "silhouette") handles.push("waist");
  if (kind === "gown" && step.key === "veil" && room.kind === "gown" && room.gown.length === "floor") handles.push("train");
  if (kind === "bridesmaids" && step.key === "dress") handles.push("hem");

  // ---------- Steps ----------

  const runReveal = useCallback(async () => {
    const st = stageRef.current;
    setCinema(true);
    sfx.reveal();
    if (st) await st.reveal();
    setCinema(false);
  }, []);

  const goStep = useCallback((i: number) => {
    const s = steps[i];
    if (!s) return;
    sfx.step();
    setStepIdx(i);
    setTrayOpen(true);
    setVisited((v) => (v.includes(s.key) ? v : [...v, s.key]));
    capture("studio.step_opened", { studio: "attire", attire_kind: kind, step: s.key });
    if (s.key === "reveal") { void runReveal(); return; }
    stageRef.current?.focus(s.focus, hero);
  }, [steps, runReveal, hero, kind]);
  const goKey = useCallback((k: string) => { const i = steps.findIndex((s) => s.key === k); if (i >= 0) goStep(i); }, [steps, goStep]);
  const onHotspot = useCallback((e: React.MouseEvent<HTMLButtonElement>) => { const k = e.currentTarget.dataset.step; if (k) goKey(k); }, [goKey]);

  // ---------- Taps on the scene ----------

  const down = useRef<{ x: number; y: number; t: number } | null>(null);
  const onPointerDown = (e: React.PointerEvent) => { if (e.isPrimary) down.current = { x: e.clientX, y: e.clientY, t: performance.now() }; };
  const onPointerUp = (e: React.PointerEvent) => {
    const d = down.current;
    down.current = null;
    const st = stageRef.current;
    if (!d || !st || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 8 || performance.now() - d.t > 450) return;
    if (kind === "suit") {
      const hex = st.pickBolt(e.clientX, e.clientY);
      if (hex) { sfx.swish(); setSuit({ color: hex }); flash(`Trying ${colorName(hex).toLowerCase()}`); return; }
    }
    if (party) {
      const i = st.pick(e.clientX, e.clientY);
      if (i != null) {
        sfx.tick();
        select(i);
        if (step.scoped && mode === "all") flash(`${party.members[i].name || `Person ${i + 1}`} picked. Switch to "Just ${party.members[i].name || "them"}" to change only theirs.`);
        else flash(party.members[i].name || `Person ${i + 1}`);
      }
    }
  };

  // ---------- Drag handles ----------

  const onHandleDown = (k: HandleKey) => (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    stageRef.current?.setOrbitEnabled(false);
    setDragging(k);
    sfx.tick();
  };
  const lastHem = useRef<string | null>(null);
  const onHandleMove = (k: HandleKey) => (e: React.PointerEvent<HTMLButtonElement>) => {
    if (dragging !== k) return;
    const st = stageRef.current;
    if (!st) return;
    if (k === "waist") { const w = st.dragWaist(e.clientX, e.clientY, hero); if (w != null) setGown({ waist: Math.round(w * 40) / 40 }, "drag-waist"); }
    if (k === "train") { const t = st.dragTrain(e.clientX, e.clientY, hero); if (t != null) setGown({ train: Math.round(t * 50) / 50 }, "drag-train"); }
    if (k === "hem") {
      const len = st.dragHem(e.clientX, e.clientY, hero);
      if (len && len !== lastHem.current) { lastHem.current = len; sfx.tick(); navigator.vibrate?.(8); setGown({ length: len }, "drag-hem"); }
    }
  };
  const onHandleUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.currentTarget.releasePointerCapture(e.pointerId);
    stageRef.current?.setOrbitEnabled(true);
    setDragging(null);
    lastHem.current = null;
    lastKey.current = undefined;
  };

  // ---------- Twirl, photos, plan ----------

  const twirl = () => {
    const st = stageRef.current;
    if (!st) return;
    if (kind === "gown" || kind === "bridesmaids") { sfx.twirl(); st.twirl(hero); }
    else { sfx.swish(); st.spinBy(hero, 42); }
  };
  const takePhoto = () => {
    const st = stageRef.current;
    if (!st) return;
    sfx.shutter();
    setFlashOn(true);
    window.setTimeout(() => setFlashOn(false), 180);
    const url = st.snapshot();
    setShots((s) => [url, ...s].slice(0, 6));
  };
  // "Love this look": the heart is on this exact look, so tweaking it makes a new one to love.
  const lookItem = useMemo<HeartItem>(() => ({ kind: "design", title: LOOK_TITLE[kind], matchKey: `design:attire:${kind}:${fingerprint(room)}` }), [kind, room]);
  const lookPayload = async (): Promise<HeartPayload> => {
    const shot = stageRef.current && !noGl ? await shrinkPicture(stageRef.current.snapshot()) : undefined;
    return { type: "attire", attireKind: kind, room, thumb: shot };
  };
  const download = (url: string, i: number) => {
    capture("studio.picture_saved", { studio: "attire", attire_kind: kind });
    const a = document.createElement("a");
    a.href = url;
    a.download = `${kind}-look-${i + 1}.jpg`;
    a.click();
  };
  const addToPlan = () => {
    if (adding || planState?.done) return;
    startAdding(async () => {
      try {
        const res = await addAttireToPlan({ weddingId, kind, room });
        if (!res.ok) { setPlanState({ done: false, msg: res.error }); flash(res.error); return; }
        sfx.sparkle();
        navigator.vibrate?.([10, 40, 10]);
        const { added, already } = res.data;
        const msg = added ? `Added ${added} to-do${added === 1 ? "" : "s"} to your plan.${already ? ` ${already} ${already === 1 ? "was" : "were"} already there.` : ""}` : "These to-dos are already in your plan.";
        setPlanState({ done: true, msg });
        flash(msg);
      } catch {
        // Usually a page opened before an update: the server no longer knows this button.
        const msg = "We couldn't reach Sixpence. Refresh the page and try again. Your look is saved on this phone.";
        setPlanState({ done: false, msg });
        flash(msg);
      }
    });
  };

  const cost = costRange(room);
  const costText = moneyRange(cost);
  const fade = cinema || intro ? "opacity-0 pointer-events-none" : orbiting || dragging ? "opacity-30 pointer-events-none" : "opacity-100";
  const isReveal = step.key === "reveal";
  const prev = stepIdx > 0 ? steps[stepIdx - 1] : null;
  const next = steps[stepIdx + 1] ?? null;

  return (
    <div className="fixed inset-0 z-50 overflow-hidden bg-[#1E2430] text-text">
      <div ref={hostRef} className="absolute inset-0" onPointerDown={onPointerDown} onPointerUp={onPointerUp} role="img"
        aria-label={`3D preview of ${room.kind === "gown" ? describeGown(room.gown) : room.kind === "suit" ? describeSuit(room.suit) : ROOM_NAME[kind].sub}. Drag to look around.`} />

      {noGl && (
        <div className="absolute inset-x-0 top-24 flex flex-col items-center gap-3 px-6 text-center text-sm text-white/80 lg:right-[412px]">
          <div className="rounded-[20px] bg-[radial-gradient(ellipse_at_50%_35%,#fffdf9,#efe6da)] p-4">
            {kind === "gown" || kind === "bridesmaids" ? <DressGlyph g={gown} bridal={kind === "gown"} size={150} /> : <SuitGlyph s={suit} size={150} />}
          </div>
          <p className="max-w-xs">The 3D fitting room can&apos;t start on this device, but every choice below still works and is saved.</p>
        </div>
      )}

      {/* Hotspots: tap a part of the look to jump to it. */}
      {!noGl && !isReveal && step.key !== "start" && hotspots.map(([anchor, stepKey]) => {
        const here = step.key === stepKey;
        return (
          <button key={anchor} ref={(el) => { pinRefs.current[anchor] = el; }} type="button" data-step={stepKey} onClick={onHotspot}
            className={`group absolute top-0 left-0 grid size-11 place-items-center transition-opacity duration-300 ${fade} ${handles.length ? "hidden" : ""}`}
            style={{ visibility: "hidden" }} aria-label={`Change the ${HOTSPOT_LABEL[anchor].toLowerCase()}`}>
            <span className={`relative grid size-3.5 place-items-center rounded-full border-2 border-white shadow-[0_0_0_4px_rgba(255,255,255,0.18),0_2px_8px_rgba(0,0,0,0.35)] ${here ? "bg-[var(--color-brass)]" : visited.includes(stepKey) ? "bg-white" : "bg-white/40"}`}>
              {!visited.includes(stepKey) && <span className="absolute inset-[-6px] animate-ping rounded-full border border-white/60 motion-reduce:hidden" />}
            </span>
            <span className="pointer-events-none absolute left-9 top-1/2 hidden -translate-y-1/2 rounded-pill bg-black/55 px-2 py-0.5 text-[11px] whitespace-nowrap text-white backdrop-blur group-hover:block group-focus-visible:block">{HOTSPOT_LABEL[anchor]}</span>
          </button>
        );
      })}

      {/* Gold drag handles. */}
      {!noGl && handles.map((k) => (
        <button key={k} ref={(el) => { pinRefs.current[`handle:${k}`] = el; }} type="button" aria-label={HANDLE_LABEL[k]}
          onPointerDown={onHandleDown(k)} onPointerMove={onHandleMove(k)} onPointerUp={onHandleUp} onPointerCancel={onHandleUp}
          className={`absolute top-0 left-0 grid size-11 cursor-grab touch-none place-items-center active:cursor-grabbing ${cinema || intro ? "opacity-0" : ""}`}
          style={{ visibility: "hidden" }}>
          <span className={`grid size-8 place-items-center rounded-full border-2 border-white bg-[var(--color-brass)] text-xs font-semibold text-white shadow-[0_4px_14px_rgba(0,0,0,0.35)] transition-transform ${dragging === k ? "scale-125" : "attire-bob"}`}>
            {k === "train" ? "↔" : "↕"}
          </span>
        </button>
      ))}

      {/* Cinema bars for the reveal. */}
      <div aria-hidden className={`pointer-events-none absolute inset-x-0 top-0 bg-black transition-[height] duration-700 ease-out ${cinema ? "h-[11vh]" : "h-0"}`} />
      <div aria-hidden className={`pointer-events-none absolute inset-x-0 bottom-0 bg-black transition-[height] duration-700 ease-out ${cinema ? "h-[11vh]" : "h-0"}`} />
      {cinema && <button type="button" className="absolute right-4 bottom-[calc(11vh+12px)] rounded-pill bg-white/15 px-3 py-1.5 text-xs text-white backdrop-blur" onClick={() => setCinema(false)}>Skip</button>}
      <div aria-hidden className={`pointer-events-none absolute inset-0 bg-white transition-opacity ${flashOn ? "opacity-80 duration-75" : "opacity-0 duration-300"}`} />

      {/* Curtain up: the room's name over black, then the room. */}
      <div aria-hidden className={`pointer-events-none absolute inset-0 grid place-items-center bg-[#14161B] transition-opacity duration-1000 ${intro ? "opacity-100" : "opacity-0"}`}>
        <div className="text-center text-white">
          <p className="eyebrow mb-2 text-[var(--color-brass)]">Fitting room</p>
          <p className="font-display text-4xl">{ROOM_NAME[kind].name}</p>
        </div>
      </div>

      {/* Top: close, step rail, sound, undo. */}
      <div className={`absolute inset-x-0 top-0 flex items-center gap-2 px-3 pt-[max(env(safe-area-inset-top),12px)] transition-opacity duration-300 lg:right-[412px] ${fade}`}>
        <Link href={closeHref} className="grid size-10 shrink-0 place-items-center rounded-full bg-black/35 text-white backdrop-blur hover:bg-black/50" aria-label="Back to the fitting rooms">
          <X size={20} />
        </Link>
        <nav aria-label="Steps" className="mx-auto flex min-w-0 items-center gap-0.5 overflow-x-auto rounded-pill bg-black/35 px-1.5 py-1.5 backdrop-blur [scrollbar-width:none]">
          {steps.map((s, i) => (
            <button key={s.key} type="button" onClick={() => goStep(i)} aria-current={i === stepIdx ? "step" : undefined}
              className="flex shrink-0 items-center gap-1.5 rounded-pill px-1.5 py-1 text-xs text-white/80 aria-[current=step]:bg-white/15 aria-[current=step]:text-white">
              <span className={`size-2.5 rounded-full border ${s.key === "reveal" ? "border-[var(--color-brass)]" : "border-white/80"} ${visited.includes(s.key) ? (s.key === "reveal" ? "bg-[var(--color-brass)]" : "bg-white") : ""}`} />
              <span className={`${i === stepIdx ? "inline" : "hidden"} xl:inline`}>{s.label}</span>
              <span className="sr-only">{`Step ${i + 1} of ${steps.length}`}</span>
            </button>
          ))}
        </nav>
        <div className="flex shrink-0 gap-1">
          <button type="button" onClick={() => { setSound(!sound); setSoundState(!sound); if (!sound) sfx.tick(); }} className="hidden size-10 place-items-center rounded-full bg-black/35 text-white backdrop-blur sm:grid" aria-label={sound ? "Turn sound off" : "Turn sound on"} aria-pressed={sound}>
            {sound ? <Volume2 size={18} /> : <VolumeX size={18} />}
          </button>
          <button type="button" onClick={doUndo} disabled={!history.past.length} className="grid size-10 place-items-center rounded-full bg-black/35 text-white backdrop-blur disabled:opacity-40" aria-label="Undo"><Undo2 size={18} /></button>
          <button type="button" onClick={doRedo} disabled={!history.future.length} className="hidden size-10 place-items-center rounded-full bg-black/35 text-white backdrop-blur disabled:opacity-40 sm:grid" aria-label="Redo"><Redo2 size={18} /></button>
        </div>
      </div>

      {/* The price tag: always in view, pulses when it moves. */}
      <div className={`absolute inset-x-0 top-[calc(max(env(safe-area-inset-top),12px)+52px)] flex justify-center transition-opacity duration-300 lg:right-[412px] ${fade}`}>
        <button type="button" onClick={() => goKey("reveal")} key={costText}
          className="attire-pulse flex items-center gap-1.5 rounded-pill bg-black/35 px-3 py-1 text-xs text-white backdrop-blur" aria-label={`This look usually costs ${costText}. See the breakdown.`}>
          <span className="size-1.5 rounded-full bg-[var(--color-brass)]" aria-hidden />
          {costText}
          {props.budget && cost.high > props.budget.target && props.budget.target > 0 && kind !== "bridesmaids" && kind !== "groomsmen" && (
            <span className="ml-1 rounded-pill bg-[var(--color-brass)] px-1.5 text-[10px] font-semibold text-[#1E2430]">Over plan</span>
          )}
        </button>
      </div>

      {/* Twirl / turn. */}
      {!noGl && !isReveal && (
        <button type="button" onClick={twirl}
          style={{ bottom: floatBottom }}
          className={`absolute right-3 flex items-center gap-1.5 rounded-pill bg-white/90 px-3.5 py-2 text-sm font-medium text-[#1E2430] shadow-lg backdrop-blur transition-[opacity,bottom] duration-300 active:scale-95 lg:right-[424px] ${fade}`}>
          <RotateCcw size={16} /> {kind === "gown" || kind === "bridesmaids" ? "Twirl" : "Turn around"}
        </button>
      )}

      {toast && <div role="status" className="absolute top-28 left-1/2 max-w-[90vw] -translate-x-1/2 rounded-pill bg-white px-3 py-1.5 text-center text-sm text-[#1E2430] shadow-lg lg:left-[calc((100%-412px)/2)]">{toast}</div>}
      {sync.offer != null && (
        <div role="dialog" aria-label="A different version on this device" className="absolute inset-x-3 top-[calc(max(env(safe-area-inset-top),12px)+92px)] z-20 mx-auto max-w-md rounded-[18px] bg-white p-3 text-[#1E2430] shadow-xl lg:right-[424px]">
          <p className="text-sm font-semibold">This device has a different version</p>
          <p className="mt-0.5 text-[13px] text-[#1E2430]/70">You&apos;re looking at the one you both share. The other one was made here before designs were shared, or while offline.</p>
          <div className="mt-2.5 flex gap-2">
            <button type="button" onClick={takeOffer} className="rounded-pill bg-[#1E2430] px-3 py-1.5 text-sm font-semibold text-white">Open this device&apos;s</button>
            <button type="button" onClick={sync.dismissOffer} className="rounded-pill px-3 py-1.5 text-sm font-semibold text-[#1E2430]/70 hover:bg-black/5">Keep the shared one</button>
          </div>
        </div>
      )}

      {/* The tray. */}
      <section ref={trayRef} aria-label={step.title}
        className={`absolute inset-x-0 bottom-0 mx-auto max-w-2xl transition-[opacity,transform] duration-300 lg:inset-x-auto lg:top-3 lg:right-3 lg:bottom-3 lg:w-[400px] lg:max-w-none lg:translate-y-0 ${cinema || intro ? "pointer-events-none translate-y-6 opacity-0" : dragging ? "opacity-40" : ""} ${trayOpen ? "" : "max-lg:translate-y-[calc(100%-64px)]"}`}>
        <div className="flex max-h-[52dvh] flex-col rounded-t-[22px] bg-bg shadow-[0_-8px_30px_rgba(0,0,0,0.25)] sm:mb-3 sm:rounded-[22px] lg:mb-0 lg:h-full lg:max-h-none">
          <div className="shrink-0 px-4 pt-2 lg:pt-4">
            <button type="button" onClick={() => setTrayOpen(!trayOpen)} className="mx-auto mb-2 block h-1.5 w-10 rounded-full bg-border lg:hidden" aria-label={trayOpen ? "Lower the tray" : "Raise the tray"} />
            <div className="mb-3 flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="eyebrow mb-0.5 text-[var(--color-brass-deep)]">{ROOM_NAME[kind].name} · {stepIdx + 1} of {steps.length}</p>
                <h2 className="font-display text-[22px] leading-tight text-text">{isReveal ? "Your look" : step.title}</h2>
                {!isReveal && <p className="text-sm text-text-muted">{step.hint}</p>}
              </div>
              <div className="flex shrink-0 items-center gap-2">
                {props.canEdit && <HeartButton compact className="shadow-none ring-1 ring-border" item={lookItem} getPayload={lookPayload} />}
                {!noGl && <button type="button" onClick={takePhoto} className="btn btn-secondary btn-sm shrink-0" aria-label="Take a photo of this view"><Camera size={16} /> <span className="hidden sm:inline">Photo</span></button>}
              </div>
            </div>
            {scoped && party && <ModeBar room={party} mode={mode} setMode={(m) => { sfx.tick(); setMode(m); stageRef.current?.focus("full", hero); }} sel={hero} onMatch={(all) => {
              if (all) change({ ...party, overrides: {} } as Room);
              else { const id = party.members[hero].id; const o = { ...party.overrides }; delete o[id]; change({ ...party, overrides: o } as Room); }
              sfx.swish();
            }} />}
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4">
            {isReveal ? (
              <RevealPanel room={room} props={props} shots={shots} onShot={takePhoto} onDownload={download} noGl={noGl}
                adding={adding} planState={planState} onAdd={addToPlan} onReplay={() => void runReveal()} />
            ) : <StepBody step={step} api={api} />}
          </div>

          <div className="shrink-0 border-t border-border/60 px-4 pt-3 pb-[max(env(safe-area-inset-bottom),14px)]">
            <div className="flex items-center justify-between gap-2">
              {prev ? <button type="button" className="btn btn-quiet" onClick={() => goStep(stepIdx - 1)}><ArrowLeft size={16} /> {prev.label}</button> : <span />}
              {next ? (
                <button type="button" className={next.key === "reveal" ? "btn btn-primary bg-[var(--color-brass)] hover:bg-[var(--color-brass-deep)]" : "btn btn-primary"} onClick={() => goStep(stepIdx + 1)}>
                  {next.key === "reveal" ? "See the reveal" : `Next: ${next.label}`}
                </button>
              ) : planState?.done ? (
                <Link href={props.planHref} className="btn btn-primary">See it in your plan</Link>
              ) : props.canEdit ? (
                <button type="button" className="btn btn-primary bg-[var(--color-brass)] hover:bg-[var(--color-brass-deep)]" onClick={addToPlan} disabled={adding}>
                  {adding ? "Adding…" : "Add to my plan"}
                </button>
              ) : <Link href={closeHref} className="btn btn-secondary">Back to the fitting rooms</Link>}
            </div>
            <p className="mt-2 text-center text-[11px] text-text-muted">Saved as you go, for both of you. Nothing changes your plan until you add it.</p>
          </div>
        </div>
      </section>
    </div>
  );
}

/** A step's panel, rendered as its own component so the panel's controls get the latest api. */
function StepBody({ step, api }: { step: Step; api: Api }) {
  return <>{step.render(api)}</>;
}

const initialRoomGown = (initialRoom("gown") as { gown: Gown }).gown;
const initialRoomSuit = (initialRoom("suit") as { suit: Suit }).suit;

function ModeBar({ room, mode, setMode, sel, onMatch }: { room: BridesmaidsRoom | GroomsmenRoom; mode: Mode; setMode: (m: Mode) => void; sel: number; onMatch: (all: boolean) => void }) {
  const name = room.members[sel]?.name || `person ${sel + 1}`;
  const changed = overrideCount(room);
  const mine = room.overrides[room.members[sel]?.id] && Object.keys(room.overrides[room.members[sel].id]).length > 0;
  const who = room.kind === "bridesmaids" ? "bridesmaid" : "groomsman";
  return (
    <div className="mb-3 flex flex-col gap-2">
      <div role="radiogroup" aria-label="Who your changes apply to" className="grid grid-cols-2 rounded-pill border border-border bg-surface p-1 text-sm font-medium">
        {(["all", "one"] as Mode[]).map((m) => (
          <button key={m} type="button" role="radio" aria-checked={mode === m} onClick={() => setMode(m)}
            className="truncate rounded-pill px-3 py-2 text-text-muted transition aria-checked:bg-primary aria-checked:text-on-primary">
            {m === "all" ? "Everyone" : `Just ${name}`}
          </button>
        ))}
      </div>
      <p className="text-xs text-text-muted">
        {mode === "all"
          ? changed ? `Changes go to every ${who}. ${changed} ${changed === 1 ? "person keeps" : "people keep"} their own touches unless you change the same thing.` : `Changes go to every ${who}. Tap anyone on stage to dress just them.`
          : <>Changing only <span className="font-medium text-text">{name}</span>. Tap anyone on stage to switch.</>}
        {mode === "one" && mine && <button type="button" className="ml-1 text-primary underline-offset-2 hover:underline" onClick={() => onMatch(false)}>Match everyone</button>}
        {mode === "all" && changed > 0 && <button type="button" className="ml-1 text-primary underline-offset-2 hover:underline" onClick={() => onMatch(true)}>Make them all match</button>}
      </p>
    </div>
  );
}

function RevealPanel({ room, props, shots, onShot, onDownload, noGl, adding, planState, onAdd, onReplay }: {
  room: Room; props: AttireRoomProps; shots: string[]; onShot: () => void; onDownload: (u: string, i: number) => void; noGl: boolean;
  adding: boolean; planState: { done: boolean; msg: string } | null; onAdd: () => void; onReplay: () => void;
}) {
  const lines = costLines(room);
  const total = costRange(room);
  const couple = coupleCost(room);
  const partyRoom = room.kind === "bridesmaids" || room.kind === "groomsmen";
  const desc = room.kind === "gown" ? describeGown(room.gown) : room.kind === "suit" ? describeSuit(room.suit)
    : room.kind === "bridesmaids" ? `${room.members.length} bridesmaids: ${describeGown(room.base, false)}` : `${room.members.length} groomsmen: ${describeSuit(room.base)}`;
  const tasks = planTasks(room);
  const b = props.budget;
  const left = b ? b.target - b.committed : null;
  const over = b && left != null && couple.high > left ? couple.high - Math.max(left, 0) : 0;
  return (
    <div className="pb-2">
      <p className="mb-3 text-[15px] leading-snug text-text first-letter:uppercase">{desc}.</p>

      {!noGl && (
        <section className="mb-5">
          <div className="mb-2 flex items-center justify-between">
            <h3 className="text-[13px] font-semibold text-text">Photos</h3>
            <button type="button" className="text-xs text-primary hover:underline" onClick={onReplay}>Play the reveal again</button>
          </div>
          <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
            <button type="button" onClick={onShot} className="grid h-28 w-20 shrink-0 place-items-center rounded-[12px] border border-dashed border-border bg-surface text-xs text-text-muted transition active:scale-95">
              <span className="flex flex-col items-center gap-1"><Camera size={18} /> Take one</span>
            </button>
            {shots.map((u, i) => (
              <button key={u.slice(-40) + i} type="button" onClick={() => onDownload(u, i)} className="group relative h-28 w-20 shrink-0 overflow-hidden rounded-[12px] shadow-sm" aria-label={`Save photo ${i + 1}`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={u} alt="" className="size-full object-cover" />
                <span className="absolute right-1 bottom-1 grid size-6 place-items-center rounded-full bg-white/90 text-[#1E2430]"><Download size={13} /></span>
              </button>
            ))}
          </div>
          <p className="mt-1 text-[11px] text-text-muted">Turn the camera, then take a photo. Tap a photo to save it.</p>
        </section>
      )}

      <section className="mb-5">
        <h3 className="mb-2 text-[13px] font-semibold text-text">What it usually costs</h3>
        <ul className="divide-y divide-border/70 rounded-[14px] border border-border bg-surface text-sm">
          {lines.map((l) => (
            <li key={l.label} className="flex items-baseline justify-between gap-3 px-3 py-2">
              <span className="text-text-muted">{l.label}</span>
              <span className="shrink-0 tabular-nums text-text">{moneyRange(l)}</span>
            </li>
          ))}
          <li className="flex items-baseline justify-between gap-3 px-3 py-2 font-medium">
            <span>Total</span><span className="tabular-nums">{moneyRange(total)}</span>
          </li>
        </ul>
        {partyRoom && <p className="mt-1.5 text-xs text-text-muted">Usually the party pays for their own outfits. Your share is the flowers: <span className="font-medium text-text">{moneyRange(couple)}</span>.</p>}
        {b && b.target > 0 && (
          <p className="mt-2 text-xs text-text-muted">
            Your attire budget is <span className="font-medium text-text">{money(b.target)}</span>{b.committed > 0 ? <>, with {money(b.committed)} already booked</> : null}.{" "}
            {over > 0
              ? <span className="font-medium text-[var(--color-brass-deep)]">At the high end this runs about {money(over)} past it.</span>
              : <span>This fits.</span>}
            {" "}Your budget won&apos;t change unless you change it.
          </p>
        )}
        <p className="mt-1 text-[11px] text-text-muted">Typical US prices. Shops near you may differ.</p>
      </section>

      <section className="mb-2">
        <h3 className="mb-2 text-[13px] font-semibold text-text">Make it happen</h3>
        <ul className="mb-3 space-y-1.5 text-sm">
          {tasks.map((t) => {
            const due = dueDate(props.weddingDate, t.offsetDays, props.today);
            return (
              <li key={t.key} className="flex items-baseline justify-between gap-3">
                <span className="flex items-baseline gap-2 text-text"><span className="size-1.5 shrink-0 translate-y-[-2px] rounded-full bg-[var(--color-brass)]" aria-hidden />{t.title}</span>
                <span className="shrink-0 text-xs text-text-muted tabular-nums">{due ? new Date(`${due}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }) : `${Math.round(-t.offsetDays / 30)} mo before`}</span>
              </li>
            );
          })}
        </ul>
        {planState?.done ? (
          <div role="status" className="flex items-center justify-between gap-2 rounded-[12px] bg-[color-mix(in_srgb,var(--color-brass)_14%,var(--surface))] px-3 py-2 text-sm text-text">
            <span className="flex items-center gap-1.5"><Check size={16} className="text-[var(--color-brass-deep)]" /> {planState.msg}</span>
            <Link href={props.planHref} className="shrink-0 font-medium text-primary hover:underline">See plan</Link>
          </div>
        ) : props.canEdit ? (
          <>
            <button type="button" className="btn btn-secondary w-full" onClick={onAdd} disabled={adding}>{adding ? "Adding…" : "Add these to my plan"}</button>
            {planState && !planState.done && <p role="alert" className="mt-1.5 text-xs text-text">{planState.msg}</p>}
          </>
        ) : (
          <p className="text-xs text-text-muted">You can look around here, but only the couple and their planners can add to the plan.</p>
        )}
      </section>
    </div>
  );
}
