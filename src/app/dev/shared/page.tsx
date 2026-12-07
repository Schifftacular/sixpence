import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { ReplyCard } from "@/components/addresses/review";
import { CollectForm } from "@/components/addresses/collect-form";
import { SeatingBoard, type SeatGuest } from "@/components/seating/seating-board";
import { SiteView } from "@/components/website/site-view";
import { WebsiteEditor } from "@/components/website/website-editor";
import { addDays } from "@/lib/dates";
import { todayIso } from "@/lib/today";
import { draftContent } from "@/lib/website/types";

// Development-only preview of the website, seating chart and address collector, without a wedding or sign-in.
// Fictional data only. Buttons that save will fail here; that's expected without a database.
export default function Page({ searchParams }: PageProps<"/dev/shared">) {
  if (process.env.NODE_ENV === "production") notFound();
  return <Suspense><Preview searchParams={searchParams} /></Suspense>;
}

async function Preview({ searchParams }: { searchParams: PageProps<"/dev/shared">["searchParams"] }) {
  await connection();
  const view = (await searchParams).view ?? "site";
  const today = todayIso();
  const wedding = { name: "Jordan & Sam", date: addDays(today, 210), dateFlex: null, location: "Asheville, NC", ceremonyTime: "16:30", palette: { name: "Garden", colors: ["#5B7A63", "#D9A6A0", "#F2E6D0", "#B98A4B", "#2F3B4A"] }, rsvpDeadline: addDays(today, 160) };
  const content = {
    ...draftContent({ date: wedding.date, location_text: wedding.location, ceremony_time: "16:30" }),
    story: "We met on a rainy trail run and have been arguing about the best biscuit in town ever since.",
    schedule: [
      { title: "Welcome drinks", when: "Friday evening", place: "The hotel patio", note: "Come as you are." },
      { title: "Ceremony", when: "Saturday, 4:30 PM", place: "The garden", note: "Outdoors on grass; flat shoes are your friend." },
      { title: "Reception", when: "Saturday, 6:00 PM", place: "The barn", note: "Dinner, toasts, dancing." },
    ],
    hotels: [{ name: "Sample Inn downtown", url: "https://example.com", code: "JORDANSAM", bookBy: "August 1", note: "Shuttle to the venue at 3:45." }],
    registries: [{ store: "Our home registry", url: "https://example.com" }, { store: "Bookshop list", url: "https://example.com" }],
    funds: [{ title: "Honeymoon fund", note: "A week by the sea.", goal: 2000, venmo: "sample-couple", paypal: "samplecouple", zelle: "" }, { title: "First garden", note: "Seeds, a shovel, a lemon tree.", goal: null, venmo: "", paypal: "", zelle: "sam@example.com" }],
    faq: [{ q: "Can I bring a guest?", a: "Your invitation says who it's for. If it says \"and guest\", yes!" }, { q: "Are kids welcome?", a: "Yes, there's a kids' table with crayons." }],
  };
  const fam = (h: string, id: string, names: string[], attending: boolean | null, table: string | null = null): SeatGuest[] => names.map((n, i) => ({ id: `${id}-${i}`, name: n, household: h, householdId: id, attending, isChild: n.includes("Leo"), tableId: table }));
  const guests = [
    ...fam("Ana & Luis Pérez", "h1", ["Ana Pérez", "Luis Pérez"], true, "t1"),
    ...fam("Maya Chen", "h2", ["Maya Chen", "Maya's guest"], true),
    ...fam("Tom & Priya Shah", "h3", ["Tom Shah", "Priya Shah", "Leo Shah"], null),
    ...fam("Grandma Rose", "h4", ["Rose Miller"], true, "t0"),
    ...fam("Dev Patel", "h5", ["Dev Patel"], false),
  ];
  const tables = [{ id: "t0", name: "Head table", seats: 10, shape: "long" as const }, { id: "t1", name: "Table 1", seats: 8, shape: "round" as const }, { id: "t2", name: "Table 2", seats: 2, shape: "round" as const }];
  return (
    <main className="min-h-dvh bg-bg px-4 py-6 text-text">
      <nav className="mb-6 flex gap-2 text-sm">{["site", "editor", "seating", "collect", "replies"].map((v) => <a key={v} className={`chip chip-toggle ${v === view ? "chip-success" : ""}`} href={`?view=${v}`}>{v}</a>)}</nav>
      {view === "site" && <SiteView wedding={wedding} content={content} slug="jordan-and-sam" today={today} preview rsvpOpen={false} />}
      {view === "editor" && <div className="mx-auto max-w-2xl"><WebsiteEditor weddingId="00000000-0000-4000-8000-000000000001" initial={content} readOnly={false} /></div>}
      {view === "seating" && <div className="mx-auto max-w-6xl"><SeatingBoard weddingId="00000000-0000-4000-8000-000000000001" guests={guests} tables={tables} readOnly={false} /></div>}
      {view === "collect" && <div className="mx-auto max-w-md"><CollectForm slug="jordan-and-sam" /></div>}
      {view === "replies" && <ul className="mx-auto flex max-w-md flex-col gap-3"><ReplyCard reply={{ id: "r1", names: "Luis Pérez", email: "luis@example.com", address: "12 Elm St\nSpringfield", note: "New address from June", household_id: "h1", created_at: today }} households={[{ id: "h1", name: "Ana & Luis Pérez", address: "4 Old Rd, Springfield" }, { id: "h2", name: "Maya Chen", address: null }]} readOnly={false} /></ul>}
    </main>
  );
}
