import { z } from "zod";

// The guest website (replica/recon.md S10-S12). Shapes are shared by the editor, the server action and the public page.
const text = (max: number) => z.string().trim().max(max).default("");
const url = z.union([z.url({ protocol: /^https?$/ }).max(500), z.literal("")]).default("");
// Payment handles are just text the couple types; Sixpence never touches the money.
const handle = z.string().trim().max(60).regex(/^[A-Za-z0-9@._+\- ()]*$/, "Use only letters, numbers and @ . _ - +").default("");

export const ScheduleItem = z.object({ title: z.string().trim().min(1).max(80), when: text(80), place: text(120), note: text(300) });
export const Hotel = z.object({ name: z.string().trim().min(1).max(120), url, code: text(60), bookBy: text(40), note: text(300) });
export const Registry = z.object({ store: z.string().trim().min(1).max(80), url: z.url({ protocol: /^https?$/ }).max(500) });
export const Fund = z.object({ title: z.string().trim().min(1).max(80), note: text(300), goal: z.number().int().min(0).max(1_000_000).nullable().default(null), venmo: handle, paypal: handle, zelle: handle });
export const Faq = z.object({ q: z.string().trim().min(1).max(200), a: z.string().trim().min(1).max(1000) });

export const SiteContent = z.object({
  headline: text(120),
  story: text(4000),
  travelNote: text(2000),
  schedule: z.array(ScheduleItem).max(20),
  hotels: z.array(Hotel).max(10),
  registries: z.array(Registry).max(10),
  funds: z.array(Fund).max(10),
  faq: z.array(Faq).max(30),
});
export type SiteContent = z.infer<typeof SiteContent>;
export type ScheduleItem = z.infer<typeof ScheduleItem>;
export type Hotel = z.infer<typeof Hotel>;
export type Registry = z.infer<typeof Registry>;
export type Fund = z.infer<typeof Fund>;
export type Faq = z.infer<typeof Faq>;

export type SiteWedding = { name: string; date: string | null; dateFlex: string | null; location: string | null; ceremonyTime: string | null; palette: { name: string; colors: string[] } | null; rsvpDeadline: string | null };

/** "Jordan & Sam" → "jordan-and-sam". Always 3 to 40 characters of a-z, 0-9 and dashes. */
export function slugFor(name: string): string {
  const s = name.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/&|\+/g, " and ").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 34).replace(/-+$/, "");
  return s.length >= 3 ? s : `our-wedding${s ? `-${s}` : ""}`;
}

/** A first draft of the site from what the plan already knows, so the couple edits instead of starting blank. */
export function draftContent(w: { date: string | null; location_text: string | null; ceremony_time: string | null }): SiteContent {
  const time = w.ceremony_time ? clock(w.ceremony_time) : "";
  const day = w.date ? new Date(`${w.date}T12:00:00Z`).toLocaleDateString("en-US", { weekday: "long", timeZone: "UTC" }) : "";
  return {
    headline: "We're getting married!",
    story: "",
    travelNote: w.location_text ? `The wedding is in ${w.location_text}.` : "",
    schedule: [
      { title: "Ceremony", when: [day, time].filter(Boolean).join(", "), place: "", note: "" },
      { title: "Reception", when: day, place: "", note: "" },
    ],
    hotels: [],
    registries: [],
    funds: [],
    faq: [
      { q: "Can I bring a guest?", a: "Your invitation says who it's for. If it says \"and guest\", yes!" },
      { q: "What should I wear?", a: "" },
    ].filter((f) => f.a) as Faq[],
  };
}

/** "16:30" or "16:30:00" → "4:30 PM". */
export function clock(t: string): string {
  const [h, m] = t.split(":").map(Number);
  if (Number.isNaN(h)) return t;
  return `${((h + 11) % 12) + 1}:${String(m || 0).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
}

/** Venmo / PayPal / Zelle links built from a handle. Zelle has no web link, so it shows as text. */
export function fundLinks(f: Fund): { label: string; href: string | null; text: string }[] {
  const out: { label: string; href: string | null; text: string }[] = [];
  if (f.venmo) { const h = f.venmo.replace(/^@/, ""); out.push({ label: "Venmo", href: `https://venmo.com/u/${encodeURIComponent(h)}`, text: `@${h}` }); }
  if (f.paypal) { const h = f.paypal.replace(/^@/, ""); out.push({ label: "PayPal", href: /^[A-Za-z0-9]+$/.test(h) ? `https://paypal.me/${encodeURIComponent(h)}` : null, text: h }); }
  if (f.zelle) out.push({ label: "Zelle", href: null, text: f.zelle });
  return out;
}

/** Public pages are off unless production and the couple turned sending on (CLAUDE.md rule). */
export function publicPagesOn(outboundEnabled: boolean): boolean {
  return process.env.APP_ENV === "production" && outboundEnabled;
}
