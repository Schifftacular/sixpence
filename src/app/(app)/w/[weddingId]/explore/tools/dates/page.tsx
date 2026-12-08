import { CloudRain, Sun, Sunset } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { NoLocation } from "@/components/explore/explore-bits";
import { Loading } from "@/components/shell/page-bits";
import { longDate } from "@/lib/dates";
import { holidaysNear, saturdays, sunsetLabel, typicalWeather } from "@/lib/explore/dates";
import { weatherHistory } from "@/lib/explore/weather";
import { todayIso } from "@/lib/today";
import { loadWedding } from "@/lib/wedding";
import { Back } from "@/components/ui/symbols";

// Date finder: every Saturday in a month, side by side. Weather is history, not a forecast.
export default function DatesPage({ params, searchParams }: PageProps<"/w/[weddingId]/explore/tools/dates">) {
  return <Suspense fallback={<Loading />}><Dates params={params} searchParams={searchParams} /></Suspense>;
}

async function Dates({ params, searchParams }: { params: Promise<{ weddingId: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const [{ weddingId }, sp] = await Promise.all([params, searchParams]);
  const ctx = await loadWedding(weddingId);
  const base = `/w/${weddingId}`;
  const w = ctx.wedding;
  const today = todayIso();
  const startMonth = (() => { const d = new Date(`${today}T12:00:00Z`); d.setUTCMonth(d.getUTCMonth() + 1); return d.toISOString().slice(0, 7); })();
  const months = Array.from({ length: 24 }, (_, i) => { const d = new Date(`${startMonth}-15T12:00:00Z`); d.setUTCMonth(d.getUTCMonth() + i); return d.toISOString().slice(0, 7); });
  const pick = typeof sp.m === "string" && /^\d{4}-\d{2}$/.test(sp.m) ? sp.m : w.date && w.date.slice(0, 7) >= startMonth ? w.date.slice(0, 7) : months[5];
  const sats = saturdays(pick);
  const label = (m: string) => new Date(`${m}-15T12:00:00Z`).toLocaleDateString("en-US", { month: "short", year: "2-digit", timeZone: "UTC" });

  return (
    <>
      <Back href={`${base}/explore/tools`} label="Tools" />
      <h1 className="h-page mb-1">Date finder</h1>
      <p className="mb-4 text-text-muted">Every Saturday in a month{w.location_text ? ` around ${w.location_text}` : ""}: typical weather from the last ten years, sunset, and holiday weekends.</p>
      <nav aria-label="Month" className="-mx-4 mb-5 flex gap-2 overflow-x-auto px-4 pb-1 @split:mx-0 @split:flex-wrap @split:overflow-visible @split:px-0">
        {months.slice(Math.max(0, months.indexOf(pick) - 2)).map((m) => (
          <Link key={m} href={`${base}/explore/tools/dates?m=${m}`} className={`chip chip-toggle shrink-0 ${m === pick ? "chip-success" : ""}`} aria-current={m === pick ? "page" : undefined}>{label(m)}</Link>
        ))}
      </nav>
      {w.lat == null || w.lng == null ? <NoLocation weddingId={weddingId} /> : (
        <Suspense fallback={<SatList sats={sats} lat={w.lat} lng={w.lng} ours={w.date} base={base} history={undefined} place={w.location_text} />}>
          <WithWeather sats={sats} lat={w.lat} lng={w.lng} ours={w.date} base={base} year={Number(today.slice(0, 4))} place={w.location_text} />
        </Suspense>
      )}
      <p className="mt-6 text-xs text-text-muted">
        Weather history from <a className="underline" href="https://open-meteo.com" target="_blank" rel="noopener noreferrer">Open-Meteo</a> (CC BY 4.0), averaged over the two weeks around each date. A rainy day means about a tenth of an inch or more. Sunset is computed for your location.
      </p>
    </>
  );
}

async function WithWeather(p: { sats: string[]; lat: number; lng: number; ours: string | null; base: string; year: number; place: string | null }) {
  const history = await weatherHistory(p.lat, p.lng, p.year);
  return <SatList {...p} history={history} />;
}

function SatList({ sats, lat, lng, ours, base, history, place }: { sats: string[]; lat: number; lng: number; ours: string | null; base: string; place: string | null; history: Awaited<ReturnType<typeof weatherHistory>> | undefined }) {
  return (
    <>
      {history === null ? <p className="mb-3 text-sm text-text-muted">Weather history isn&apos;t available right now. Sunset and holidays still work.</p> : null}
      <ul className="flex flex-col gap-3">
        {sats.map((d) => {
          const t = history ? typicalWeather(d, history) : null;
          const hol = holidaysNear(d);
          const mine = d === ours;
          return (
            <li key={d} className={`card card-pad ${mine ? "ring-2 ring-primary" : ""}`}>
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="font-medium">{longDate(d)}{mine ? <span className="ml-2 chip chip-success">Your date</span> : null}</p>
                {hol.map((h) => <span key={h.name} className={`chip ${h.longWeekend ? "chip-muted" : ""}`}>{h.longWeekend ? `${h.name} weekend` : h.name}</span>)}
              </div>
              <dl className="mt-2 grid grid-cols-3 gap-2 text-sm">
                <div className="flex items-center gap-1.5"><Sun size={16} className="text-accent" aria-hidden /><dt className="sr-only">Typical high</dt><dd>{t ? `${t.high}°F` : history === undefined ? "…" : "–"}</dd></div>
                <div className="flex items-center gap-1.5"><CloudRain size={16} className="text-primary" aria-hidden /><dt className="sr-only">Chance of a rainy day</dt><dd>{t ? `${t.rainChance}% rainy` : history === undefined ? "…" : "–"}</dd></div>
                <div className="flex items-center gap-1.5"><Sunset size={16} className="text-accent-text" aria-hidden /><dt className="sr-only">Sunset</dt><dd>{sunsetLabel(d, lat, lng, place)}</dd></div>
              </dl>
              {t && t.hotChance >= 15 ? <p className="mt-1 text-xs text-text-muted">About {t.hotChance}% of days this time of year hit 90°F. Shade and water help.</p> : null}
              {hol.some((h) => h.longWeekend) ? <p className="mt-1 text-xs text-text-muted">Long weekends help travelling guests, but hotels and vendors can cost more.</p> : null}
              {!mine ? <Link href={`${base}/settings`} className="mt-2 inline-block text-sm text-primary hover:underline">Make this our date</Link> : null}
            </li>
          );
        })}
      </ul>
    </>
  );
}
