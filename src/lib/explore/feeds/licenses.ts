// License helpers for open image sources (pure, unit-tested).
export function licenseName(code: string, version?: string | null): string {
  const c = code.toLowerCase();
  if (c === "cc0") return "CC0";
  if (c === "pdm") return "Public domain";
  return `CC ${c.toUpperCase()}${version ? ` ${version}` : ""}`;
}

/** True for Commons license names we accept (free for commercial use and changes). */
export function commonsLicenseOk(name: string): boolean {
  const n = name.toLowerCase();
  if (/\bnc\b|\bnd\b|non-?commercial|no ?deriv/.test(n)) return false;
  return /^cc0|^cc[ -]by(-sa)?\b|^public domain|^pd\b|^pd-|no restrictions/.test(n);
}
