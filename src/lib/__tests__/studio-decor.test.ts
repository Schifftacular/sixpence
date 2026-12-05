import { describe, expect, it } from "vitest";
import {
  DEFAULT_DESIGN, RECIPES, SETTING_LOOKS, applyStyle, baseStyle, blocksConversation, bloomColors, centerpieceCount, metalsOf, parseDesign, seatStyle,
  setShape, suggestGlaze, tableStyle, type Design,
} from "../studio/design";
import { applyRepeat, arrange, clampToTable, itemAt, itemsPatch, mirrorItem, moveItem, placeItem, reflow, repeatPositions, unlinkItem } from "../studio/items";
import { WHOLE_LOOKS, applyRecipe, applyWholeLook, surpriseLook, variations } from "../studio/looks";
import { shoppingList } from "../studio/shopping";

const base = reflow(DEFAULT_DESIGN);
const all = { table: 0, seat: null };
const banquet = reflow(setShape(DEFAULT_DESIGN, "rectangle"));

describe("place setting", () => {
  it("links one metal across every slot until a slot is unlinked", () => {
    let d = applyStyle(base, { metal: "silver" }, "all", all);
    expect(Object.values(metalsOf(baseStyle(d)))).toEqual(["silver", "silver", "silver", "silver"]);
    d = applyStyle(d, { chargerMetal: "gold" }, "all", all);
    d = applyStyle(d, { metal: "black" }, "all", all);
    expect(metalsOf(baseStyle(d))).toEqual({ flatwareMetal: "black", chargerMetal: "gold", rimMetal: "black", glassMetal: "black" });
  });
  it("a whole-setting look relinks the metals", () => {
    const d = applyStyle(applyStyle(base, { chargerMetal: "copper" }, "all", all), SETTING_LOOKS[1].apply, "all", all);
    expect(baseStyle(d).chargerMetal).toBeNull();
    expect(baseStyle(d).metal).toBe("black");
  });
  it("changes one seat's setting in Just this one, and All clears it", () => {
    let d = applyStyle(base, { glaze: "sage", glasses: "full" }, "one", { table: 1, seat: 2 });
    expect(seatStyle(d, 1, 2).glaze).toBe("sage");
    expect(seatStyle(d, 1, 3).glaze).toBe("white");
    d = applyStyle(d, { glaze: "ivory" }, "all", all);
    expect(seatStyle(d, 1, 2).glaze).toBe("ivory");
    expect(seatStyle(d, 1, 2).glasses).toBe("full");
  });
  it("suggests a glaze that stands out from the linen", () => {
    expect(suggestGlaze("#FBFBF8", false)).toBe("ivory");
    expect(suggestGlaze("#2B3550", false)).toBe("white");
    expect(suggestGlaze("#FBFBF8", true)).toBe("white");
  });
});

describe("centerpieces", () => {
  it("puts one in the middle of a round and one per four guests on a long table", () => {
    expect(centerpieceCount(base.table)).toBe(1);
    expect(base.centerpiece.items.filter((i) => i.auto === "cp")).toHaveLength(1);
    const long = reflow({ ...banquet, centerpiece: { ...banquet.centerpiece, cpType: "low" } });
    expect(centerpieceCount(long.table)).toBe(2);
    expect(long.centerpiece.items.filter((i) => i.kind === "low")).toHaveLength(2);
  });
  it("flags tall pieces in the sightline and not ones above it", () => {
    const tall = reflow(applyStyle(base, { cpType: "tall", cpHeight: 20 }, "all", all));
    expect(blocksConversation(baseStyle(tall))).toBe(true);
    expect(blocksConversation(baseStyle(applyStyle(tall, { cpHeight: 30 }, "all", all)))).toBe(false);
    expect(blocksConversation(baseStyle(base))).toBe(false);
  });
  it("matches the linens, lifting dark colors so flowers still read", () => {
    expect(bloomColors(baseStyle(base))).toContain("#F4EEE1");
    const dark = bloomColors({ ...baseStyle(base), cloth: "#2B3550" });
    expect(dark).not.toContain("#2B3550");
    expect(bloomColors({ ...baseStyle(base), palette: "jewel" })).toHaveLength(4);
  });
  it("a second type sits around the first", () => {
    const d = reflow(applyStyle(base, { cpSecond: "bud" }, "all", all));
    expect(d.centerpiece.items.filter((i) => i.kind === "bud")).toHaveLength(3);
  });
});

describe("arranging", () => {
  it("keeps pieces on the usable part of the table", () => {
    const p = clampToTable(base.table, 100, 0);
    expect(p.x).toBeLessThanOrEqual(base.table.length / 2 - 14);
    for (const i of banquet.centerpiece.items) expect(Math.abs(i.z)).toBeLessThanOrEqual(banquet.table.width / 2);
  });
  it("never replaces a piece placed by hand", () => {
    const placed = placeItem(base.table, base.centerpiece.items, "lantern", 5, 5);
    let d = reflow(applyStyle(base, itemsPatch(placed.items), "all", all));
    d = reflow(applyStyle(d, { cpType: "tall", cpByHand: false }, "all", all));
    d = applyRecipe(d, RECIPES[2]);
    expect(d.centerpiece.items.some((i) => i.id === placed.id)).toBe(true);
    expect(d.centerpiece.items.some((i) => i.kind === "tall")).toBe(true);
    expect(d.centerpiece.items.some((i) => i.kind === "pillar")).toBe(true);
  });
  it("stops re-arranging a group once one of its pieces is moved", () => {
    const cp = base.centerpiece.items.find((i) => i.auto === "cp")!;
    let d = reflow(applyStyle(base, itemsPatch(moveItem(base.table, base.centerpiece.items, cp.id, 6, 0), cp), "all", all));
    expect(d.centerpiece.cpByHand).toBe(true);
    const before = d.centerpiece.items.filter((i) => i.kind === "low").length;
    d = reflow({ ...d, table: { ...d.table, length: 72, width: 72 } });
    expect(d.centerpiece.items.filter((i) => i.kind === "low")).toHaveLength(before);
    expect(d.centerpiece.items.find((i) => i.id === cp.id)!.x).toBe(6);
  });
  it("gives one table its own arrangement and leaves the rest alone", () => {
    const d = reflow(applyStyle(base, { cpType: "tree", cpByHand: false }, "one", { table: 2, seat: null }));
    expect(tableStyle(d, 2).items.some((i) => i.kind === "tree")).toBe(true);
    expect(tableStyle(d, 0).items.some((i) => i.kind === "tree")).toBe(false);
    const back = reflow(applyStyle(d, { cpType: "low", cpByHand: false }, "one", { table: 2, seat: null }));
    expect(back.overrides.tables["2"]?.items).toBeUndefined();
  });
  it("repeats in a row or a ring and keeps the copies linked", () => {
    expect(repeatPositions(banquet.table, { x: 0, z: 0 }, "row", 5)).toHaveLength(5);
    const placed = placeItem(base.table, [], "votive", 8, 0);
    const ring = applyRepeat(base.table, placed.items, placed.id, "ring", 6).items;
    expect(ring).toHaveLength(6);
    expect(new Set(ring.map((i) => i.link)).size).toBe(1);
    const r0 = Math.hypot(ring[0].x, ring[0].z);
    for (const i of ring) expect(Math.hypot(i.x, i.z)).toBeCloseTo(r0, 0);
    const moved = moveItem(base.table, ring, ring[0].id, ring[0].x + 2, ring[0].z);
    expect(moved[1].x).toBeCloseTo(ring[1].x + 2, 1);
    const alone = moveItem(base.table, unlinkItem(ring, ring[0].id), ring[0].id, 0, 0);
    expect(alone[1].x).toBe(ring[1].x);
  });
  it("mirrors across the table and moves the twin the opposite way", () => {
    const placed = placeItem(base.table, [], "taper", 8, 3);
    const m = mirrorItem(placed.items, placed.id, "across");
    expect(m).toHaveLength(2);
    expect(m[1].x).toBe(-8);
    const moved = moveItem(base.table, m, placed.id, 10, 3);
    expect(moved[1].x).toBe(-10);
    expect(mirrorItem(m, placed.id, "along")).toHaveLength(4);
    expect(mirrorItem(placeItem(base.table, [], "taper", 0, 0).items, "nope", "across")).toHaveLength(1);
  });
  it("finds the piece under a finger", () => {
    const cp = base.centerpiece.items.find((i) => i.auto === "cp")!;
    expect(itemAt(base.centerpiece.items, cp.x + 2, cp.z)?.id).toBeDefined();
    expect(itemAt([], 0, 0)).toBeNull();
    expect(arrange(base.table, baseStyle(base)).length).toBe(base.centerpiece.items.length);
  });
});

describe("lighting", () => {
  it("a recipe never overwrites lights set by hand", () => {
    const hand: Design = { ...base, venue: { ...base.venue, houseLights: 0.9 }, lighting: { ...base.lighting, overhead: "lanterns", locked: { overhead: true, dimmer: true, candles: false } } };
    const d = applyRecipe(hand, RECIPES[0]);
    expect(d.lighting.overhead).toBe("lanterns");
    expect(d.venue.houseLights).toBe(0.9);
    expect(d.lighting.candles).toBe(RECIPES[0].candles);
    expect(d.lighting.recipe).toBe("candlelit");
  });
  it("places the recipe's candles", () => {
    const d = applyRecipe(base, RECIPES.find((r) => r.key === "garden-glow")!);
    expect(d.centerpiece.items.filter((i) => i.kind === "votive")).toHaveLength(7);
    expect(d.centerpiece.items.some((i) => i.kind === "taper")).toBe(false);
  });
});

describe("looks, variations and the list", () => {
  it("every whole look dresses the table and keeps the guest count", () => {
    for (const l of WHOLE_LOOKS) {
      const d = applyWholeLook({ ...base, table: { ...base.table, guests: 90 } }, l);
      expect(d.table.guests).toBe(90);
      expect(d.venue.key).toBe(l.venue);
      expect(d.lighting.recipe).toBe(l.recipe);
      expect(parseDesign(JSON.parse(JSON.stringify(d)))).toEqual(d);
    }
    let n = 0;
    expect(parseDesign(surpriseLook(base, () => ((n += 0.37) % 1)))).not.toBeNull();
  });
  it("offers three neighbours that each differ from the design", () => {
    const v = variations(base);
    expect(v).toHaveLength(3);
    for (const x of v) expect(JSON.stringify(x.design)).not.toBe(JSON.stringify(base));
  });
  it("counts everything across all tables, one-off changes included", () => {
    const d = reflow(applyStyle({ ...base, table: { ...base.table, guests: 20 } }, { glaze: "sage" }, "one", { table: 0, seat: 0 }));
    const list = shoppingList(d);
    const rows = (k: string) => list.find((g) => g.key === k)!.rows;
    expect(rows("table").find((r) => r.label.includes("table"))!.qty).toBe(3);
    expect(rows("table").filter((r) => r.label.includes("chair")).reduce((a, r) => a + r.qty, 0)).toBe(20);
    expect(rows("setting").filter((r) => r.label.startsWith("Dinner plate")).map((r) => r.qty).sort()).toEqual([1, 19]);
    expect(rows("centerpieces")[0].qty).toBe(3);
    expect(rows("lighting").reduce((a, r) => a + r.qty, 0)).toBeGreaterThan(0);
  });
  it("reads old drafts that predate these steps", () => {
    const old = { version: 1, venue: base.venue, table: base.table, linens: base.linens, overrides: { tables: {}, seats: {} } };
    const d = parseDesign(old)!;
    expect(reflow(d).centerpiece.items.length).toBeGreaterThan(0);
  });
});
