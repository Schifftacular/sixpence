"use client";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { createWebsite, saveWebsite, setWebsiteOptions } from "@/actions/website";
import { FormError, useAction } from "@/components/ui/sheet";
import type { Faq, Fund, Hotel, Registry, ScheduleItem, SiteContent } from "@/lib/website/types";

export function StartWebsite({ weddingId }: { weddingId: string }) {
  const { run, pending, error } = useAction(createWebsite);
  const router = useRouter();
  return (
    <div>
      <button className="btn btn-primary" disabled={pending} onClick={() => run({ weddingId }, () => router.refresh())}>{pending ? "Making it…" : "Make our website"}</button>
      <FormError error={error} />
    </div>
  );
}

/** Publish switch, web address and the address-link switch. */
export function WebsiteOptions({ weddingId, slug, published, collectAddresses, readOnly }: { weddingId: string; slug: string; published: boolean; collectAddresses: boolean; readOnly: boolean }) {
  const { run, pending, error } = useAction(setWebsiteOptions);
  const [s, setS] = useState(slug);
  return (
    <div className="flex flex-col gap-3">
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={published} disabled={readOnly || pending} onChange={(e) => run({ weddingId, published: e.target.checked })} />
        Published (guests with the link can open it)
      </label>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={collectAddresses} disabled={readOnly || pending} onChange={(e) => run({ weddingId, collectAddresses: e.target.checked })} />
        Address link is on (guests can send their mailing address)
      </label>
      <form className="flex items-end gap-2" action={() => run({ weddingId, slug: s })}>
        <div className="flex-1">
          <label className="label" htmlFor="ws-slug">Web address</label>
          <div className="flex items-center gap-1 text-sm"><span className="text-text-muted">/site/</span><input id="ws-slug" className="input flex-1" value={s} onChange={(e) => setS(e.target.value.toLowerCase())} pattern="[a-z0-9][a-z0-9\-]{2,39}" disabled={readOnly} /></div>
        </div>
        {s !== slug && <button className="btn btn-secondary btn-sm" disabled={pending}>Change</button>}
      </form>
      <FormError error={error} />
    </div>
  );
}

type ListProps<T> = { items: T[]; set: (v: T[]) => void; blank: T; addLabel: string; readOnly: boolean; max: number; render: (item: T, patch: (p: Partial<T>) => void, i: number) => React.ReactNode };
function ListEditor<T>({ items, set, blank, addLabel, readOnly, max, render }: ListProps<T>) {
  const move = (i: number, d: number) => { const a = [...items]; const [x] = a.splice(i, 1); a.splice(i + d, 0, x); set(a); };
  return (
    <div className="flex flex-col gap-3">
      {items.map((it, i) => (
        <div key={i} className="card card-pad flex flex-col gap-2">
          {render(it, (p) => set(items.map((x, j) => (j === i ? { ...x, ...p } : x))), i)}
          {!readOnly && (
            <div className="flex justify-end gap-1">
              {i > 0 && <button type="button" className="btn btn-quiet btn-sm" aria-label="Move up" onClick={() => move(i, -1)}><ArrowUp size={16} /></button>}
              {i < items.length - 1 && <button type="button" className="btn btn-quiet btn-sm" aria-label="Move down" onClick={() => move(i, 1)}><ArrowDown size={16} /></button>}
              <button type="button" className="btn btn-quiet btn-sm" aria-label="Remove" onClick={() => set(items.filter((_, j) => j !== i))}><Trash2 size={16} /></button>
            </div>
          )}
        </div>
      ))}
      {!readOnly && items.length < max && <button type="button" className="btn btn-secondary btn-sm self-start" onClick={() => set([...items, { ...blank }])}><Plus size={16} /> {addLabel}</button>}
    </div>
  );
}

function Field({ label, value, onChange, placeholder, area, readOnly, type = "text" }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string; area?: boolean; readOnly: boolean; type?: string }) {
  return (
    <label className="block text-sm">
      <span className="label">{label}</span>
      {area
        ? <textarea className="input" rows={3} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} disabled={readOnly} />
        : <input className="input" type={type} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} disabled={readOnly} />}
    </label>
  );
}

export function WebsiteEditor({ weddingId, initial, readOnly }: { weddingId: string; initial: SiteContent; readOnly: boolean }) {
  const { run, pending, error } = useAction(saveWebsite);
  const [c, setC] = useState<SiteContent>(initial);
  const [dirty, setDirty] = useState(false);
  const [saved, setSaved] = useState(false);
  const set = <K extends keyof SiteContent>(k: K, v: SiteContent[K]) => { setC({ ...c, [k]: v }); setDirty(true); setSaved(false); };

  return (
    <form className="flex flex-col gap-8 pb-24" action={() => run({ weddingId, content: c }, () => { setDirty(false); setSaved(true); })}>
      <section className="flex flex-col gap-3">
        <h2 className="h-section">Welcome</h2>
        <Field label="Headline" value={c.headline} onChange={(v) => set("headline", v)} placeholder="We're getting married!" readOnly={readOnly} />
        <Field label="Your story (optional)" area value={c.story} onChange={(v) => set("story", v)} placeholder="How you met, or a line about the day." readOnly={readOnly} />
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="h-section">Schedule</h2>
        <p className="hint">Only what every guest should see. Leave out the rehearsal if not everyone&apos;s invited.</p>
        <ListEditor<ScheduleItem> items={c.schedule} set={(v) => set("schedule", v)} blank={{ title: "", when: "", place: "", note: "" }} addLabel="Add an event" readOnly={readOnly} max={20}
          render={(s, patch) => (<>
            <Field label="What" value={s.title} onChange={(v) => patch({ title: v })} placeholder="Ceremony" readOnly={readOnly} />
            <div className="grid gap-2 sm:grid-cols-2">
              <Field label="When" value={s.when} onChange={(v) => patch({ when: v })} placeholder="Saturday, 4:30 PM" readOnly={readOnly} />
              <Field label="Where" value={s.place} onChange={(v) => patch({ place: v })} placeholder="The garden" readOnly={readOnly} />
            </div>
            <Field label="Note" value={s.note} onChange={(v) => patch({ note: v })} placeholder="Outdoors on grass" readOnly={readOnly} />
          </>)} />
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="h-section">Travel and places to stay</h2>
        <Field label="Getting there" area value={c.travelNote} onChange={(v) => set("travelNote", v)} placeholder="Nearest airport, parking, shuttles." readOnly={readOnly} />
        <ListEditor<Hotel> items={c.hotels} set={(v) => set("hotels", v)} blank={{ name: "", url: "", code: "", bookBy: "", note: "" }} addLabel="Add a hotel or room block" readOnly={readOnly} max={10}
          render={(h, patch) => (<>
            <Field label="Hotel" value={h.name} onChange={(v) => patch({ name: v })} readOnly={readOnly} />
            <Field label="Booking link" type="url" value={h.url} onChange={(v) => patch({ url: v })} placeholder="https://" readOnly={readOnly} />
            <div className="grid gap-2 sm:grid-cols-2">
              <Field label="Group code" value={h.code} onChange={(v) => patch({ code: v })} readOnly={readOnly} />
              <Field label="Book by" value={h.bookBy} onChange={(v) => patch({ bookBy: v })} placeholder="August 1" readOnly={readOnly} />
            </div>
            <Field label="Note" value={h.note} onChange={(v) => patch({ note: v })} placeholder="Shuttle to the venue at 3:45" readOnly={readOnly} />
          </>)} />
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="h-section">Registry</h2>
        <p className="hint">Link registries you already have anywhere. Cash funds send guests straight to your Venmo, PayPal or Zelle, so nobody takes a fee.</p>
        <ListEditor<Registry> items={c.registries} set={(v) => set("registries", v)} blank={{ store: "", url: "" }} addLabel="Add a registry link" readOnly={readOnly} max={10}
          render={(r, patch) => (
            <div className="grid gap-2 sm:grid-cols-2">
              <Field label="Store" value={r.store} onChange={(v) => patch({ store: v })} placeholder="Our home registry" readOnly={readOnly} />
              <Field label="Link" type="url" value={r.url} onChange={(v) => patch({ url: v })} placeholder="https://" readOnly={readOnly} />
            </div>
          )} />
        <ListEditor<Fund> items={c.funds} set={(v) => set("funds", v)} blank={{ title: "", note: "", goal: null, venmo: "", paypal: "", zelle: "" }} addLabel="Add a cash fund" readOnly={readOnly} max={10}
          render={(f, patch) => (<>
            <div className="grid gap-2 sm:grid-cols-[2fr_1fr]">
              <Field label="Fund" value={f.title} onChange={(v) => patch({ title: v })} placeholder="Honeymoon fund" readOnly={readOnly} />
              <Field label="Goal ($, optional)" type="number" value={f.goal == null ? "" : String(f.goal)} onChange={(v) => patch({ goal: v ? Math.max(0, Math.round(Number(v))) : null })} readOnly={readOnly} />
            </div>
            <Field label="What it's for" value={f.note} onChange={(v) => patch({ note: v })} placeholder="A week by the sea" readOnly={readOnly} />
            <div className="grid gap-2 sm:grid-cols-3">
              <Field label="Venmo" value={f.venmo} onChange={(v) => patch({ venmo: v })} placeholder="@yourname" readOnly={readOnly} />
              <Field label="PayPal.me" value={f.paypal} onChange={(v) => patch({ paypal: v })} placeholder="yourname" readOnly={readOnly} />
              <Field label="Zelle" value={f.zelle} onChange={(v) => patch({ zelle: v })} placeholder="phone or email" readOnly={readOnly} />
            </div>
          </>)} />
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="h-section">Questions and answers</h2>
        <ListEditor<Faq> items={c.faq} set={(v) => set("faq", v)} blank={{ q: "", a: "" }} addLabel="Add a question" readOnly={readOnly} max={30}
          render={(f, patch) => (<>
            <Field label="Question" value={f.q} onChange={(v) => patch({ q: v })} placeholder="Are kids welcome?" readOnly={readOnly} />
            <Field label="Answer" area value={f.a} onChange={(v) => patch({ a: v })} readOnly={readOnly} />
          </>)} />
      </section>

      {!readOnly && (
        <div className="sticky bottom-3 z-10 flex items-center gap-3 rounded-[var(--radius-md)] border border-border bg-surface p-3 shadow-float">
          <button className="btn btn-primary" disabled={pending || !dirty}>{pending ? "Saving…" : "Save website"}</button>
          <span className="text-sm text-text-muted" role="status">{saved && !dirty ? "Saved." : dirty ? "Unsaved changes" : ""}</span>
          <FormError error={error} />
        </div>
      )}
    </form>
  );
}
