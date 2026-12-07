import { describe, expect, it } from "vitest";
import { clock, draftContent, fundLinks, SiteContent, slugFor } from "../website/types";

describe("website helpers", () => {
  it("makes web addresses from couple names", () => {
    expect(slugFor("Jordan & Sam")).toBe("jordan-and-sam");
    expect(slugFor("Zoë + Ana")).toBe("zoe-and-ana");
    expect(slugFor("Al")).toBe("our-wedding-al");
    expect(slugFor("A".repeat(80))).toHaveLength(34);
  });
  it("formats ceremony times", () => {
    expect(clock("16:30:00")).toBe("4:30 PM");
    expect(clock("09:05")).toBe("9:05 AM");
    expect(clock("12:00")).toBe("12:00 PM");
  });
  it("drafts a schedule from the plan", () => {
    const c = draftContent({ date: "2027-09-18", location_text: "Asheville, NC", ceremony_time: "16:30" });
    expect(c.schedule[0]).toMatchObject({ title: "Ceremony", when: "Saturday, 4:30 PM" });
    expect(c.travelNote).toContain("Asheville");
    expect(SiteContent.safeParse(c).success).toBe(true);
  });
  it("builds fund links without ever handling money", () => {
    const links = fundLinks({ title: "Honeymoon", note: "", goal: null, venmo: "@sam-j", paypal: "samj", zelle: "sam@example.com" });
    expect(links.map((l) => l.href)).toEqual(["https://venmo.com/u/sam-j", "https://paypal.me/samj", null]);
  });
  it("rejects links that aren't web links", () => {
    const bad = { headline: "", story: "", travelNote: "", schedule: [], hotels: [], faq: [], funds: [], registries: [{ store: "x", url: "javascript:alert(1)" }] };
    expect(SiteContent.safeParse(bad).success).toBe(false);
    const evil = { ...bad, registries: [], funds: [{ title: "x", venmo: "a/../b" }] };
    expect(SiteContent.safeParse(evil).success).toBe(false);
  });
});
