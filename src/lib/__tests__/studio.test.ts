import { describe, expect, it } from "vitest";
import {
  DEFAULT_DESIGN, LINEN_LOOKS, applyLinenLook, comfort, commit, initialDesign, parseDesign, redo, resizeTable,
  setClothColor, setNapkinColor, setSeats, setShape, snapToRental, startHistory, suggestSeats, tablePlan, undo,
} from "../studio/design";

describe("seating rules", () => {
  it("matches rental-house conventions", () => {
    expect(suggestSeats("round", 60, 60, false)).toBe(8);
    expect(suggestSeats("round", 72, 72, false)).toBe(10);
    expect(suggestSeats("round", 48, 48, false)).toBe(6);
    expect(suggestSeats("rectangle", 96, 30, false)).toBe(8);
    expect(suggestSeats("rectangle", 72, 30, false)).toBe(6);
    expect(suggestSeats("rectangle", 96, 40, true)).toBe(10);
    expect(suggestSeats("square", 60, 60, false)).toBe(8);
  });
  it("states the remainder plainly", () => {
    expect(tablePlan(118, 8).text).toBe("14 tables of 8, 1 of 6");
    expect(tablePlan(120, 8).text).toBe("15 tables of 8");
    expect(tablePlan(5, 8).text).toBe("1 table of 5");
    expect(tablePlan(118, 8).tables).toBe(15);
  });
  it("warns but never blocks when seats get tight", () => {
    const c = comfort({ ...DEFAULT_DESIGN.table, seats: 10 });
    expect(c.label).toBe("Tight");
    expect(c.warn).toBe(true);
    expect(comfort(DEFAULT_DESIGN.table).label).toBe("Comfortable");
  });
  it("keeps seats coupled to size until set by hand", () => {
    const bigger = resizeTable(DEFAULT_DESIGN, { length: 72, width: 72 });
    expect(bigger.table.seats).toBe(10);
    const byHand = resizeTable(setSeats(DEFAULT_DESIGN, 9), { length: 72, width: 72 });
    expect(byHand.table.seats).toBe(9);
    expect(setShape(byHand, "rectangle").table).toMatchObject({ length: 96, width: 30, seats: 8, seatsByHand: false });
  });
  it("snaps dragged sizes to rental sizes", () => {
    expect(snapToRental("round", 63).length).toBe(60);
    expect(snapToRental("round", 70).length).toBe(72);
  });
});

describe("linen colors", () => {
  it("re-suggests runner and napkin colors but never overwrites a hand pick", () => {
    const navy = setClothColor(DEFAULT_DESIGN, "#2B3550");
    expect(navy.linens.napkinColor).toBe("#E9D9B8");
    const picked = setClothColor(setNapkinColor(DEFAULT_DESIGN, "#6A2732"), "#2B3550");
    expect(picked.linens.napkinColor).toBe("#6A2732");
    expect(picked.linens.layerColor).toBe("#E9D9B8");
  });
  it("a look clears the hand-picked locks", () => {
    const d = applyLinenLook(setNapkinColor(DEFAULT_DESIGN, "#6A2732"), LINEN_LOOKS[1]);
    expect(d.linens.locked.napkinColor).toBe(false);
    expect(d.linens.fabric).toBe("satin");
  });
});

describe("history", () => {
  it("undoes, redoes and coalesces slider drags", () => {
    let h = startHistory(DEFAULT_DESIGN);
    h = commit(h, { ...h.present, venue: { ...h.present.venue, houseLights: 0.4 } }, "dim");
    h = commit(h, { ...h.present, venue: { ...h.present.venue, houseLights: 0.3 } }, "dim", "dim");
    expect(h.past).toHaveLength(1);
    h = undo(h);
    expect(h.present).toEqual(DEFAULT_DESIGN);
    expect(redo(h).present.venue.houseLights).toBe(0.3);
  });
});

describe("drafts", () => {
  it("rejects malformed drafts and sizes the default to the guest estimate", () => {
    expect(parseDesign({ version: 2 })).toBeNull();
    expect(parseDesign(JSON.parse(JSON.stringify(DEFAULT_DESIGN)))).toEqual(DEFAULT_DESIGN);
    expect(initialDesign(86).table.guests).toBe(86);
  });
});

import { applyStyle, overrideCount, resetTable, seatStyle, tableStyle } from "../studio/design";
describe("All / Just this one", () => {
  const one = (table: number, seat: number | null = null) => ({ table, seat });
  it("Just this one changes only the selected table", () => {
    const d = applyStyle(DEFAULT_DESIGN, { cloth: "#2B3550" }, "one", one(3));
    expect(tableStyle(d, 3).cloth).toBe("#2B3550");
    expect(tableStyle(d, 0).cloth).toBe(DEFAULT_DESIGN.linens.cloth);
  });
  it("Just this one with a chair selected changes only that chair's chair and napkin", () => {
    const d = applyStyle(DEFAULT_DESIGN, { chair: "ghost", cloth: "#2B3550" }, "one", one(0, 2));
    expect(seatStyle(d, 0, 2).chair).toBe("ghost");
    expect(seatStyle(d, 0, 1).chair).toBe("chiavari");
    expect(tableStyle(d, 0).cloth).toBe("#2B3550"); // cloth is a table thing, so it goes on the chair's table
  });
  it("All restyles everything and clears one-off changes to the same thing", () => {
    let d = applyStyle(DEFAULT_DESIGN, { chair: "ghost" }, "one", one(0, 2));
    d = applyStyle(d, { cloth: "#2B3550" }, "one", one(4));
    d = applyStyle(d, { chair: "crossback" }, "all", one(0));
    expect(seatStyle(d, 0, 2).chair).toBe("crossback");
    expect(tableStyle(d, 4).cloth).toBe("#2B3550"); // untouched field keeps its one-off change
    expect(overrideCount(d)).toEqual({ tables: 1, seats: 0 });
  });
  it("resets one table", () => {
    const d = resetTable(applyStyle(DEFAULT_DESIGN, { chair: "ghost" }, "one", one(1, 0)), 1);
    expect(overrideCount(d)).toEqual({ tables: 0, seats: 0 });
  });
});
