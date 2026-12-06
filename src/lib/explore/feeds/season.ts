// Season of the wedding (northern hemisphere), used to tune photo and drink ideas.
export type Season = "spring" | "summer" | "fall" | "winter";
export function seasonOf(date: string | null | undefined): Season | null {
  if (!date) return null;
  const m = Number(date.slice(5, 7));
  if (!m) return null;
  return m >= 3 && m <= 5 ? "spring" : m >= 6 && m <= 8 ? "summer" : m >= 9 && m <= 11 ? "fall" : "winter";
}
