// The in-app reader: rules only, no AI, nothing leaves the app.
// It handles what code can read reliably (spreadsheets saved as CSV, and typed or pasted text) and proposes
// vendors, payments and households. Every proposal is staged for a person to confirm; nothing here writes to the plan.
// Scans, photos and PDFs are filed and wait for the document reader (architecture section 5a).
import { CATEGORIES } from "@/lib/plan/templates";

export const DOC_TYPES = [
  { key: "contract", name: "Contract" }, { key: "quote", name: "Quote" }, { key: "invoice", name: "Invoice" }, { key: "receipt", name: "Receipt" },
  { key: "guest_list", name: "Guest list" }, { key: "budget_sheet", name: "Budget sheet" }, { key: "brochure", name: "Brochure" },
  { key: "handwritten", name: "Handwritten note" }, { key: "business_card", name: "Business card" }, { key: "invitation_proof", name: "Invitation proof" },
  { key: "inspiration", name: "Inspiration" }, { key: "unsorted", name: "Unsorted" },
] as const;
export type DocType = (typeof DOC_TYPES)[number]["key"];
export const docTypeName = (k: string) => DOC_TYPES.find((d) => d.key === k)?.name ?? "Unsorted";

export type Confidence = "high" | "check" | "low";
export type FieldMeta = Record<string, { confidence: Confidence; quote?: string }>;
export type Target = "vendor" | "payment" | "household";
export type Proposal =
  | { target: "vendor"; proposed: { name: string; categoryKey: string; email?: string; phone?: string; website?: string }; meta: FieldMeta }
  | { target: "payment"; proposed: { label: string; amount: number; dueOn: string | null; paid: boolean }; meta: FieldMeta }
  | { target: "household"; proposed: { name: string; email?: string; address?: string }; meta: FieldMeta };

/** File types the in-app reader can read as text. */
export const isTextFile = (name: string, mime: string) => /\.(csv|txt|tsv)$/i.test(name) || mime === "text/plain" || mime === "text/csv";
export const isImage = (mime: string) => mime.startsWith("image/");

// ---------- What kind of document is it? ----------

const TYPE_HINTS: [DocType, RegExp][] = [
  ["guest_list", /\b(guest\s*list|rsvp|invite\s*list|households?)\b/i],
  ["invoice", /\b(invoice|amount\s+due|bill\s+to|balance\s+due)\b/i],
  ["receipt", /\b(receipt|paid\s+in\s+full|payment\s+received|thank\s+you\s+for\s+your\s+payment)\b/i],
  ["contract", /\b(contract|agreement|terms\s+and\s+conditions|cancellation|signature|hereinafter)\b/i],
  ["quote", /\b(quote|estimate|proposal|pricing|package)\b/i],
  ["budget_sheet", /\bbudget\b/i],
  ["invitation_proof", /\b(proof|invitation\s+suite)\b/i],
];
/** A first guess from the file name and any text we have. The couple can always change it. */
export function guessDocType(filename: string, text = "", mime = ""): DocType {
  const hay = `${filename.replace(/[_.-]+/g, " ")}\n${text.slice(0, 4000)}`;
  if (/\.(csv|xlsx|tsv)$/i.test(filename) && looksLikeGuestList(text)) return "guest_list";
  for (const [type, re] of TYPE_HINTS) if (re.test(hay)) return type;
  if (/\.(csv|xlsx|tsv)$/i.test(filename)) return "budget_sheet";
  return isImage(mime) ? "unsorted" : "unsorted";
}

// ---------- Spreadsheets ----------

/** A small CSV reader: quoted cells, doubled quotes, commas, tabs or semicolons. */
export function parseCsv(text: string): string[][] {
  const first = text.split(/\r?\n/, 1)[0] ?? "";
  const sep = (first.match(/\t/g)?.length ?? 0) > (first.match(/,/g)?.length ?? 0) ? "\t" : (first.match(/;/g)?.length ?? 0) > (first.match(/,/g)?.length ?? 0) ? ";" : ",";
  const rows: string[][] = [];
  let row: string[] = [], cell = "", quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === sep) { row.push(cell.trim()); cell = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(cell.trim()); cell = "";
      if (row.some((x) => x)) rows.push(row);
      row = [];
    } else cell += c;
  }
  row.push(cell.trim());
  if (row.some((x) => x)) rows.push(row);
  return rows;
}

const COLS: Record<string, RegExp> = {
  name: /^(name|full\s*name|guest|guests?\s*name|household|party|invitee|family)$/i,
  first: /^(first|first\s*name|given\s*name)$/i,
  last: /^(last|last\s*name|surname|family\s*name)$/i,
  email: /e-?mail/i,
  address: /^(address|street|mailing\s*address|address\s*1)$/i,
  city: /^(city|town)$/i,
  state: /^(state|province|region)$/i,
  zip: /^(zip|zip\s*code|postal\s*code|postcode)$/i,
};
function mapColumns(header: string[]) {
  const at: Record<string, number> = {};
  header.forEach((h, i) => { for (const [k, re] of Object.entries(COLS)) if (at[k] === undefined && re.test(h.trim())) at[k] = i; });
  return at;
}
function looksLikeGuestList(text: string) {
  const header = parseCsv(text.slice(0, 2000))[0] ?? [];
  const at = mapColumns(header);
  return at.name !== undefined || (at.first !== undefined && at.last !== undefined);
}

/** A guest list spreadsheet becomes one household per row. Column names are matched, so the order doesn't matter. */
export function readGuestCsv(text: string): Proposal[] {
  const rows = parseCsv(text);
  if (rows.length < 2) return [];
  const at = mapColumns(rows[0]);
  if (at.name === undefined && at.first === undefined) return [];
  const out: Proposal[] = [];
  for (const r of rows.slice(1, 501)) {
    const name = at.name !== undefined ? r[at.name] : [r[at.first!], at.last !== undefined ? r[at.last] : ""].filter(Boolean).join(" ");
    if (!name?.trim()) continue;
    const address = [at.address, at.city, at.state, at.zip].filter((i) => i !== undefined).map((i) => r[i!]).filter(Boolean).join(", ");
    const email = at.email !== undefined && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(r[at.email] ?? "") ? r[at.email] : undefined;
    const meta: FieldMeta = { name: { confidence: "high", quote: name } };
    if (email) meta.email = { confidence: "high", quote: email };
    if (address) meta.address = { confidence: "high", quote: address };
    out.push({ target: "household", proposed: { name: name.trim().slice(0, 200), ...(email ? { email } : {}), ...(address ? { address: address.slice(0, 400) } : {}) }, meta });
  }
  return out;
}

// ---------- Text: contracts, quotes and invoices that were typed or pasted ----------

const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
const pad = (n: number) => String(n).padStart(2, "0");
/** Dates as people write them: 2027-03-01, 3/1/2027, March 1, 2027, 1 March 2027. Returns ISO or null. */
export function findDate(s: string): { iso: string; quote: string } | null {
  let m = s.match(/\b(20\d{2})-(\d{1,2})-(\d{1,2})\b/);
  if (m) return valid(+m[1], +m[2], +m[3], m[0]);
  m = s.match(/\b(\d{1,2})\/(\d{1,2})\/(20\d{2}|\d{2})\b/);
  if (m) return valid(m[3].length === 2 ? 2000 + +m[3] : +m[3], +m[1], +m[2], m[0]);
  const mon = MONTHS.map((x) => `${x}|${x.slice(0, 3)}`).join("|") + "|sept";
  m = s.match(new RegExp(`\\b(${mon})\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?,?\\s+(20\\d{2})\\b`, "i"));
  if (m) return valid(+m[3], MONTHS.findIndex((x) => x.startsWith(m![1].toLowerCase().slice(0, 3))) + 1, +m[2], m[0]);
  m = s.match(new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(${mon})\\.?,?\\s+(20\\d{2})\\b`, "i"));
  if (m) return valid(+m[3], MONTHS.findIndex((x) => x.startsWith(m![2].toLowerCase().slice(0, 3))) + 1, +m[1], m[0]);
  return null;
}
function valid(y: number, mo: number, d: number, quote: string) {
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  const dt = new Date(Date.UTC(y, mo - 1, d));
  return dt.getUTCDate() === d ? { iso: `${y}-${pad(mo)}-${pad(d)}`, quote } : null;
}
/** Money with a currency sign: $1,250.00 or $ 900. */
export function findMoney(s: string): { amount: number; quote: string } | null {
  const m = s.match(/\$\s?(\d{1,3}(?:,\d{3})+|\d+)(\.\d{2})?/);
  if (!m) return null;
  const amount = Number((m[1] + (m[2] ?? "")).replace(/,/g, ""));
  return amount > 0 && amount <= 10_000_000 ? { amount, quote: m[0] } : null;
}

const PAY_WORDS: [RegExp, string][] = [
  [/\b(non-?refundable\s+)?(deposit|retainer|booking\s+fee)\b/i, "Deposit"],
  [/\b(second|2nd)\s+(payment|installment)\b/i, "Second payment"],
  [/\b(final|remaining)\s+(payment|balance)\b|\bbalance\s+(due|owed|of)\b|\bbalance\b/i, "Final balance"],
  [/\b(installment|payment)\b/i, "Payment"],
];
const CATEGORY_WORDS: [string, RegExp][] = [
  ["photo", /\b(photograph\w*|photo\s+(session|package))\b/i], ["video", /\b(videograph\w*|film(s|maker)?)\b/i],
  ["catering", /\b(cater\w*|per\s+plate|menu\s+tasting|bar\s+service)\b/i], ["flowers", /\b(flor(al|ist)\w*|bouquets?|centerpieces?)\b/i],
  ["music", /\b(dj|band|musicians?|string\s+quartet)\b/i], ["cake", /\b(cake|bakery|desserts?)\b/i],
  ["venue", /\b(venue|ballroom|site\s+fee|rental\s+of\s+the\s+(hall|space))\b/i], ["beauty", /\b(hair|makeup)\b/i],
  ["stationery", /\b(invitations?|stationery|save\s+the\s+dates?)\b/i], ["transport", /\b(shuttle|limo\w*|transportation)\b/i],
  ["rentals", /\b(rentals?|linens?|tent)\b/i], ["planner", /\b(coordinat\w+|wedding\s+planner|planning\s+services)\b/i],
  ["officiant", /\bofficiant\b/i], ["attire", /\b(bridal|gown|tuxedo|alterations)\b/i],
];
const CATEGORY_KEYS = new Set<string>(CATEGORIES.map((c) => c.key));

/**
 * Read typed or pasted text. Finds the business (name, email, phone, website, likely category) and each payment
 * line (a dollar amount next to "deposit", "balance" and the like, with its date when one is on the line).
 * Everything is marked "check": rules can misread, so a person confirms each line.
 */
export function readText(text: string): Proposal[] {
  const lines = text.split(/\r?\n/).map((l) => l.replace(/\s+/g, " ").trim()).filter(Boolean).slice(0, 2000);
  if (!lines.length) return [];
  const out: Proposal[] = [];
  const all = lines.join("\n");

  // The business. Its name is usually the first short line that isn't a heading or a date.
  const email = all.match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/)?.[0];
  const phone = all.match(/(?:\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}/)?.[0];
  const website = all.match(/\b(?:https?:\/\/|www\.)[^\s,;)]+/i)?.[0];
  const labelled = all.match(/^(?:vendor|company|business|from|photographer|caterer|florist|venue)\s*[:\-]\s*(.{2,80})$/im)?.[1];
  const heading = /^(invoice|receipt|contract|agreement|quote|estimate|proposal|wedding|date|bill to|to:|dear)\b/i;
  const firstLine = lines.find((l) => l.length >= 3 && l.length <= 60 && !heading.test(l) && !findMoney(l) && !findDate(l) && !/@|\d{3}[\s.-]\d{4}/.test(l));
  const name = (labelled ?? firstLine)?.replace(/[,.;:]+$/, "").trim();
  const category = CATEGORY_WORDS.find(([k, re]) => CATEGORY_KEYS.has(k) && re.test(all))?.[0];
  if (name && (email || phone || website || category)) {
    const meta: FieldMeta = { name: { confidence: labelled ? "high" : "check", quote: name } };
    if (email) meta.email = { confidence: "high", quote: email };
    if (phone) meta.phone = { confidence: "high", quote: phone };
    if (website) meta.website = { confidence: "high", quote: website };
    meta.categoryKey = { confidence: category ? "check" : "low" };
    out.push({ target: "vendor", proposed: { name: name.slice(0, 200), categoryKey: category ?? "other", ...(email ? { email } : {}), ...(phone ? { phone } : {}), ...(website ? { website: /^https?:/i.test(website) ? website : `https://${website}` } : {}) }, meta });
  }

  // Payments: a payment word and an amount on the same line; the date may be on that line or the next.
  const seen = new Set<string>();
  lines.forEach((line, i) => {
    const word = PAY_WORDS.find(([re]) => re.test(line));
    const money = findMoney(line);
    if (!word || !money) return;
    const date = findDate(line) ?? (lines[i + 1] && !findMoney(lines[i + 1]) ? findDate(lines[i + 1]) : null);
    const paid = /\b(paid|received)\b/i.test(line) && !/\b(to be paid|unpaid|not paid)\b/i.test(line);
    const key = `${word[1]}|${money.amount}|${date?.iso ?? ""}`;
    if (seen.has(key)) return;
    seen.add(key);
    out.push({
      target: "payment",
      proposed: { label: word[1], amount: money.amount, dueOn: date?.iso ?? null, paid },
      meta: { label: { confidence: "check", quote: line.slice(0, 200) }, amount: { confidence: "check", quote: money.quote }, dueOn: { confidence: date ? "check" : "low", ...(date ? { quote: date.quote } : {}) } },
    });
  });
  return out.slice(0, 60);
}

/** Read whatever text we have for a document. */
export function readDocument(filename: string, text: string): { docType: DocType; proposals: Proposal[] } {
  const docType = guessDocType(filename, text);
  const csv = /\.(csv|tsv)$/i.test(filename) || (parseCsv(text.slice(0, 3000)).length > 2 && looksLikeGuestList(text));
  if (csv) {
    const guests = readGuestCsv(text);
    return { docType: guests.length ? "guest_list" : docType, proposals: guests };
  }
  return { docType, proposals: readText(text) };
}
