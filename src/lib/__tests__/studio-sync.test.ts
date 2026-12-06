import { describe, expect, it } from "vitest";
import { initialRoom } from "@/lib/attire/model";
import { initialDesign } from "@/lib/studio/design";
import { bootData, readLocalEntry, resolveBoot, stableJson, studioLabel, writeLocalEntry, type LocalDraft, type ServerDraft } from "@/lib/studio-sync/resolve";
import { cleanDraft } from "@/lib/studio-sync/validate";

const same = (a: unknown, b: unknown) => stableJson((a as { v: number }).v) === stableJson((b as { v: number }).v);
const local = (v: number, syncedAt: string | null = null, dirty = true): LocalDraft => ({ data: { v }, savedAt: 1, syncedAt, dirty });
const server = (v: number, updatedAt = "T1"): ServerDraft => ({ data: { v }, updatedAt });

describe("resolveBoot", () => {
  it("starts fresh with nothing anywhere", () => expect(resolveBoot(null, null, same)).toEqual({ use: "none" }));
  it("carries a device-only design over to the wedding", () => expect(resolveBoot(local(1), null, same)).toEqual({ use: "local", upload: true }));
  it("opens the wedding's copy on a new device", () => expect(resolveBoot(null, server(1), same)).toEqual({ use: "server", offerLocal: false }));
  it("opens the wedding's when both match", () => expect(resolveBoot(local(1), server(1), same)).toEqual({ use: "server", offerLocal: false }));
  it("keeps unsaved edits made on top of the wedding's current copy", () =>
    expect(resolveBoot(local(2, "T1"), server(1, "T1"), same)).toEqual({ use: "local", upload: true }));
  it("opens a partner's newer copy and offers this device's", () =>
    expect(resolveBoot(local(2, "T1"), server(3, "T2"), same)).toEqual({ use: "server", offerLocal: true }));
  it("quietly moves an untouched copy forward to a partner's newer one", () =>
    expect(resolveBoot(local(2, "T1", false), server(3, "T2"), same)).toEqual({ use: "server", offerLocal: false }));
  it("offers a pre-sharing design when the wedding already has another", () =>
    expect(resolveBoot(local(2), server(3), same)).toEqual({ use: "server", offerLocal: true }));
  it("previews what the studio would open", () => {
    expect(bootData(local(2), null, same)).toEqual({ v: 2 });
    expect(bootData(local(2), server(3), same)).toEqual({ v: 3 });
    expect(bootData(null, null, same)).toBeNull();
  });
});

describe("local entries", () => {
  it("reads drafts written before sharing (no meta)", () =>
    expect(readLocalEntry(JSON.stringify({ design: { a: 1 }, visited: ["venue"] }))).toEqual({ data: { design: { a: 1 }, visited: ["venue"] }, savedAt: null, syncedAt: null, dirty: true }));
  it("round-trips meta", () => {
    const d = { data: { room: { b: 2 }, visited: [] }, savedAt: 5, syncedAt: "T9", dirty: false };
    expect(readLocalEntry(writeLocalEntry(d))).toEqual(d);
  });
  it("ignores junk", () => { expect(readLocalEntry("{oops")).toBeNull(); expect(readLocalEntry(null)).toBeNull(); });
  it("compares regardless of key order", () => expect(stableJson({ a: 1, b: [1, { c: 2, d: 3 }] })).toBe(stableJson({ b: [1, { d: 3, c: 2 }], a: 1 })));
});

describe("cleanDraft", () => {
  it("accepts a table design and an attire room of the right kind", () => {
    expect(cleanDraft("table", { design: initialDesign(100), visited: ["venue", 4] })).toMatchObject({ visited: ["venue"] });
    expect(cleanDraft("attire:gown", { room: initialRoom("gown"), visited: [] })).not.toBeNull();
  });
  it("rejects the wrong kind or junk", () => {
    expect(cleanDraft("attire:suit", { room: initialRoom("gown") })).toBeNull();
    expect(cleanDraft("table", { design: { nope: true } })).toBeNull();
    expect(cleanDraft("table", "x")).toBeNull();
  });
  it("names studios for the activity feed", () => expect(studioLabel("attire:gown")).toBe("the gown"));
});
