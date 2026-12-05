import { describe, expect, it } from "vitest";
import {
  applyLook, commit, costRange, coupleCost, dueDate, initialRoom, memberLook, parseRoom, planTasks, redo, setPartySize, startHistory, tidyGown, undo,
  type BridesmaidsRoom, type GownRoom, type GroomsmenRoom, type SuitRoom,
} from "@/lib/attire/model";
import { taskHelp } from "@/lib/plan/task-help";

const maids = () => initialRoom("bridesmaids", 4) as BridesmaidsRoom;

describe("party looks: Everyone / Just this one", () => {
  it("one person's change stays with them", () => {
    const r = applyLook(maids(), { color: "#112233" }, "one", 1);
    expect(memberLook(r, 1).color).toBe("#112233");
    expect(memberLook(r, 0).color).toBe(r.base.color);
  });
  it("an Everyone change of the same field clears one-off changes, other fields stay", () => {
    let r = applyLook(maids(), { color: "#112233", neckline: "halter" }, "one", 1);
    r = applyLook(r, { color: "#445566" }, "all", 0);
    expect(memberLook(r, 1).color).toBe("#445566");
    expect(memberLook(r, 1).neckline).toBe("halter");
  });
  it("ombre runs light to dark down the line, and picking one color goes back to matching", () => {
    let r: BridesmaidsRoom = { ...maids(), colorMode: "ombre", palette: ["#FFFFFF", "#000000"] };
    expect(memberLook(r, 0).color).toBe("#FFFFFF");
    expect(memberLook(r, 3).color).toBe("#000000");
    r = applyLook(r, { color: "#AA0000" }, "all", 0) as BridesmaidsRoom;
    expect(r.colorMode).toBe("same");
  });
  it("groomsmen palettes color the tie and pocket square", () => {
    const g: GroomsmenRoom = { ...(initialRoom("groomsmen", 3) as GroomsmenRoom), colorMode: "palette", palette: ["#111111", "#222222"] };
    expect(memberLook(g, 1).neckColor).toBe("#222222");
    expect(memberLook(g, 2).squareColor).toBe("#111111");
  });
  it("shrinking the party drops the removed people's changes and keeps an honor attendant", () => {
    let r = applyLook(maids(), { color: "#112233" }, "one", 3);
    r = { ...r, honorId: r.members[3].id };
    const small = setPartySize(r, 2);
    expect(small.members).toHaveLength(2);
    expect(Object.keys(small.overrides)).toHaveLength(0);
    expect(small.honorId).toBe(small.members[0].id);
    expect(setPartySize(r, 99).members).toHaveLength(10);
  });
});

describe("rules and money", () => {
  it("a halter gown has no sleeves", () => {
    const g = (initialRoom("gown") as GownRoom).gown;
    expect(tidyGown({ ...g, neckline: "halter", sleeves: "long" }).sleeves).toBe("none");
  });
  it("costs are ranges, and the couple pays only the flowers for the party", () => {
    const c = costRange(initialRoom("gown"));
    expect(c.low).toBeGreaterThan(0);
    expect(c.high).toBeGreaterThan(c.low);
    const party = maids();
    expect(coupleCost(party).high).toBeLessThan(costRange(party).high);
  });
  it("renting a suit costs less than made to measure", () => {
    const s = initialRoom("suit") as SuitRoom;
    expect(costRange({ ...s, buy: "rent" }).high).toBeLessThan(costRange({ ...s, buy: "custom" }).low);
  });
});

describe("into the plan", () => {
  it("makes dated to-dos counted back from the wedding, never in the past", () => {
    const tasks = planTasks(initialRoom("gown"));
    expect(tasks.length).toBeGreaterThan(2);
    expect(dueDate("2027-09-18", -270, "2026-12-05")).toBe("2026-12-22");
    expect(dueDate("2027-01-10", -270, "2026-12-05")).toBe("2026-12-05");
    expect(dueDate(null, -30, "2026-12-05")).toBeNull();
  });
  it("to-dos from a fitting room link back to it", () => {
    const help = taskHelp({ template_key: "attire:bm-share", category: "attire", status: "todo" });
    expect(help.find((h) => h.kind === "tool")?.href).toBe("/attire/bridesmaids");
  });
});

describe("drafts and history", () => {
  it("reads back a saved draft and refuses a draft from another room", () => {
    const r = maids();
    const back = parseRoom(JSON.parse(JSON.stringify(r)), "bridesmaids") as BridesmaidsRoom;
    expect(back.members.map((m) => m.id)).toEqual(r.members.map((m) => m.id));
    expect(parseRoom(r, "groomsmen")).toBeNull();
    expect(parseRoom("nonsense", "gown")).toBeNull();
  });
  it("fills in fields a newer version added", () => {
    const r = initialRoom("gown") as GownRoom;
    const { veil: _veil, ...older } = r.gown;
    void _veil;
    expect((parseRoom({ ...r, gown: older }, "gown") as GownRoom).gown.veil).toBeDefined();
  });
  it("drags coalesce into one undo step", () => {
    let h = startHistory(1);
    h = commit(h, 2, "drag");
    h = commit(h, 3, "drag", "drag");
    h = commit(h, 4, "drag", "drag");
    expect(undo(h).present).toBe(1);
    expect(redo(undo(h)).present).toBe(4);
  });
});
