"use client";
import { Clock, Pencil, Plus, Users, X } from "lucide-react";
import { useMemo, useState, useTransition } from "react";
import { addTables, removeTable, saveTable, seatGuests } from "@/actions/seating";
import { FormError, Sheet, useAction } from "@/components/ui/sheet";

export type SeatGuest = { id: string; name: string; household: string; householdId: string; attending: boolean | null; isChild: boolean; tableId: string | null };
export type SeatTable = { id: string; name: string; seats: number; shape: "round" | "long" };

/**
 * Seating chart: pick a household (or one person), then tap a table. Drag and drop works too on a computer.
 * Everyone who hasn't said no is on the board; people who said no drop off on their own.
 */
export function SeatingBoard({ weddingId, guests: initialGuests, tables, readOnly }: { weddingId: string; guests: SeatGuest[]; tables: SeatTable[]; readOnly: boolean }) {
  const [guests, setGuests] = useState(initialGuests);
  const [picked, setPicked] = useState<string[]>([]);
  const [onlyYes, setOnlyYes] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [, start] = useTransition();
  const shown = useMemo(() => guests.filter((g) => g.attending !== false && (!onlyYes || g.attending === true)), [guests, onlyYes]);
  const unseated = shown.filter((g) => !g.tableId || !tables.some((t) => t.id === g.tableId));
  const byHousehold = useMemo(() => {
    const m = new Map<string, SeatGuest[]>();
    for (const g of unseated) m.set(g.householdId, [...(m.get(g.householdId) ?? []), g]);
    return [...m.values()];
  }, [unseated]);
  const seatedAt = (t: string) => shown.filter((g) => g.tableId === t);

  function move(ids: string[], tableId: string | null) {
    if (readOnly || !ids.length) return;
    const before = guests;
    setGuests(guests.map((g) => (ids.includes(g.id) ? { ...g, tableId } : g)));
    setPicked([]);
    setError(null);
    start(async () => {
      const r = await seatGuests({ weddingId, guestIds: ids, tableId });
      if (!r.ok) { setGuests(before); setError(r.error); }
    });
  }
  const toggle = (ids: string[]) => setPicked(ids.every((id) => picked.includes(id)) ? picked.filter((id) => !ids.includes(id)) : [...new Set([...picked, ...ids])]);
  const pickedNames = guests.filter((g) => picked.includes(g.id)).map((g) => (g.name.endsWith("'s guest") ? g.name : g.name.split(" ")[0]));
  const seatedCount = shown.length - unseated.length;
  const need = Math.max(0, Math.ceil((unseated.length - tables.reduce((a, t) => a + Math.max(0, t.seats - seatedAt(t.id).length), 0)) / 8));

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm"><span className="num font-bold">{seatedCount}</span> seated</span>
        <span className="text-sm text-text-muted"><span className="num font-bold text-text">{unseated.length}</span> still to seat</span>
        <label className="ml-auto flex items-center gap-2 text-sm"><input type="checkbox" checked={onlyYes} onChange={(e) => setOnlyYes(e.target.checked)} /> Only people who said yes</label>
      </div>
      <FormError error={error} />

      {picked.length > 0 && (
        <div className="sticky top-2 z-10 flex items-center gap-2 rounded-[var(--radius-md)] border border-border bg-surface p-3 text-sm shadow-float" role="status">
          <span className="flex-1">Now tap a table for <strong>{pickedNames.join(", ")}</strong></span>
          {guests.some((g) => picked.includes(g.id) && g.tableId) && <button type="button" className="btn btn-quiet btn-sm" onClick={() => move(picked, null)}>Unseat</button>}
          <button type="button" className="btn btn-quiet btn-sm" onClick={() => setPicked([])}>Cancel</button>
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-[18rem_1fr]">
        <section aria-label="Not seated yet" className="card card-pad relative max-h-[62dvh] overflow-y-auto lg:sticky lg:top-4 lg:max-h-[80dvh]"
          onDragOver={(e) => e.preventDefault()} onDrop={(e) => move(JSON.parse(e.dataTransfer.getData("text/plain") || "[]"), null)}>
          <h2 className="h-section mb-1 flex items-center gap-2"><Users size={16} aria-hidden /> Not seated yet</h2>
          <p className="hint mb-3">Tap a household to keep them together, or one name to seat just them.</p>
          {byHousehold.length === 0 ? <p className="text-sm text-text-muted">{shown.length ? "Everyone has a seat." : "Add guests first, then seat them here."}</p> : (
            <ul className="divide-rows -mx-4">
              {byHousehold.map((hh) => {
                const ids = hh.map((g) => g.id);
                const on = ids.every((id) => picked.includes(id));
                return (
                  <li key={hh[0].householdId} draggable={!readOnly} onDragStart={(e) => e.dataTransfer.setData("text/plain", JSON.stringify(ids))}
                    className={`px-4 py-2.5 ${on ? "bg-primary-soft" : ""}`}>
                    <button type="button" className="block w-full text-left text-sm font-medium" disabled={readOnly} onClick={() => toggle(ids)} aria-pressed={on}>{hh[0].household} <span className="font-normal text-text-muted">· {hh.length}</span></button>
                    <div className="mt-1 flex flex-wrap gap-1">
                      {hh.map((g) => <GuestChip key={g.id} g={g} on={picked.includes(g.id)} readOnly={readOnly} onClick={() => toggle([g.id])} />)}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
          {byHousehold.length > 4 ? <div aria-hidden className="pointer-events-none sticky -bottom-4 -mx-4 -mb-4 h-10 bg-gradient-to-t from-surface to-transparent" /> : null}
        </section>

        <section aria-label="Tables">
          {!readOnly && (
            <div className="mb-3 flex flex-wrap gap-2">
              <AddTables weddingId={weddingId} suggested={need} />
            </div>
          )}
          {tables.length === 0 ? <p className="card card-pad text-sm text-text-muted">No tables yet. Add one, or make enough for everyone in one go.</p> : (
            <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {tables.map((t) => {
                const at = seatedAt(t.id);
                const over = at.length > t.seats;
                return (
                  <li key={t.id} onDragOver={(e) => e.preventDefault()} onDrop={(e) => move(JSON.parse(e.dataTransfer.getData("text/plain") || "[]"), t.id)}
                    className={`card card-pad flex flex-col gap-2 transition-colors ${picked.length ? "cursor-pointer ring-2 ring-primary/30 hover:bg-primary-soft/50" : ""}`}
                    onClick={() => picked.length && move(picked, t.id)}>
                    <div className="flex items-center gap-2">
                      <TableShape shape={t.shape} seats={t.seats} filled={at.length} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium">{t.name}</p>
                        <p className={`text-sm ${over ? "font-medium text-[var(--over-plan)]" : "text-text-muted"}`}>{at.length} of {t.seats}{over ? ": one too many" : ""}</p>
                      </div>
                      {!readOnly && <EditTable table={t} />}
                    </div>
                    <div className="flex min-h-8 flex-wrap gap-1">
                      {at.map((g) => <GuestChip key={g.id} g={g} on={picked.includes(g.id)} readOnly={readOnly} draggable onClick={(e) => { e.stopPropagation(); toggle([g.id]); }} onRemove={() => move([g.id], null)} />)}
                      {at.length === 0 && <span className="text-sm text-text-muted">{picked.length ? "Tap to seat here" : "Empty"}</span>}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

function GuestChip({ g, on, readOnly, onClick, onRemove, draggable }: { g: SeatGuest; on: boolean; readOnly: boolean; onClick: (e: React.MouseEvent) => void; onRemove?: () => void; draggable?: boolean }) {
  return (
    <span draggable={draggable && !readOnly} onDragStart={(e) => { e.stopPropagation(); e.dataTransfer.setData("text/plain", JSON.stringify([g.id])); }}
      className={`name-pill ${on ? "name-pill-on" : ""}`}>
      <button type="button" disabled={readOnly} onClick={onClick} aria-pressed={on} title={g.attending == null ? "Hasn't replied yet" : undefined}>
        {g.name}{g.isChild ? " (child)" : ""}
        {g.attending == null ? <><Clock size={12} strokeWidth={1.75} aria-hidden className="ml-1 inline align-[-1px] opacity-70" /><span className="sr-only"> (hasn&apos;t replied yet)</span></> : null}
      </button>
      {onRemove && !readOnly && <button type="button" aria-label={`Unseat ${g.name}`} onClick={(e) => { e.stopPropagation(); onRemove(); }} className="text-text-muted hover:text-text"><X size={12} /></button>}
    </span>
  );
}

/** A little top-down drawing of the table with a dot per seat, filled as people sit. */
function TableShape({ shape, seats, filled }: { shape: "round" | "long"; seats: number; filled: number }) {
  const n = Math.min(seats, 24);
  const dots = Array.from({ length: n }, (_, i) => {
    if (shape === "round") { const a = (i / n) * Math.PI * 2 - Math.PI / 2; return { x: 22 + Math.cos(a) * 18, y: 22 + Math.sin(a) * 18 }; }
    const side = Math.ceil(n / 2); const row = i < side ? 0 : 1; const k = row ? i - side : i;
    return { x: 6 + (k + 0.5) * (32 / side), y: row ? 38 : 6 };
  });
  return (
    <svg width="44" height="44" viewBox="0 0 44 44" aria-hidden className="shrink-0">
      {shape === "round" ? <circle cx="22" cy="22" r="12" fill="var(--primary-soft)" stroke="var(--border)" /> : <rect x="4" y="14" width="36" height="16" rx="3" fill="var(--primary-soft)" stroke="var(--border)" />}
      {dots.map((d, i) => <circle key={i} cx={d.x} cy={d.y} r="2.6" fill={i < filled ? (filled > seats ? "var(--over-plan)" : "var(--primary)") : "var(--surface)"} stroke="var(--border)" />)}
    </svg>
  );
}

function AddTables({ weddingId, suggested }: { weddingId: string; suggested: number }) {
  const { run, pending, error } = useAction(addTables);
  const [count, setCount] = useState(Math.max(1, suggested));
  const [seats, setSeats] = useState(8);
  const [shape, setShape] = useState<"round" | "long">("round");
  return (
    <Sheet label={<><Plus size={16} /> Add tables</>} title="Add tables" buttonClass="btn btn-secondary btn-sm">
      {(close) => (
        <form className="flex flex-col gap-4" action={() => run({ weddingId, count, seats, shape }, close)}>
          {suggested > 0 && <p className="text-sm text-text-muted">You need about {suggested} more table{suggested === 1 ? "" : "s"} of 8 for everyone who isn&apos;t seated yet.</p>}
          <div className="grid grid-cols-2 gap-3">
            <label className="text-sm"><span className="label">How many</span><input className="input" type="number" min={1} max={60} value={count} onChange={(e) => setCount(Number(e.target.value))} /></label>
            <label className="text-sm"><span className="label">Seats each</span><input className="input" type="number" min={1} max={40} value={seats} onChange={(e) => setSeats(Number(e.target.value))} /></label>
          </div>
          <div className="flex gap-2" role="group" aria-label="Shape">
            {(["round", "long"] as const).map((s) => <button key={s} type="button" aria-pressed={shape === s} className={`chip chip-toggle ${shape === s ? "chip-success" : ""}`} onClick={() => setShape(s)}>{s === "round" ? "Round" : "Long"}</button>)}
          </div>
          <FormError error={error} />
          <button className="btn btn-primary" disabled={pending}>{pending ? "Adding…" : `Add ${count} table${count === 1 ? "" : "s"}`}</button>
        </form>
      )}
    </Sheet>
  );
}

function EditTable({ table }: { table: SeatTable }) {
  const save = useAction(saveTable);
  const del = useAction(removeTable);
  const [name, setName] = useState(table.name);
  const [seats, setSeats] = useState(table.seats);
  const [shape, setShape] = useState(table.shape);
  return (
    <span onClick={(e) => e.stopPropagation()}>
      <Sheet label={<Pencil size={14} />} ariaLabel={`Edit ${table.name}`} title={`Edit ${table.name}`} buttonClass="btn btn-quiet btn-sm">
        {(close) => (
          <form className="flex flex-col gap-4" action={() => save.run({ tableId: table.id, name, seats, shape }, close)}>
            <label className="text-sm"><span className="label">Name</span><input className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} required /></label>
            <label className="text-sm"><span className="label">Seats</span><input className="input" type="number" min={1} max={40} value={seats} onChange={(e) => setSeats(Number(e.target.value))} /></label>
            <div className="flex gap-2" role="group" aria-label="Shape">
              {(["round", "long"] as const).map((s) => <button key={s} type="button" aria-pressed={shape === s} className={`chip chip-toggle ${shape === s ? "chip-success" : ""}`} onClick={() => setShape(s)}>{s === "round" ? "Round" : "Long"}</button>)}
            </div>
            <FormError error={save.error ?? del.error} />
            <div className="flex gap-2">
              <button className="btn btn-primary" disabled={save.pending}>Save</button>
              <button type="button" className="btn btn-danger" disabled={del.pending} onClick={() => del.run({ tableId: table.id }, close)}>Remove table</button>
            </div>
            <p className="hint">Removing a table moves its guests back to &quot;not seated yet&quot;.</p>
          </form>
        )}
      </Sheet>
    </span>
  );
}
