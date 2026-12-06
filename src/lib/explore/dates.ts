// Date finder (Explore > Tools): compare Saturdays by typical weather, sunset and holidays.
// Holidays and sunset are computed here (no network). Weather comes from 10 years of Open-Meteo history
// (CC BY 4.0; free tier is fine while Sixpence has no ads or subscriptions, see data-sources notes).

const iso = (y: number, m: number, d: number) => `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
const dow = (y: number, m: number, d: number) => new Date(Date.UTC(y, m - 1, d)).getUTCDay();
/** The nth weekday (0 = Sunday) of a month; n = -1 for the last one. */
function nthWeekday(y: number, m: number, weekday: number, n: number): number {
  if (n > 0) {
    const first = dow(y, m, 1);
    return 1 + ((weekday - first + 7) % 7) + (n - 1) * 7;
  }
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return last - ((dow(y, m, last) - weekday + 7) % 7);
}

export type Holiday = { date: string; name: string; longWeekend: boolean };

/** US federal holidays plus a few days that matter for weddings (Mother's Day, Valentine's). */
export function usHolidays(y: number): Holiday[] {
  const fixed = (m: number, d: number, name: string, longWeekend = true): Holiday => ({ date: iso(y, m, d), name, longWeekend });
  return [
    fixed(1, 1, "New Year's Day"),
    { date: iso(y, 1, nthWeekday(y, 1, 1, 3)), name: "Martin Luther King Jr. Day", longWeekend: true },
    fixed(2, 14, "Valentine's Day", false),
    { date: iso(y, 2, nthWeekday(y, 2, 1, 3)), name: "Presidents' Day", longWeekend: true },
    { date: iso(y, 5, nthWeekday(y, 5, 0, 2)), name: "Mother's Day", longWeekend: false },
    { date: iso(y, 5, nthWeekday(y, 5, 1, -1)), name: "Memorial Day", longWeekend: true },
    { date: iso(y, 6, nthWeekday(y, 6, 0, 3)), name: "Father's Day", longWeekend: false },
    fixed(6, 19, "Juneteenth"),
    fixed(7, 4, "Independence Day"),
    { date: iso(y, 9, nthWeekday(y, 9, 1, 1)), name: "Labor Day", longWeekend: true },
    { date: iso(y, 10, nthWeekday(y, 10, 1, 2)), name: "Indigenous Peoples' Day", longWeekend: true },
    fixed(10, 31, "Halloween", false),
    fixed(11, 11, "Veterans Day"),
    { date: iso(y, 11, nthWeekday(y, 11, 4, 4)), name: "Thanksgiving", longWeekend: true },
    fixed(12, 24, "Christmas Eve", false),
    fixed(12, 25, "Christmas"),
    fixed(12, 31, "New Year's Eve", false),
  ];
}

const DAY = 86_400_000;
const add = (d: string, n: number) => new Date(Date.parse(`${d}T12:00:00Z`) + n * DAY).toISOString().slice(0, 10);

/** Holidays within 3 days of a Saturday (the weekend it sits in). */
export function holidaysNear(sat: string): Holiday[] {
  const y = Number(sat.slice(0, 4));
  const all = [...usHolidays(y - 1), ...usHolidays(y), ...usHolidays(y + 1)];
  return all.filter((h) => h.date >= add(sat, -3) && h.date <= add(sat, 3));
}

/** Every Saturday in a month ("2027-09"). */
export function saturdays(month: string): string[] {
  const [y, m] = month.split("-").map(Number);
  const out: string[] = [];
  for (let d = nthWeekday(y, m, 6, 1); d <= new Date(Date.UTC(y, m, 0)).getUTCDate(); d += 7) out.push(iso(y, m, d));
  return out;
}

const STATE_TZ: Record<string, string> = {
  CT: "America/New_York", DE: "America/New_York", DC: "America/New_York", FL: "America/New_York", GA: "America/New_York", IN: "America/New_York", KY: "America/New_York",
  ME: "America/New_York", MD: "America/New_York", MA: "America/New_York", MI: "America/New_York", NH: "America/New_York", NJ: "America/New_York", NY: "America/New_York",
  NC: "America/New_York", OH: "America/New_York", PA: "America/New_York", RI: "America/New_York", SC: "America/New_York", VT: "America/New_York", VA: "America/New_York", WV: "America/New_York",
  AL: "America/Chicago", AR: "America/Chicago", IL: "America/Chicago", IA: "America/Chicago", KS: "America/Chicago", LA: "America/Chicago", MN: "America/Chicago", MS: "America/Chicago",
  MO: "America/Chicago", NE: "America/Chicago", ND: "America/Chicago", OK: "America/Chicago", SD: "America/Chicago", TN: "America/Chicago", TX: "America/Chicago", WI: "America/Chicago",
  AZ: "America/Phoenix", CO: "America/Denver", ID: "America/Boise", MT: "America/Denver", NM: "America/Denver", UT: "America/Denver", WY: "America/Denver",
  CA: "America/Los_Angeles", NV: "America/Los_Angeles", OR: "America/Los_Angeles", WA: "America/Los_Angeles", AK: "America/Anchorage", HI: "Pacific/Honolulu",
};

/** US time zone: from the state in "City, ST" when there is one, else a rough guess from longitude. DST handled by Intl. */
export function usTimeZone(lng: number, locationText?: string | null): string {
  const st = locationText?.match(/,\s*([A-Z]{2})\b/)?.[1];
  if (st && STATE_TZ[st]) return STATE_TZ[st];
  if (lng > -85) return "America/New_York";
  if (lng > -97.5) return "America/Chicago";
  if (lng > -114) return "America/Denver";
  if (lng > -125) return "America/Los_Angeles";
  return "Pacific/Honolulu";
}

/** Sunset in UTC (NOAA solar equations, accurate to a minute or two). */
export function sunsetUtc(date: string, lat: number, lng: number): Date {
  const rad = Math.PI / 180;
  const t = Date.parse(`${date}T12:00:00Z`);
  const n = Math.floor((t - Date.UTC(2000, 0, 1, 12)) / DAY) + 1;
  const jStar = n - lng / 360;
  const M = (357.5291 + 0.98560028 * jStar) % 360;
  const C = 1.9148 * Math.sin(M * rad) + 0.02 * Math.sin(2 * M * rad) + 0.0003 * Math.sin(3 * M * rad);
  const lambda = (M + C + 180 + 102.9372) % 360;
  const jTransit = 2451545 + jStar + 0.0053 * Math.sin(M * rad) - 0.0069 * Math.sin(2 * lambda * rad);
  const dec = Math.asin(Math.sin(lambda * rad) * Math.sin(23.4397 * rad));
  const cosH = (Math.sin(-0.833 * rad) - Math.sin(lat * rad) * Math.sin(dec)) / (Math.cos(lat * rad) * Math.cos(dec));
  const H = Math.acos(Math.max(-1, Math.min(1, cosH))) / rad;
  const jSet = jTransit + H / 360;
  return new Date((jSet - 2440587.5) * DAY);
}

export function sunsetLabel(date: string, lat: number, lng: number, locationText?: string | null): string {
  return sunsetUtc(date, lat, lng).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: usTimeZone(lng, locationText) });
}

export type DayHistory = { date: string; high: number | null; rain: number | null };
export type Typical = { high: number; low: number | null; rainChance: number; hotChance: number; years: number } | null;

/** Typical weather for a date from daily history: every year's days within ±7 days of the same calendar day. */
export function typicalWeather(date: string, history: DayHistory[]): Typical {
  const md = (d: string) => Date.UTC(2001, Number(d.slice(5, 7)) - 1, Number(d.slice(8, 10)));
  const target = md(date);
  const win = history.filter((h) => {
    const diff = Math.abs(md(h.date) - target) / DAY;
    return Math.min(diff, 365 - diff) <= 7 && h.high != null;
  });
  if (win.length < 20) return null;
  const highs = win.map((h) => h.high!);
  const rainy = win.filter((h) => (h.rain ?? 0) >= 2.5).length; // about a tenth of an inch
  const hot = highs.filter((f) => f >= 90).length;
  const years = new Set(win.map((h) => h.date.slice(0, 4))).size;
  return { high: Math.round(highs.reduce((a, b) => a + b, 0) / highs.length), low: null, rainChance: Math.round((rainy / win.length) * 100), hotChance: Math.round((hot / win.length) * 100), years };
}
