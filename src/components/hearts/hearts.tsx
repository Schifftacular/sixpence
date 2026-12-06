"use client";
// "You both loved it". Each partner's hearts are visible to the other; a thing you both love is a match.
// One provider per wedding (in the app shell) holds every heart, so any card can say "Ariel loved this"
// without its page loading anything. Taps are optimistic and settle with the server's answer.
import { Heart } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { setHeart } from "@/actions/boards";
import { capture } from "@/lib/analytics/client";
import { heartState, loversLine, matchKeyOf, newMatchesSince, type HeartItem, type HeartPayload, type HeartState, type Lover } from "@/lib/hearts";
import type { HeartsData } from "@/lib/hearts-server";

type Hearts = { userId: string; at: string }[];
type Toast = { id: number; tone: "match" | "info" | "error"; text: string; href?: string; cta?: string };

type Ctx = {
  me: string | null;
  partner: Lover | null;
  weddingId: string;
  heartsFor: (key: string) => Hearts;
  toggle: (item: HeartItem, origin?: HTMLElement | null) => void;
  pending: (key: string) => boolean;
};

const HeartsCtx = createContext<Ctx | null>(null);

export function useHearts() {
  return useContext(HeartsCtx);
}

const SEEN_KEY = (w: string) => `sixpence.matches.seen.${w}`;

export function HeartsProvider({ weddingId, data, children, act = setHeart }: { weddingId: string; data: HeartsData; children: React.ReactNode; /** Dev previews pass a stand-in. */ act?: typeof setHeart }) {
  const router = useRouter();
  const pathname = usePathname();
  const [local, setLocal] = useState<Record<string, Hearts>>({});
  const [busy, setBusy] = useState<Record<string, true>>({});
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [burst, setBurst] = useState<{ id: number; x: number; y: number } | null>(null);
  const seq = useRef(0);

  // Server truth, overlaid with taps that haven't come back yet.
  const server = useMemo(() => Object.fromEntries(data.items.map((i) => [i.key, i.hearts])), [data.items]);
  const heartsFor = useCallback((key: string) => local[key] ?? server[key] ?? [], [local, server]);
  // Once fresh server data arrives, drop overlays for keys that aren't mid-flight (adjusting state during render).
  const [seenData, setSeenData] = useState(data);
  if (seenData !== data) {
    setSeenData(data);
    setLocal((l) => Object.fromEntries(Object.entries(l).filter(([k]) => busy[k])));
  }

  const partner = useMemo(() => data.partners.find((p) => !p.me) ?? null, [data.partners]);
  const partnerName = partner?.name ?? "Your partner";

  const toast = useCallback((t: Omit<Toast, "id">) => {
    const id = ++seq.current;
    setToasts((ts) => [...ts.slice(-1), { ...t, id }]);
    window.setTimeout(() => setToasts((ts) => ts.filter((x) => x.id !== id)), t.tone === "match" ? 5200 : 4000);
  }, []);

  const celebrate = useCallback((origin?: HTMLElement | null) => {
    const r = origin?.getBoundingClientRect();
    const id = ++seq.current;
    setBurst({ id, x: r ? r.left + r.width / 2 : window.innerWidth / 2, y: r ? r.top + r.height / 2 : window.innerHeight / 2 });
    window.setTimeout(() => setBurst((b) => (b?.id === id ? null : b)), 1100);
    try { navigator.vibrate?.([12, 60, 18]); } catch { /* not supported */ }
  }, []);

  const toggle = useCallback((item: HeartItem, origin?: HTMLElement | null) => {
    const me = data.me;
    if (!me) return;
    const key = matchKeyOf(item);
    if (busy[key]) return;
    const before = local[key] ?? server[key] ?? [];
    const on = !before.some((h) => h.userId === me);
    const optimistic = on ? [...before, { userId: me, at: new Date().toISOString() }] : before.filter((h) => h.userId !== me);
    const willMatch = on && heartState(optimistic, me) === "both";
    setLocal((l) => ({ ...l, [key]: optimistic }));
    setBusy((b) => ({ ...b, [key]: true }));
    if (willMatch) {
      celebrate(origin);
      toast({ tone: "match", text: `You and ${partnerName} both loved this`, href: `/w/${weddingId}/explore/saved#both`, cta: "See matches" });
    }
    capture(on ? "heart.added" : "heart.removed", { kind: item.kind, partner_loved: before.some((h) => h.userId !== me) });
    void act({ item: { ...item, weddingId }, on }).then((res) => {
      setBusy((b) => { const n = { ...b }; delete n[key]; return n; });
      if (!res.ok) {
        setLocal((l) => ({ ...l, [key]: before }));
        toast({ tone: "error", text: res.error });
        return;
      }
      setLocal((l) => ({ ...l, [key]: res.data.hearts }));
      if (res.data.matched && !willMatch) {
        celebrate(origin);
        toast({ tone: "match", text: `You and ${partnerName} both loved this`, href: `/w/${weddingId}/explore/saved#both`, cta: "See matches" });
      }
      if (res.data.matched) { try { localStorage.setItem(SEEN_KEY(weddingId), new Date().toISOString()); } catch { /* private mode */ } }
    });
  }, [act, busy, celebrate, data.me, local, partnerName, server, toast, weddingId]);

  // Matches that happened while you were away: one quiet line, once.
  const caughtUp = useRef(false);
  useEffect(() => {
    if (caughtUp.current || !data.me || !partner) return;
    caughtUp.current = true;
    let since: string | null = null;
    try { since = localStorage.getItem(SEEN_KEY(weddingId)); } catch { /* private mode */ }
    const now = new Date().toISOString();
    try { localStorage.setItem(SEEN_KEY(weddingId), now); } catch { /* private mode */ }
    if (!since) return;
    // Only matches your partner completed count as news; ones you completed, you already saw.
    const theirs = data.items.filter((i) => {
      const sorted = [...i.hearts].sort((a, b) => a.at.localeCompare(b.at));
      return sorted.length >= 2 && sorted[1].userId !== data.me;
    });
    const n = newMatchesSince(theirs, since);
    if (n > 0) {
      const t = window.setTimeout(() => toast({ tone: "match", text: n === 1 ? `${partner.name} loved something you loved` : `${partner.name} matched ${n} things you loved`, href: `/w/${weddingId}/explore/saved#both`, cta: "See them" }), 900);
      return () => window.clearTimeout(t);
    }
  }, [data.items, data.me, partner, toast, weddingId]);

  // Pick up your partner's hearts when you come back to the tab, on Explore pages only.
  const lastRefresh = useRef(0);
  useEffect(() => {
    if (!pathname.includes("/explore")) return;
    const onVis = () => {
      if (document.visibilityState !== "visible" || Date.now() - lastRefresh.current < 20000) return;
      lastRefresh.current = Date.now();
      router.refresh();
    };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [pathname, router]);

  const value = useMemo<Ctx>(() => ({ me: data.me, partner, weddingId, heartsFor, toggle, pending: (k) => !!busy[k] }), [busy, data.me, heartsFor, partner, toggle, weddingId]);

  return (
    <HeartsCtx.Provider value={value}>
      {children}
      {burst && <Burst key={burst.id} x={burst.x} y={burst.y} />}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-[max(env(safe-area-inset-bottom),16px)] z-[60] flex flex-col items-center gap-2 px-4">
        {toasts.map((t) => (
          <div key={t.id} role={t.tone === "error" ? "alert" : "status"}
            className={`heart-toast pointer-events-auto flex max-w-md items-center gap-3 rounded-full py-2 pr-2 pl-3 text-sm shadow-[0_12px_32px_rgba(30,36,48,0.22)] ${t.tone === "match" ? "bg-[var(--color-ink)] text-[var(--color-linen)]" : "bg-surface text-text ring-1 ring-border"}`}>
            {t.tone === "match" ? <TwoHearts size={22} className="shrink-0 text-[var(--color-brass)]" /> : <Heart size={16} className="shrink-0 text-text-muted" />}
            <span className="min-w-0 py-1 font-medium text-balance">{t.text}</span>
            {t.href && t.cta ? (
              <Link href={t.href} className="shrink-0 rounded-full bg-[var(--color-brass)] px-3 py-1.5 text-xs font-semibold text-[var(--color-ink)] hover:brightness-105">{t.cta}</Link>
            ) : <span className="w-2" />}
          </div>
        ))}
      </div>
    </HeartsCtx.Provider>
  );
}

/** Two overlapping hearts: the mark for "you both loved this". Authored, so it sits with lucide's stroke. */
export function TwoHearts({ size = 18, className = "", filled = true }: { size?: number; className?: string; filled?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 28 24" aria-hidden className={className}>
      <path d="M9.6 20.2 3.4 14C1.2 11.8 1.2 8.3 3.4 6.2a4.6 4.6 0 0 1 6.2-.2 4.6 4.6 0 0 1 6.2.2c2.2 2.1 2.2 5.6 0 7.8z"
        fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinejoin="round" />
      <path d="M18.4 21.4 12.2 15.2c-2.2-2.2-2.2-5.7 0-7.8a4.6 4.6 0 0 1 6.2-.2 4.6 4.6 0 0 1 6.2.2c2.2 2.1 2.2 5.6 0 7.8z"
        fill={filled ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.9" strokeLinejoin="round" />
    </svg>
  );
}

/** A dozen small hearts thrown out from the button, then gone. Skipped with reduced motion. */
function Burst({ x, y }: { x: number; y: number }) {
  const bits = useMemo(() => Array.from({ length: 14 }, (_, i) => {
    const a = (i / 14) * Math.PI * 2 + (i % 2 ? 0.22 : -0.12);
    const d = 58 + (i % 3) * 24;
    return { dx: Math.cos(a) * d, dy: Math.sin(a) * d - 18, s: 0.8 + (i % 4) * 0.22, delay: (i % 3) * 35, brass: i % 3 !== 1, rot: (i % 2 ? 1 : -1) * (12 + i * 3) };
  }), []);
  return (
    <div aria-hidden className="pointer-events-none fixed z-[70] motion-reduce:hidden" style={{ left: x, top: y }}>
      <span className="heart-ring absolute -left-6 -top-6 size-12 rounded-full border-2 border-[var(--color-brass)]" />
      {bits.map((b, i) => (
        <svg key={i} viewBox="0 0 24 24" width={20} height={20} className="heart-bit absolute -left-2.5 -top-2.5 drop-shadow-[0_2px_3px_rgba(30,36,48,0.25)]"
          style={{ ["--dx" as string]: `${b.dx}px`, ["--dy" as string]: `${b.dy}px`, ["--s" as string]: b.s, ["--r" as string]: `${b.rot}deg`, animationDelay: `${b.delay}ms`, color: b.brass ? "var(--color-brass)" : "var(--color-blush)" }}>
          <path d="M12 21 4.5 13.6A5 5 0 0 1 12 6.9a5 5 0 0 1 7.5 6.7z" fill="currentColor" />
        </svg>
      ))}
    </div>
  );
}

/** Small round initial for whoever loved it. */
export function LoverDot({ name, className = "" }: { name: string; className?: string }) {
  return (
    <span aria-hidden className={`grid size-[18px] place-items-center rounded-full bg-[var(--color-blush)] text-[10px] leading-none font-semibold text-[var(--color-ink)] ring-2 ring-surface ${className}`}>
      {name.trim().charAt(0).toUpperCase() || "P"}
    </span>
  );
}

function labelFor(state: HeartState, partnerName: string) {
  switch (state) {
    case "both": return "You both loved this. Tap to take your heart off";
    case "me": return "You loved this. Tap to take your heart off";
    case "partner": return `${partnerName} loved this. Tap to love it too`;
    default: return "Love this";
  }
}

/**
 * The heart on every card. Shows your heart, your partner's initial when they loved it,
 * and two brass hearts when you both did. `compact` is the round button that sits on photos.
 */
export function HeartButton({ item, compact = false, className = "", getPayload, tone = "light", quiet = false }: {
  item: HeartItem; compact?: boolean; className?: string;
  /** Leave out the partner's initial when the card already says who loved it. */
  quiet?: boolean;
  /** Built only when someone hearts it, e.g. a picture of a studio design. */
  getPayload?: () => Promise<HeartPayload | undefined>;
  tone?: "light" | "dark";
}) {
  const h = useHearts();
  const ref = useRef<HTMLButtonElement>(null);
  const [preparing, setPreparing] = useState(false);
  if (!h || !h.me) return null;
  const tap = async () => {
    if (preparing) return;
    const mine0 = h.heartsFor(matchKeyOf(item)).some((x) => x.userId === h.me);
    if (getPayload && !mine0) {
      setPreparing(true);
      const payload = await getPayload().catch(() => undefined);
      setPreparing(false);
      h.toggle(payload ? { ...item, payload } : item, ref.current);
    } else h.toggle(item, ref.current);
  };
  const key = matchKeyOf(item);
  const hearts = h.heartsFor(key);
  const state = heartState(hearts, h.me);
  const partnerName = h.partner?.name ?? "Your partner";
  const mine = state === "me" || state === "both";
  const label = labelFor(state, partnerName);

  if (compact) {
    return (
      <button ref={ref} type="button" aria-pressed={mine} aria-busy={preparing} aria-label={label} title={loversLine(state, partnerName) || "Love this"}
        onClick={(e) => { e.preventDefault(); e.stopPropagation(); void tap(); }}
        className={`heart-btn relative grid size-10 place-items-center rounded-full shadow-float transition-[background-color,transform] duration-200 active:scale-90 ${state === "both" ? "bg-[var(--color-ink)] text-[var(--color-brass)]" : tone === "dark" ? "bg-white/12 text-white hover:bg-white/20" : "bg-surface/95 text-primary hover:bg-surface"} ${className}`}
        data-state={state}>
        {state === "both" ? <TwoHearts size={20} className="heart-pop" /> : <Heart size={18} fill={mine ? "currentColor" : "none"} strokeWidth={1.9} className={mine ? "heart-pop" : ""} />}
        {state === "partner" && !quiet && <LoverDot name={partnerName} className="absolute -right-1 -bottom-1" />}
      </button>
    );
  }

  return (
    <span className={`inline-flex flex-wrap items-center gap-2 ${className}`}>
      <button ref={ref} type="button" aria-pressed={mine} aria-busy={preparing} onClick={() => void tap()} data-state={state}
        className={`heart-btn btn btn-sm gap-2 transition-colors ${state === "both" ? "bg-[var(--color-ink)] text-[var(--color-linen)] hover:brightness-110" : mine ? "btn-secondary text-primary" : "btn-secondary"}`}>
        {state === "both" ? <TwoHearts size={20} className="heart-pop text-[var(--color-brass)]" /> : <Heart size={16} fill={mine ? "currentColor" : "none"} className={mine ? "heart-pop text-primary" : ""} />}
        {state === "both" ? "You both love it" : state === "me" ? "You love it" : state === "partner" ? "Love it too" : "Love it"}
      </button>
      {state === "partner" && (
        <span className="inline-flex items-center gap-1.5 text-sm text-text-muted"><LoverDot name={partnerName} />{partnerName} loved this</span>
      )}
      {state === "me" && h.partner && <span className="text-sm text-text-muted">{partnerName} will see it</span>}
    </span>
  );
}

/** "Ariel loved this" line for cards that aren't hearted from here (Saved, lists). */
export function LoversLine({ matchKey, className = "" }: { matchKey: string; className?: string }) {
  const h = useHearts();
  if (!h || !h.me) return null;
  const state = heartState(h.heartsFor(matchKey), h.me);
  if (state === "none") return null;
  const partnerName = h.partner?.name ?? "Your partner";
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs ${state === "both" ? "font-semibold text-[var(--accent-text)]" : "text-text-muted"} ${className}`}>
      {state === "both" ? <TwoHearts size={15} className="text-[var(--color-brass)]" /> : state === "partner" ? <LoverDot name={partnerName} /> : <Heart size={12} fill="currentColor" className="text-primary" />}
      {loversLine(state, partnerName)}
    </span>
  );
}
