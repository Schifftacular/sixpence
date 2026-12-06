// What a studio draft must look like before it is kept on the wedding. Shared by the save action and tests.
import { parseRoom, type Kind } from "@/lib/attire/model";
import { parseDesign } from "@/lib/studio/design";
import type { StudioKey } from "./resolve";

const visitedOf = (v: unknown) => (Array.isArray(v) ? v.filter((s): s is string => typeof s === "string").slice(0, 20) : []);

/** The payload to store ({design, visited} or {room, visited}), or null when it can't be read. */
export function cleanDraft(studio: StudioKey, data: unknown): Record<string, unknown> | null {
  if (!data || typeof data !== "object") return null;
  const d = data as Record<string, unknown>;
  if (studio === "table") return parseDesign(d.design) ? { design: d.design, visited: visitedOf(d.visited) } : null;
  const kind = studio.slice("attire:".length) as Kind;
  return parseRoom(d.room, kind) ? { room: d.room, visited: visitedOf(d.visited) } : null;
}
