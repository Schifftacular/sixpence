"use client";
// Tactile controls for the fitting rooms: big option cards, swatches, sliders and steppers.
// Every control plays a small sound and a short buzz (where the phone allows) when used.
import { Check, Minus, Plus } from "lucide-react";
import { colorName } from "@/lib/attire/model";
import { sfx } from "./sound";

const buzz = (ms = 6) => { try { navigator.vibrate?.(ms); } catch { /* not supported */ } };

export function Section({ label, children, aside }: { label: string; children: React.ReactNode; aside?: React.ReactNode }) {
  return (
    <section className="mb-4">
      <div className="mb-2 flex items-baseline justify-between gap-2">
        <h3 className="text-[13px] font-semibold text-text">{label}</h3>
        {aside ? <span className="text-xs text-text-muted">{aside}</span> : null}
      </div>
      {children}
    </section>
  );
}

/** A row of big option cards. On phones it scrolls sideways; on desktop it wraps into a grid. */
export function Cards<K extends string>({ options, value, onPick, art, sound = "tick", cols = 3 }: {
  options: { key: K; name: string; sub?: string }[];
  value: K;
  onPick: (k: K) => void;
  art?: (k: K) => React.ReactNode;
  sound?: keyof typeof sfx;
  cols?: 2 | 3 | 4;
}) {
  const grid = cols === 4 ? "lg:grid-cols-4" : cols === 2 ? "lg:grid-cols-2" : "lg:grid-cols-3";
  return (
    <div className={`-mx-4 flex snap-x gap-2.5 overflow-x-auto px-4 pt-1 pb-2 lg:mx-0 lg:grid ${grid} lg:overflow-visible lg:px-0`}>
      {options.map((o) => {
        const on = o.key === value;
        return (
          <button key={o.key} type="button" aria-pressed={on}
            onClick={() => { if (!on) { sfx[sound](); buzz(); } onPick(o.key); }}
            className={`group relative flex w-[104px] shrink-0 snap-start flex-col items-center gap-1 rounded-[14px] border bg-surface px-2 pt-2 pb-2.5 text-center transition-[transform,box-shadow,border-color] duration-200 ease-[cubic-bezier(.3,1.4,.5,1)] active:scale-[0.96] lg:w-auto ${on ? "border-[var(--color-brass)] shadow-[0_6px_18px_rgba(200,144,46,0.22)] -translate-y-0.5" : "border-border hover:-translate-y-0.5 hover:shadow-[0_6px_16px_rgba(30,36,48,0.10)]"}`}>
            {art ? <span className="grid h-[84px] w-full place-items-center overflow-hidden rounded-[10px] bg-[radial-gradient(ellipse_at_50%_35%,#fffdf9,#f1e9de)]">{art(o.key)}</span> : null}
            <span className="text-[13px] leading-tight font-medium text-text">{o.name}</span>
            {o.sub ? <span className="text-[11px] leading-tight text-text-muted">{o.sub}</span> : null}
            {on ? <span className="absolute top-1.5 right-1.5 grid size-5 place-items-center rounded-full bg-[var(--color-brass)] text-white shadow"><Check size={12} strokeWidth={3} /></span> : null}
          </button>
        );
      })}
    </div>
  );
}

/** Text-only choices as pills. */
export function Pills<K extends string>({ options, value, onPick }: { options: { key: K; name: string }[]; value: K; onPick: (k: K) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((o) => (
        <button key={o.key} type="button" aria-pressed={o.key === value}
          onClick={() => { if (o.key !== value) { sfx.tick(); buzz(); } onPick(o.key); }}
          className="min-h-9 rounded-pill border border-border bg-surface px-3.5 text-sm font-medium text-text-muted transition active:scale-95 aria-pressed:border-[var(--color-brass)] aria-pressed:bg-[color-mix(in_srgb,var(--color-brass)_14%,var(--surface))] aria-pressed:text-text">
          {o.name}
        </button>
      ))}
    </div>
  );
}

/** Color swatches as little fabric buttons, with an optional custom picker at the end. */
export function Swatches({ colors, value, onPick, custom = true, size = 38 }: { colors: { name: string; hex: string }[]; value: string; onPick: (hex: string, coalesce?: string) => void; custom?: boolean; size?: number }) {
  const known = colors.some((c) => c.hex.toUpperCase() === value.toUpperCase());
  return (
    <div className="flex flex-wrap items-center gap-2">
      {colors.map((c) => {
        const on = c.hex.toUpperCase() === value.toUpperCase();
        return (
          <button key={c.hex} type="button" onClick={() => { if (!on) { sfx.swish(); buzz(); } onPick(c.hex); }} aria-pressed={on} aria-label={c.name} title={c.name}
            style={{ width: size, height: size, background: `radial-gradient(circle at 32% 28%, rgba(255,255,255,0.55), rgba(255,255,255,0) 46%), ${c.hex}` }}
            className={`rounded-full border transition-[transform,box-shadow] duration-200 ease-[cubic-bezier(.3,1.4,.5,1)] active:scale-90 ${on ? "scale-110 border-white shadow-[0_0_0_2.5px_var(--color-brass),0_4px_10px_rgba(0,0,0,0.18)]" : "border-black/10 shadow-[inset_0_-2px_4px_rgba(0,0,0,0.12)] hover:scale-105"}`} />
        );
      })}
      {custom && (
        <label className={`relative grid cursor-pointer place-items-center rounded-full border border-dashed border-border text-[10px] text-text-muted ${!known ? "shadow-[0_0_0_2.5px_var(--color-brass)]" : ""}`} style={{ width: size, height: size, background: !known ? value : undefined }} title="Any color">
          {known ? "Any" : null}
          <input type="color" value={value} onChange={(e) => onPick(e.target.value.toUpperCase(), "custom-color")} className="absolute inset-0 cursor-pointer opacity-0" aria-label="Pick any color" />
        </label>
      )}
      <span className="ml-1 text-xs text-text-muted">{colorName(value)}</span>
    </div>
  );
}

export function Slider({ value, onChange, left, right, label, min = 0, max = 1, step = 0.01, coalesce }: { value: number; onChange: (v: number, coalesce?: string) => void; left: string; right: string; label: string; min?: number; max?: number; step?: number; coalesce: string }) {
  const pct = ((value - min) / (max - min)) * 100;
  return (
    <div>
      <input type="range" min={min} max={max} step={step} value={value} aria-label={label}
        onChange={(e) => onChange(Number(e.target.value), coalesce)}
        className="attire-range w-full" style={{ ["--pct" as string]: `${pct}%` }} />
      <div className="mt-0.5 flex justify-between text-[11px] text-text-muted"><span>{left}</span><span>{right}</span></div>
    </div>
  );
}

export function Stepper({ value, onChange, min = 1, max = 10, label }: { value: number; onChange: (n: number) => void; min?: number; max?: number; label: string }) {
  return (
    <div className="inline-flex items-center gap-1 rounded-pill border border-border bg-surface p-1" role="group" aria-label={label}>
      <button type="button" className="grid size-10 place-items-center rounded-full active:scale-90 enabled:hover:bg-primary-soft disabled:opacity-40" disabled={value <= min} aria-label={`Fewer ${label}`} onClick={() => { sfx.tick(); onChange(value - 1); }}><Minus size={16} /></button>
      <span className="min-w-8 text-center text-lg font-semibold tabular-nums">{value}</span>
      <button type="button" className="grid size-10 place-items-center rounded-full active:scale-90 enabled:hover:bg-primary-soft disabled:opacity-40" disabled={value >= max} aria-label={`More ${label}`} onClick={() => { sfx.tick(); onChange(value + 1); }}><Plus size={16} /></button>
    </div>
  );
}

export function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} onClick={() => { sfx.tick(); onChange(!on); }} className="flex min-h-10 items-center gap-3 text-sm text-text">
      <span className={`relative h-6 w-10 rounded-full transition ${on ? "bg-[var(--color-brass)]" : "bg-border"}`}>
        <span className={`absolute top-0.5 size-5 rounded-full bg-white shadow transition-[left] duration-200 ${on ? "left-[18px]" : "left-0.5"}`} />
      </span>
      {label}
    </button>
  );
}
