import { describe, expect, it } from "vitest";
import { costRange } from "../plan/cost";
import { generatePlan, splitBudget } from "../plan/generate-plan";

const TODAY = "2026-11-19";

describe("generatePlan", () => {
  it("fills skipped answers with marked estimates", () => {
    const p = generatePlan({ date: { kind: "unknown" }, guests: null, budget: null, stage: "just_engaged", priorities: [], location: null }, TODAY);
    expect(p.dateIsEstimate).toBe(true);
    expect(p.date).toBe("2027-11-19");
    expect(p.guests).toBe(117);
    expect(p.guestsIsEstimate).toBe(true);
    expect(p.budget).toBe(costRange(117).typical);
    expect(p.budgetIsEstimate).toBe(true);
  });

  it("is deterministic", () => {
    const a = { date: { kind: "exact" as const, value: "2027-09-18" }, guests: 90, budget: 30000, stage: "venue_booked" as const, priorities: ["photos" as const], location: null };
    expect(generatePlan(a, TODAY)).toEqual(generatePlan(a, TODAY));
  });

  it("marks tasks done by planning stage and keeps first steps open", () => {
    const p = generatePlan({ date: { kind: "exact", value: "2027-09-18" }, guests: 90, budget: 30000, stage: "venue_booked", priorities: [], location: null }, TODAY);
    expect(p.tasks.find((t) => t.key === "book_venue")?.status).toBe("done");
    expect(p.tasks.find((t) => t.key === "book_photo")?.status).toBe("todo");
    expect(p.firstSteps).toHaveLength(3);
    expect(p.firstSteps.every((t) => t.status === "todo")).toBe(true);
  });

  it("never dates a task before today", () => {
    const p = generatePlan({ date: { kind: "exact", value: "2027-01-10" }, guests: 50, budget: 15000, stage: "just_engaged", priorities: [], location: null }, TODAY);
    expect(p.tasks.every((t) => t.dueDate >= TODAY)).toBe(true);
  });

  it("puts winter weddings in December of the chosen year", () => {
    const p = generatePlan({ date: { kind: "season", season: "winter", year: 2027 }, guests: null, budget: null, stage: "just_engaged", priorities: [], location: null }, TODAY);
    expect(p.date).toBe("2027-12-15");
    expect(p.dateFlex).toBe("winter 2027");
  });
});

describe("splitBudget", () => {
  it("adds up exactly to the total", () => {
    for (const total of [12345, 30000, 87650]) {
      expect(splitBudget(total, []).reduce((a, c) => a + c.planned, 0)).toBe(total);
    }
  });
  it("boosts the couple's priorities", () => {
    const base = splitBudget(30000, []).find((c) => c.key === "photo")!.planned;
    const boosted = splitBudget(30000, ["photos"]).find((c) => c.key === "photo")!.planned;
    expect(boosted).toBeGreaterThan(base);
  });
});

import { activeKey, navFor } from "../nav";
describe("navFor", () => {
  const owner = (date: string) => navFor({ weddingId: "w", role: "owner", weddingDate: date, today: "2026-11-19" });
  it("gives funders a short version with no guests", () => {
    const n = navFor({ weddingId: "w", role: "funder", weddingDate: "2027-09-18", today: "2026-11-19" });
    expect(n.places.map((i) => i.key)).toEqual(["home", "budget", "contribution"]);
    expect(n.plan).toEqual([]);
  });
  it("gives planners three places: Home, Plan, Explore", () => {
    const n = owner("2027-09-18");
    expect(n.places.map((i) => i.key)).toEqual(["home", "plan", "explore"]);
    expect(n.plan.map((i) => i.key)).toEqual(["todo", "budget", "guests", "vendors", "day", "book", "website"]);
    expect(n.explore.map((i) => i.key)).toEqual(["for-you", "ideas", "vendors", "tools", "saved"]);
  });
  it("moves The Day to the front in the final three months", () => {
    expect(owner("2027-01-20").plan[0].key).toBe("day");
    expect(owner("2027-09-18").plan[0].key).toBe("todo");
  });
  it("finds the active place and tab by longest prefix", () => {
    const n = owner("2027-09-18");
    expect(activeKey(n.places, "/w/w")).toBe("home");
    expect(activeKey(n.places, "/w/w/c/florist")).toBe("plan");
    expect(activeKey(n.places, "/w/w/explore/ideas/music")).toBe("explore");
    expect(activeKey(n.places, "/w/w/settings")).toBeUndefined();
    expect(activeKey(n.plan, "/w/w/plan/day")).toBe("day");
    expect(activeKey(n.plan, "/w/w/plan")).toBe("todo");
    expect(activeKey(n.explore, "/w/w/explore/venues")).toBe("vendors");
    expect(activeKey(n.explore, "/w/w/explore")).toBe("for-you");
  });
});

import { colorName, paletteQuery } from "../explore/color";
describe("palette search", () => {
  it("names colors and skips neutrals in the query", () => {
    expect(colorName("#8DA4BE")).toBe("dusty blue");
    expect(paletteQuery(["#FFFFFF", "#B7C4A8", "#6B1E2E"])).toBe("sage burgundy wedding");
  });
});

import { taskHelp } from "../plan/task-help";
describe("taskHelp", () => {
  it("links a booking task to the directory, its guide and its category page", () => {
    const h = taskHelp({ template_key: "book_catering", category: "catering", status: "todo" });
    expect(h.map((x) => x.kind)).toEqual(["find", "guide", "place"]);
    expect(h[2].href).toBe("/c/catering");
  });
  it("helps tasks without a template key from their wording and category", () => {
    const h = taskHelp({ template_key: null, category: "catering", status: "todo", title: "Book a caterer" });
    expect(h.map((x) => x.kind)).toEqual(["find", "guide", "place"]);
    expect(taskHelp({ template_key: null, category: "photo", status: "todo", title: "Send a shot list" }).map((x) => x.kind)).toEqual(["place"]);
  });
  it("drops find and tool links once a task is done", () => {
    expect(taskHelp({ template_key: "book_rentals", category: "rentals", status: "done" }).map((x) => x.kind)).toEqual(["place"]);
  });
});

import { holidaysNear, saturdays, sunsetLabel, typicalWeather, usHolidays } from "../explore/dates";
describe("date finder", () => {
  it("knows floating holidays", () => {
    const h = usHolidays(2027);
    expect(h.find((x) => x.name === "Labor Day")?.date).toBe("2027-09-06");
    expect(h.find((x) => x.name === "Thanksgiving")?.date).toBe("2027-11-25");
    expect(h.find((x) => x.name === "Memorial Day")?.date).toBe("2027-05-31");
  });
  it("lists Saturdays and flags a long weekend", () => {
    expect(saturdays("2027-09")).toEqual(["2027-09-04", "2027-09-11", "2027-09-18", "2027-09-25"]);
    expect(holidaysNear("2027-09-04").map((x) => x.name)).toContain("Labor Day");
    expect(holidaysNear("2027-09-18")).toEqual([]);
  });
  it("computes a believable sunset in local time", () => {
    // Iowa City area, mid September: around 7:10 PM Central.
    expect(sunsetLabel("2027-09-18", 41.66, -91.53, "Iowa City, IA")).toMatch(/^7:(0|1)\d PM$/);
    // Asheville, early July: about 8:49 PM Eastern (it sits west of the rough longitude line).
    expect(sunsetLabel("2027-07-03", 35.6, -82.55, "Asheville, NC")).toMatch(/^8:4\d PM$/);
  });
  it("summarizes weather history around a date", () => {
    const hist = Array.from({ length: 10 }, (_, y) => Array.from({ length: 15 }, (_, d) => ({ date: `${2015 + y}-09-${String(11 + d).padStart(2, "0")}`, high: 75 + (d % 3), rain: d % 5 === 0 ? 5 : 0 }))).flat();
    const t = typicalWeather("2027-09-18", hist)!;
    expect(t.high).toBe(76);
    expect(t.rainChance).toBe(20);
    expect(t.years).toBe(10);
  });
});

import { plural } from "../plan/templates";
describe("plural", () => {
  it("handles y and 'or'", () => {
    expect(plural("rental company")).toBe("rental companies");
    expect(plural("DJ or band")).toBe("DJs or bands");
    expect(plural("florist")).toBe("florists");
  });
});
