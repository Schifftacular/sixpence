import { describe, expect, it } from "vitest";
import { findDate, findMoney, guessDocType, parseCsv, readDocument, readGuestCsv, readText } from "../book/read";

// All made-up businesses and people.
const CONTRACT = `Juniper & Rye Photography
hello@juniperrye.example · (555) 010-2233 · www.juniperrye.example

Wedding Photography Agreement

Package: 8 hours of coverage with two photographers.
A non-refundable deposit of $1,200.00 is due at signing, March 3, 2027.
Second payment of $900 due 06/15/2027.
The remaining balance of $1,900.00 is due
September 1, 2027.
Cancellation: see section 7.`;

describe("the in-app reader", () => {
  it("finds dates and money the way people write them", () => {
    expect(findDate("due March 3, 2027")?.iso).toBe("2027-03-03");
    expect(findDate("by 06/15/2027 please")?.iso).toBe("2027-06-15");
    expect(findDate("on 1 Sept 2027")?.iso).toBe("2027-09-01");
    expect(findDate("2027-02-30")).toBeNull();
    expect(findMoney("total $12,450.50 incl. tax")?.amount).toBe(12450.5);
    expect(findMoney("12 guests")).toBeNull();
  });
  it("reads a typed contract into a vendor and its payments", () => {
    const p = readText(CONTRACT);
    const vendor = p.find((x) => x.target === "vendor")!;
    expect(vendor.proposed).toMatchObject({ name: "Juniper & Rye Photography", categoryKey: "photo", email: "hello@juniperrye.example", website: "https://www.juniperrye.example" });
    const pays = p.filter((x) => x.target === "payment").map((x) => x.proposed);
    expect(pays).toEqual([
      { label: "Deposit", amount: 1200, dueOn: "2027-03-03", paid: false },
      { label: "Second payment", amount: 900, dueOn: "2027-06-15", paid: false },
      { label: "Final balance", amount: 1900, dueOn: "2027-09-01", paid: false },
    ]);
    expect(p.find((x) => x.target === "payment")!.meta.amount.quote).toBe("$1,200.00");
  });
  it("proposes nothing from text with nothing to find", () => {
    expect(readText("Thanks so much, talk soon!")).toEqual([]);
    expect(readText("")).toEqual([]);
  });
  it("reads a guest list spreadsheet whatever the column order", () => {
    const csv = `Email,Last Name,First Name,City,State\nana@example.com,Pérez,Ana,Asheville,NC\n,"Chen, Jr.",Maya,,\n,,,,\n`;
    const p = readGuestCsv(csv);
    expect(p).toHaveLength(2);
    expect(p[0].proposed).toEqual({ name: "Ana Pérez", email: "ana@example.com", address: "Asheville, NC" });
    expect(p[1].proposed).toEqual({ name: "Maya Chen, Jr." });
    expect(readGuestCsv("Item,Cost\nFlowers,900")).toEqual([]);
  });
  it("parses quoted cells and other separators", () => {
    expect(parseCsv('a,"b ""c"", d"\n1,2')).toEqual([["a", 'b "c", d'], ["1", "2"]]);
    expect(parseCsv("a;b\n1;2")).toEqual([["a", "b"], ["1", "2"]]);
  });
  it("guesses the kind of document and reads by kind", () => {
    expect(guessDocType("florist_invoice_0042.pdf")).toBe("invoice");
    expect(guessDocType("scan.jpg", "", "image/jpeg")).toBe("unsorted");
    expect(guessDocType("notes.txt", CONTRACT)).toBe("contract");
    const g = readDocument("guests.csv", "Name,Email\nThe Shah family,\nTom Ito,tom@example.com");
    expect(g.docType).toBe("guest_list");
    expect(g.proposals).toHaveLength(2);
    expect(readDocument("pasted.txt", CONTRACT).proposals.length).toBe(4);
  });
});
