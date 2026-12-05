import "server-only";
import type { DayHistory } from "@/lib/explore/dates";
import { getJson } from "@/lib/explore/feeds/http";

type Raw = { daily?: { time: string[]; temperature_2m_max: (number | null)[]; precipitation_sum: (number | null)[] } };

/** Ten full years of daily highs and rain for a spot, rounded to a 0.25° cell so it caches well. Null when unavailable. */
export async function weatherHistory(lat: number, lng: number, thisYear: number): Promise<DayHistory[] | null> {
  const r = (n: number) => (Math.round(n * 4) / 4).toFixed(2);
  const url = `https://archive-api.open-meteo.com/v1/archive?latitude=${r(lat)}&longitude=${r(lng)}&start_date=${thisYear - 10}-01-01&end_date=${thisYear - 1}-12-31&daily=temperature_2m_max,precipitation_sum&temperature_unit=fahrenheit&timezone=auto`;
  const json = await getJson<Raw>(url, { revalidate: 30 * 86400, timeoutMs: 12000 });
  const d = json?.daily;
  if (!d?.time?.length) return null;
  return d.time.map((t, i) => ({ date: t, high: d.temperature_2m_max[i], rain: d.precipitation_sum[i] }));
}
