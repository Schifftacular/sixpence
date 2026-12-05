import "server-only";

// Shared fetch for Ideas sources: short timeout, cached, never throws. A source that is down
// just shows nothing; the rest of the page still works.
export const USER_AGENT = "Sixpence/0.1 (free wedding planner; https://sixpence.schifftacular.com)";

type Opts = { headers?: Record<string, string>; revalidate?: number; timeoutMs?: number };

async function get(url: string, o: Opts = {}): Promise<Response | null> {
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": USER_AGENT, ...o.headers },
      next: { revalidate: o.revalidate ?? 86400 },
      signal: AbortSignal.timeout(o.timeoutMs ?? 8000),
    });
    return res.ok ? res : null;
  } catch {
    return null;
  }
}

export async function getJson<T>(url: string, o?: Opts): Promise<T | null> {
  const res = await get(url, o);
  if (!res) return null;
  try {
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

export async function getText(url: string, o?: Opts): Promise<string | null> {
  const res = await get(url, o);
  return res ? res.text().catch(() => null) : null;
}

/** Strip tags and collapse whitespace (for HTML fields such as Commons "Artist"). */
export function plain(html: string | null | undefined): string {
  return (html ?? "").replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/\s+/g, " ").trim();
}
