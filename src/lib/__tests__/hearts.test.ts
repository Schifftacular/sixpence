import { describe, expect, it } from "vitest";
import { fingerprint, firstName, heartState, loversLine, matchKeyOf, newMatchesSince, paletteKey } from "@/lib/hearts";

const A = "user-a", B = "user-b";

describe("hearts", () => {
  it("gives the same thing the same key whoever taps it", () => {
    expect(matchKeyOf({ kind: "photo", title: "x", imageUrl: "https://img/1" })).toBe("photo:https://img/1");
    expect(matchKeyOf({ kind: "place", title: "Barn", placeId: "p1" })).toBe("place:p1");
    expect(matchKeyOf({ kind: "embed", title: "Pin", sourceUrl: "https://pin/1" })).toBe("url:https://pin/1");
    expect(matchKeyOf({ kind: "note", title: "  Signature drink: Mule " })).toBe("note:signature drink: mule");
    expect(matchKeyOf({ kind: "design", title: "v1", matchKey: "design:table:abc" })).toBe("design:table:abc");
  });

  it("matches a palette wherever it was hearted", () => {
    expect(paletteKey(["#AABBCC", "#112233"])).toBe(paletteKey(["#aabbcc", " #112233"]));
  });

  it("fingerprints looks regardless of key order", () => {
    expect(fingerprint({ a: 1, b: { c: 2, d: 3 } })).toBe(fingerprint({ b: { d: 3, c: 2 }, a: 1 }));
    expect(fingerprint({ a: 1 })).not.toBe(fingerprint({ a: 2 }));
  });

  it("reads who loved it from my side", () => {
    expect(heartState([], A)).toBe("none");
    expect(heartState([{ userId: A }], A)).toBe("me");
    expect(heartState([{ userId: B }], A)).toBe("partner");
    expect(heartState([{ userId: A }, { userId: B }], A)).toBe("both");
    expect(loversLine("partner", "Sam")).toBe("Sam loved this");
    expect(loversLine("both", "Sam")).toBe("You both loved this");
  });

  it("uses first names on cards", () => {
    expect(firstName("Sam Rivera")).toBe("Sam");
    expect(firstName("  ")).toBe("Your partner");
    expect(firstName(null, "You")).toBe("You");
  });

  it("counts matches made since a time by when the second heart landed", () => {
    const items = [
      { hearts: [{ userId: A, at: "2026-12-01T00:00:00Z" }, { userId: B, at: "2026-12-05T00:00:00Z" }] },
      { hearts: [{ userId: A, at: "2026-12-01T00:00:00Z" }, { userId: B, at: "2026-12-02T00:00:00Z" }] },
      { hearts: [{ userId: A, at: "2026-12-06T00:00:00Z" }] },
    ];
    expect(newMatchesSince(items, "2026-12-03T00:00:00Z")).toBe(1);
    expect(newMatchesSince(items, null)).toBe(0);
  });
});
