// Every to-do carries what helps you do it: a guide, a tool, or the place it changes.
// Pure, so it is easy to test. Links are relative to the wedding's base path.
import { CATEGORIES, plural } from "@/lib/plan/templates";

export type TaskLink = { label: string; href: string; kind: "guide" | "tool" | "find" | "place" };

const GUIDE_BY_KEY: Record<string, string> = {
  set_budget: "payment-schedules",
  draft_guest_list: "guest-list",
  chase_rsvps: "guest-list",
  book_venue: "venue-questions",
  venue_walkthrough: "venue-questions",
  book_catering: "compare-caterer-quotes",
  cater_tasting: "compare-caterer-quotes",
  final_payments: "payment-schedules",
  final_headcount: "final-month",
  day_of_timeline: "final-month",
  tip_envelopes: "final-month",
};

const TOOL_BY_KEY: Record<string, { label: string; path: string }> = {
  pick_style: { label: "Make your palette", path: "/explore/tools/palette" },
  book_rentals: { label: "Design a table", path: "/studio" },
  flowers_design: { label: "Design a table", path: "/studio" },
  attire: { label: "Try looks in 3D", path: "/attire" },
  set_budget: { label: "Open Budget", path: "/budget" },
  draft_guest_list: { label: "Open Guests", path: "/guests" },
  seating: { label: "Open Guests", path: "/guests" },
  chase_rsvps: { label: "See who hasn't replied", path: "/guests?show=waiting" },
  final_payments: { label: "See what's coming up", path: "/budget#coming-up" },
  day_of_timeline: { label: "Open The Day", path: "/plan/day" },
  confirm_arrival: { label: "Open The Day", path: "/plan/day" },
};

const CATEGORY_KEYS = new Set<string>(CATEGORIES.map((c) => c.key).filter((k) => k !== "other"));

const GUIDE_BY_CATEGORY: Record<string, string> = { venue: "venue-questions", catering: "compare-caterer-quotes" };
const SHOPPING = /^(book|find|choose|decide|sort out|arrange|buy)\b/i;

// To-dos added from the Attire Studio carry their fitting room, so the look is one tap away.
const ATTIRE_ROOM: Record<string, string> = { gown: "gown", suit: "suit", bm: "bridesmaids", gm: "groomsmen" };
function attireTool(key: string) {
  const m = /^attire:([a-z]+)-/.exec(key);
  const room = m ? ATTIRE_ROOM[m[1]] : undefined;
  return room ? { label: "Open your design", path: `/attire/${room}` } : undefined;
}

export function taskHelp(t: { template_key: string | null; category: string | null; status: string; title?: string }): TaskLink[] {
  const out: TaskLink[] = [];
  const key = t.template_key ?? "";
  const open = t.status === "todo";
  // Tasks without a template key (added by hand, or imported) still get help from their category and wording.
  const shopping = key ? key.startsWith("book_") : SHOPPING.test(t.title ?? "");
  if (open && shopping && t.category && CATEGORY_KEYS.has(t.category)) {
    const noun = CATEGORIES.find((c) => c.key === t.category)!.vendorNoun;
    out.push({ kind: "find", label: `Find ${plural(noun)} near you`, href: t.category === "venue" ? "/explore/venues" : `/explore/vendors?cat=${t.category}` });
  }
  const tool = TOOL_BY_KEY[key] ?? attireTool(key);
  if (open && tool) out.push({ kind: "tool", label: tool.label, href: tool.path });
  const guide = GUIDE_BY_KEY[key] ?? (!key && t.category ? GUIDE_BY_CATEGORY[t.category] : undefined);
  if (guide) out.push({ kind: "guide", label: "Read the guide", href: `/explore/guides/${guide}` });
  if (t.category && CATEGORY_KEYS.has(t.category)) {
    const name = CATEGORIES.find((c) => c.key === t.category)!.name;
    out.push({ kind: "place", label: name, href: `/c/${t.category}` });
  }
  return out;
}
