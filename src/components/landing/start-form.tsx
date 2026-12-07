"use client";
import { useId, useSyncExternalStore } from "react";
import { DEFAULT_GUESTS } from "@/lib/plan/generate-plan";
import { todayIso } from "@/lib/today";

const noSubscribe = () => () => {};
import s from "./classes";

/** The next 36 months, from next month. Only in the browser (the page is a static prerender). */
function months(today: string | null) {
  if (!today) return [];
  const now = new Date(`${today}T12:00:00Z`);
  const out: { value: string; label: string }[] = [];
  for (let i = 1; i <= 36; i++) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + i, 1));
    out.push({
      value: `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`,
      label: d.toLocaleDateString("en-US", { month: "short", year: "numeric", timeZone: "UTC" }),
    });
  }
  return out;
}

/**
 * The working start: the same three answers as /start, asked on the page. Submits to /start,
 * which reads them from the URL and opens straight on the starting plan.
 */
export function StartForm({
  guests,
  onGuests,
  cta = "Start our plan",
}: {
  guests?: string;
  onGuests?: (v: string) => void;
  cta?: string;
}) {
  const id = useId();
  const today = useSyncExternalStore(noSubscribe, todayIso, () => null);
  return (
    <form className={s.form} action="/start" method="get">
      <input type="hidden" name="from" value="landing" />
      <div className={`${s.field} ${s.fieldWide}`}>
        <label htmlFor={`${id}-when`}>When</label>
        <select id={`${id}-when`} name="when" defaultValue="" aria-describedby={`${id}-hint`}>
          <option value="">Not sure yet</option>
          {months(today).map((m) => (
            <option key={m.value} value={m.value}>{m.label}</option>
          ))}
        </select>
      </div>
      <div className={s.field}>
        <label htmlFor={`${id}-guests`}>Guests, roughly</label>
        <input
          id={`${id}-guests`}
          name="guests"
          inputMode="numeric"
          pattern="[0-9]*"
          maxLength={4}
          placeholder={String(DEFAULT_GUESTS)}
          autoComplete="off"
          value={guests}
          onChange={onGuests ? (e) => onGuests(e.target.value.replace(/\D/g, "")) : undefined}
        />
      </div>
      <div className={s.field}>
        <label htmlFor={`${id}-budget`}>
          Budget
        </label>
        <input id={`${id}-budget`} name="budget" inputMode="numeric" placeholder="Not sure yet" autoComplete="off" />
      </div>
      <button type="submit" className={s.submit}>
        {cta}
      </button>
      <p id={`${id}-hint`} className={`${s.small} ${s.fieldWide}`} style={{ gridColumn: "1 / -1", margin: 0 }}>
        Leave anything blank. We&apos;ll use typical numbers until you know.
      </p>
    </form>
  );
}
