"use client";
// The start screen, the reveal's buttons, and the three sheets behind them: photo, saved versions and the shopping list.
import { ArrowLeft, Camera, Copy, ListChecks, Play, Save, Shuffle, Trash2 } from "lucide-react";
import { useState, useTransition } from "react";
import { HeartButton, LoversLine } from "@/components/hearts/hearts";
import { shrinkPicture } from "@/lib/thumb";
import { removeTableDesign, saveTableDesign, type SavedDesign } from "@/actions/studio";
import { RECIPES, parseDesign, type Design } from "@/lib/studio/design";
import { reflow } from "@/lib/studio/items";
import { WHOLE_LOOKS, variations, type Variation, type WholeLook } from "@/lib/studio/looks";
import { shoppingList, shoppingText, type ShopFocus } from "@/lib/studio/shopping";
import type { Shot } from "./scene";

const LOOK_THUMB: Record<string, string> = {
  candlelit: "radial-gradient(circle at 50% 80%,#ffcf8a 0%,#b98a4e 35%,#3a3128 100%)",
  "garden-glow": "radial-gradient(circle at 50% 80%,#ffe1c4 0%,#efcfc4 40%,#4c6b3a 100%)",
  "modern-minimal": "radial-gradient(circle at 50% 80%,#f1f1ee 0%,#6b6d72 45%,#17171a 100%)",
  "grand-romance": "radial-gradient(circle at 50% 80%,#ffd9a0 0%,#c99a92 40%,#2b3550 100%)",
  "rustic-bistro": "radial-gradient(circle at 50% 80%,#ffbf6a 0%,#8a5a36 45%,#22170f 100%)",
};

// ---------- Start ----------

export function StartPanel({ picked, onPick, onSurprise, onStart }: { picked: string | null; onPick: (l: WholeLook) => void; onSurprise: () => void; onStart: () => void }) {
  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-2">
        {WHOLE_LOOKS.map((l) => (
          <button key={l.key} type="button" aria-pressed={picked === l.key} onClick={() => onPick(l)}
            className={`flex flex-col gap-1.5 rounded-md border bg-surface p-2.5 text-left transition ${picked === l.key ? "border-primary ring-2 ring-primary/30" : "border-border hover:border-primary/50"}`}>
            <span className="block h-14 w-full rounded-sm" style={{ background: LOOK_THUMB[l.key] }} />
            <span className="text-sm leading-tight font-medium text-text">{l.name}</span>
            <span className="text-xs leading-tight text-text-muted">{l.blurb}</span>
          </button>
        ))}
        <button type="button" onClick={onSurprise} aria-pressed={picked === "surprise"}
          className={`flex flex-col items-start gap-1.5 rounded-md border border-dashed bg-surface p-2.5 text-left ${picked === "surprise" ? "border-primary ring-2 ring-primary/30" : "border-border hover:border-primary/50"}`}>
          <span className="grid h-14 w-full place-items-center rounded-sm bg-primary-soft text-primary"><Shuffle size={22} /></span>
          <span className="text-sm leading-tight font-medium text-text">Surprise me</span>
          <span className="text-xs leading-tight text-text-muted">A new mix every tap</span>
        </button>
      </div>
      <button type="button" className="btn btn-primary" onClick={onStart}>Start with this</button>
      <p className="text-center text-xs text-text-muted">You can change every piece afterwards.</p>
    </div>
  );
}

// ---------- Reveal ----------

export type SheetKey = "photo" | "saved" | "list";

export function RevealPanel({ playing, onReplay, onWipe, onOpen, onKeepEditing }: { playing: boolean; onReplay: () => void; onWipe: () => void; onOpen: (s: SheetKey) => void; onKeepEditing: () => void }) {
  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-3 gap-2">
        <button type="button" className="btn btn-secondary flex-col gap-1 py-3" onClick={() => onOpen("photo")}><Camera size={20} /> Photo</button>
        <button type="button" className="btn btn-secondary flex-col gap-1 py-3" onClick={() => onOpen("saved")}><Save size={20} /> Save</button>
        <button type="button" className="btn btn-secondary flex-col gap-1 py-3" onClick={() => onOpen("list")}><ListChecks size={20} /> Get list</button>
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn btn-quiet btn-sm" onClick={onReplay} disabled={playing}><Play size={15} /> Play it again</button>
        <button type="button" className="btn btn-quiet btn-sm" onClick={onWipe} disabled={playing}>Before and after</button>
      </div>
      <button type="button" className="btn btn-primary" onClick={onKeepEditing}>Keep editing</button>
    </div>
  );
}

function SheetHead({ title, onBack, children }: { title: string; onBack: () => void; children?: React.ReactNode }) {
  return (
    <div className="mb-3 flex items-center gap-2">
      <button type="button" className="grid size-9 shrink-0 place-items-center rounded-full hover:bg-primary-soft" onClick={onBack} aria-label="Back"><ArrowLeft size={18} /></button>
      <h2 className="font-display min-w-0 flex-1 text-xl leading-tight text-text">{title}</h2>
      {children}
    </div>
  );
}

// ---------- Photo ----------

const SHOTS: { key: Shot; name: string }[] = [
  { key: "guest", name: "Guest's seat" }, { key: "overhead", name: "Overhead" }, { key: "hero", name: "Whole table" }, { key: "detail", name: "Place setting" },
];

export function PhotoSheet({ recipe, onShot, onMood, onSave, onBack }: { recipe: string | null; onShot: (s: Shot) => void; onMood: (key: string) => void; onSave: () => void; onBack: () => void }) {
  const [shot, setShot] = useState<Shot>("guest");
  return (
    <div>
      <SheetHead title="Photo" onBack={onBack} />
      <p className="label">Shot</p>
      <div className="mb-3 flex flex-wrap gap-2">
        {SHOTS.map((s) => <button key={s.key} type="button" className="chip chip-toggle" aria-pressed={shot === s.key} onClick={() => { setShot(s.key); onShot(s.key); }}>{s.name}</button>)}
      </div>
      <p className="label">Mood</p>
      <div className="mb-4 flex flex-wrap gap-2">
        {RECIPES.map((r) => <button key={r.key} type="button" className="chip chip-toggle" aria-pressed={recipe === r.key} onClick={() => onMood(r.key)}>{r.name}</button>)}
      </div>
      <p className="hint mb-3">Drag the picture to frame it yourself. The mood is part of your design, so the photo always matches it.</p>
      <button type="button" className="btn btn-primary w-full" onClick={onSave}><Camera size={16} /> Save this picture</button>
    </div>
  );
}

// ---------- Shopping list ----------

export function ShoppingSheet({ design, onFocus, onBack, onCopied }: { design: Design; onFocus: (k: ShopFocus) => void; onBack: () => void; onCopied: (ok: boolean) => void }) {
  const groups = shoppingList(design);
  const copy = async () => {
    try { await navigator.clipboard.writeText(shoppingText(design)); onCopied(true); } catch { onCopied(false); }
  };
  return (
    <div>
      <SheetHead title="Shopping list" onBack={onBack}>
        <button type="button" className="btn btn-secondary btn-sm" onClick={copy}><Copy size={15} /> Copy</button>
      </SheetHead>
      <p className="hint mb-3">Counted across all your tables. Tap a line to see it on the table.</p>
      <div className="flex flex-col gap-4">
        {groups.map((g) => (
          <section key={g.key} aria-label={g.title}>
            <h3 className="eyebrow mb-1">{g.title}</h3>
            <ul className="divide-y divide-border rounded-md border border-border bg-surface">
              {g.rows.map((r) => (
                <li key={r.label}>
                  <button type="button" onClick={() => onFocus(g.key)} className="flex min-h-11 w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm hover:bg-primary-soft">
                    <span>{r.label}</span>
                    <span className="shrink-0 font-medium tabular-nums">{r.qty}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
      <p className="hint mt-3">This is a list to take to rental companies and florists. It doesn&apos;t change your budget.</p>
    </div>
  );
}

// ---------- Saved versions ----------

type Props = {
  weddingId: string; design: Design; saved: SavedDesign[]; setSaved: (s: SavedDesign[]) => void; canSave: boolean;
  /** A picture of a design from the current camera. */
  shoot: (d: Design) => string;
  onOpen: (d: Design, name: string) => void; onBack: () => void; flash: (m: string) => void;
};

export function SavedSheet({ weddingId, design, saved, setSaved, canSave, shoot, onOpen, onBack, flash }: Props) {
  const [name, setName] = useState("");
  const [pending, start] = useTransition();
  const [picked, setPicked] = useState<string[]>([]);
  const [compare, setCompare] = useState<{ name: string; src: string }[] | null>(null);
  const [vars, setVars] = useState<(Variation & { src: string })[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const save = (d: Design, as: string) => start(async () => {
    setError(null);
    const r = await saveTableDesign({ weddingId, name: as.trim() || `Version ${saved.length + 1}`, design: d });
    if (!r.ok) { setError(r.error); return; }
    setSaved([r.data, ...saved]);
    setName("");
    flash("Version saved");
  });
  const remove = (id: string) => start(async () => {
    const r = await removeTableDesign({ id });
    if (!r.ok) { setError(r.error); return; }
    setSaved(saved.filter((s) => s.id !== id));
    setPicked((p) => p.filter((x) => x !== id));
  });
  const toDesign = (s: SavedDesign) => { const d = parseDesign(s.design); return d ? reflow(d) : null; };
  const showCompare = () => {
    const list = picked.map((id) => (id === "now" ? { name: "Now", d: design } : { name: saved.find((s) => s.id === id)?.name ?? "", d: saved.find((s) => s.id === id) ? toDesign(saved.find((s) => s.id === id)!) : null }));
    setCompare(list.filter((x) => x.d).map((x) => ({ name: x.name, src: shoot(x.d!) })));
  };
  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p.slice(-1), id]));

  if (compare) {
    return (
      <div>
        <SheetHead title="Compare" onBack={() => setCompare(null)} />
        <div className="grid grid-cols-2 gap-2">
          {compare.map((c) => (
            <figure key={c.name} className="overflow-hidden rounded-md border border-border bg-surface">
              {/* eslint-disable-next-line @next/next/no-img-element -- a picture made in the browser a moment ago */}
              <img src={c.src} alt={`${c.name}, from the same camera`} className="aspect-[4/5] w-full object-cover" />
              <figcaption className="px-2 py-1.5 text-sm font-medium">{c.name}</figcaption>
            </figure>
          ))}
        </div>
        <p className="hint mt-2">Both pictures are taken from the same spot.</p>
      </div>
    );
  }
  return (
    <div>
      <SheetHead title="Saved versions" onBack={onBack} />
      {canSave ? (
        <form className="mb-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); save(design, name); }}>
          <input className="input min-w-0 flex-1" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} placeholder="Name this version" aria-label="Name this version" />
          <button type="submit" className="btn btn-primary" disabled={pending}><Save size={16} /> Save</button>
        </form>
      ) : (
        <p className="mb-3 rounded-md border border-border bg-surface p-3 text-sm text-text-muted">Named versions aren&apos;t available here. Your design is still saved on this device as you go.</p>
      )}
      {error && <p role="alert" className="mb-3 text-sm text-text">{error}</p>}

      <div className="mb-2 flex items-center justify-between">
        <h3 className="eyebrow">Your versions</h3>
        <button type="button" className="btn btn-secondary btn-sm" disabled={picked.length !== 2} onClick={showCompare}>Compare two</button>
      </div>
      <ul className="mb-4 divide-y divide-border rounded-md border border-border bg-surface">
        {[{ id: "now", name: "What's on screen now", created_at: "" }, ...saved].map((s) => (
          <li key={s.id} className="flex min-h-12 items-center gap-2 px-3 py-1.5 text-sm">
            <input type="checkbox" className="size-4 accent-[var(--primary)]" checked={picked.includes(s.id)} onChange={() => toggle(s.id)} aria-label={`Compare ${s.name}`} />
            <span className="min-w-0 flex-1 truncate">{s.name}</span>
            {s.id !== "now" && (
              <>
                <LoversLine matchKey={`design:table:${s.id}`} className="hidden sm:inline-flex" />
                {canSave && <HeartButton compact className="shrink-0 shadow-none ring-1 ring-border" item={{ kind: "design", title: s.name, matchKey: `design:table:${s.id}` }}
                  getPayload={async () => { const d = toDesign(s as SavedDesign); return { type: "table", designId: s.id, thumb: d ? await shrinkPicture(shoot(d)) : undefined }; }} />}
                <button type="button" className="btn btn-quiet btn-sm" onClick={() => { const d = toDesign(s as SavedDesign); if (d) onOpen(d, s.name); }}>Open</button>
                {canSave && <button type="button" className="grid size-9 place-items-center rounded-full hover:bg-primary-soft" disabled={pending} onClick={() => remove(s.id)} aria-label={`Remove ${s.name}`}><Trash2 size={15} /></button>}
              </>
            )}
          </li>
        ))}
      </ul>
      {!saved.length && <p className="hint -mt-2 mb-4">No named versions yet. Tick two boxes to compare them from the same camera.</p>}

      <div className="mb-2 flex items-center justify-between">
        <h3 className="eyebrow">Variations</h3>
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => setVars(variations(design).map((v) => ({ ...v, src: shoot(v.design) })))}><Shuffle size={15} /> Show me three</button>
      </div>
      {vars ? (
        <div className="grid grid-cols-3 gap-2">
          {vars.map((v) => (
            <figure key={v.name} className="overflow-hidden rounded-md border border-border bg-surface">
              {/* eslint-disable-next-line @next/next/no-img-element -- a picture made in the browser a moment ago */}
              <img src={v.src} alt={v.name} className="aspect-square w-full object-cover" />
              <figcaption className="flex flex-col gap-1 p-1.5 text-xs">
                <span className="font-medium">{v.name}</span>
                <button type="button" className="btn btn-quiet btn-sm justify-start px-0" onClick={() => { onOpen(v.design, v.name); setVars(null); }}>Try it</button>
              </figcaption>
            </figure>
          ))}
        </div>
      ) : <p className="hint">Three close cousins of this design, each changing one thing. Undo brings yours back.</p>}
    </div>
  );
}
