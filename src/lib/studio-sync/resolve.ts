// Studio drafts live on the wedding (studio_draft) so both partners open the same design. Each browser also
// keeps a copy in localStorage: it opens instantly, survives a dropped connection, and is how designs made
// before drafts were shared get carried over. Pure: no React, no storage, no network.
import type { Kind } from "@/lib/attire/model";

export type StudioKey = "table" | `attire:${Kind}`;
export const STUDIO_KEYS: StudioKey[] = ["table", "attire:gown", "attire:suit", "attire:bridesmaids", "attire:groomsmen"];
export const ATTIRE_STUDIOS: StudioKey[] = ["attire:gown", "attire:suit", "attire:bridesmaids", "attire:groomsmen"];
export const isStudioKey = (s: string): s is StudioKey => (STUDIO_KEYS as string[]).includes(s);

/** The wedding's copy, as the page hands it to the studio. */
export type ServerDraft = { data: unknown; updatedAt: string };

/**
 * This browser's copy. savedAt: when it was written here. syncedAt: the wedding copy's updatedAt it last matched.
 * dirty: it holds edits the wedding hasn't seen (always true for drafts written before sharing).
 */
export type LocalDraft = { data: unknown; savedAt: number | null; syncedAt: string | null; dirty: boolean };

export type Boot =
  | { use: "none" }
  | { use: "local"; upload: true }
  | { use: "server"; offerLocal: boolean };

/**
 * Which copy a studio opens with.
 * - Only this browser has one: open it and upload it (this is how pre-sharing designs are carried over).
 * - Only the wedding has one: open it.
 * - Both, and they match: the wedding's.
 * - Both, this browser's has edits made on top of the wedding's current copy (offline or unsaved): open it and upload.
 * - Both, and the wedding's moved on since (a partner changed it, or this browser's predates sharing): open the
 *   wedding's. If this browser's has edits of its own, offer it so nothing is silently dropped.
 */
export function resolveBoot(local: LocalDraft | null, server: ServerDraft | null, same: (a: unknown, b: unknown) => boolean): Boot {
  if (!local && !server) return { use: "none" };
  if (local && !server) return { use: "local", upload: true };
  if (!local) return { use: "server", offerLocal: false };
  if (same(local.data, server!.data)) return { use: "server", offerLocal: false };
  if (local.syncedAt && local.syncedAt === server!.updatedAt) return { use: "local", upload: true };
  return { use: "server", offerLocal: local.dirty };
}

/** What a preview (the attire hub) should show: the copy the studio would open with. */
export function bootData(local: LocalDraft | null, server: ServerDraft | null, same: (a: unknown, b: unknown) => boolean): unknown | null {
  const b = resolveBoot(local, server, same);
  return b.use === "none" ? null : b.use === "local" ? local!.data : server!.data;
}

/** localStorage entries are the studio's own object ({design, visited} or {room, visited}) plus two meta fields. */
export function readLocalEntry(raw: string | null): LocalDraft | null {
  if (!raw) return null;
  try {
    const o = JSON.parse(raw);
    if (!o || typeof o !== "object") return null;
    const { savedAt, syncedAt, dirty, ...data } = o as Record<string, unknown>;
    return { data, savedAt: typeof savedAt === "number" ? savedAt : null, syncedAt: typeof syncedAt === "string" ? syncedAt : null, dirty: dirty !== false };
  } catch {
    return null;
  }
}
export const writeLocalEntry = (d: LocalDraft) => JSON.stringify({ ...(d.data as object), savedAt: d.savedAt, syncedAt: d.syncedAt, dirty: d.dirty });

/** Stable JSON for comparing designs regardless of key order. */
export function stableJson(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(stableJson).join(",")}]`;
  if (v && typeof v === "object") {
    return `{${Object.keys(v).filter((k) => (v as Record<string, unknown>)[k] !== undefined).sort().map((k) => `${JSON.stringify(k)}:${stableJson((v as Record<string, unknown>)[k])}`).join(",")}}`;
  }
  return JSON.stringify(v) ?? "null";
}

/** "the table design", "the gown", ... for the activity feed. */
export function studioLabel(studio: string): string {
  switch (studio) {
    case "table": return "the table design";
    case "attire:gown": return "the gown";
    case "attire:suit": return "the suit";
    case "attire:bridesmaids": return "the bridesmaids' look";
    case "attire:groomsmen": return "the groomsmen's look";
    default: return "a design";
  }
}
