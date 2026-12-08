import { Check, ChevronRight, CircleDollarSign, FileText, ListChecks, Mail, Sparkles } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { MarkPaid } from "@/components/budget/mark-paid";
import { Loading } from "@/components/shell/page-bits";
import { TaskDone } from "@/components/week/task-done";
import { describeActivity, relativeTime, type ActivityRow } from "@/lib/activity-text";
import { countdown, longDate, shortDate } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { CATEGORIES, plural } from "@/lib/plan/templates";
import { createClient } from "@/lib/supabase/server";
import { thisWeek, type WeekCard } from "@/lib/this-week";
import { todayIso } from "@/lib/today";
import { loadWedding } from "@/lib/wedding";
import { Go, HowMany, When, Where } from "@/components/ui/symbols";

// Home: "Are we okay, and what's next?" One status line, what changed, the top three things
// (pulled from Plan, never a second list), the money pulse and one idea for this stage.
export default function ThisWeekPage({ params }: PageProps<"/w/[weddingId]">) {
  return (
    <Suspense fallback={<Loading />}>
      <ThisWeek params={params} />
    </Suspense>
  );
}

type Pay = { id: string; label: string; amount: number; due_on: string | null; vendor: { name: string } | null };
type Quote = { total: number; expires_on: string | null; accepted_at: string | null; vendor: { id: string; name: string; status: string } | null };

async function ThisWeek({ params }: { params: Promise<{ weddingId: string }> }) {
  const { weddingId } = await params;
  const ctx = await loadWedding(weddingId);
  const base = `/w/${weddingId}`;
  const today = todayIso();
  const w = ctx.wedding;
  const supabase = await createClient();
  const planner = ctx.role !== "funder";
  const canMoney = !!ctx.money;

  const [{ data: tasks }, payRes, quoteRes, hhRes, actRes, { data: members }, { data: vendors }] = await Promise.all([
    supabase.from("task").select("id,title,due_date,vendor_id").eq("wedding_id", weddingId).eq("status", "todo").order("due_date", { ascending: true, nullsFirst: false }).limit(20),
    canMoney ? supabase.from("payment").select("id,label,amount,due_on,vendor:vendor_id(name)").eq("wedding_id", weddingId).is("paid_on", null).order("due_on").returns<Pay[]>() : Promise.resolve({ data: [] as Pay[] }),
    canMoney ? supabase.from("quote").select("total,expires_on,accepted_at,vendor:vendor_id(id,name,status)").eq("wedding_id", weddingId).is("accepted_at", null).returns<Quote[]>() : Promise.resolve({ data: [] as Quote[] }),
    planner ? supabase.from("household").select("id,responded_at") .eq("wedding_id", weddingId) : Promise.resolve({ data: [] as { id: string; responded_at: string | null }[] }),
    ctx.userId && ctx.lastSeen
      ? supabase.from("activity").select("id,actor_type,actor_id,action,entity_type,entity_id,diff,created_at").eq("wedding_id", weddingId)
          .in("actor_type", ["user", "guest"]).or(`actor_id.neq.${ctx.userId},actor_id.is.null`).gt("created_at", ctx.lastSeen)
          .order("created_at", { ascending: false }).limit(6).returns<ActivityRow[]>()
      : Promise.resolve({ data: [] as ActivityRow[] }),
    supabase.from("wedding_member").select("user_id,display_name,role").eq("wedding_id", weddingId).eq("status", "active"),
    supabase.from("vendor").select("category_key,status").eq("wedding_id", weddingId),
  ]);
  if (ctx.userId && ctx.role) await supabase.rpc("mark_activity_seen", { w: weddingId });

  const payments = payRes.data ?? [];
  const households = hhRes.data ?? [];
  const waiting = households.filter((h) => !h.responded_at).length;
  const week = thisWeek({
    today,
    tasks: planner ? tasks ?? [] : [],
    payments: payments.map((p) => ({ id: p.id, label: p.label, vendor_name: p.vendor?.name ?? null, amount: Number(p.amount), due_on: p.due_on })),
    quotes: (quoteRes.data ?? []).filter((q) => q.vendor && q.vendor.status !== "booked" && q.vendor.status !== "passed")
      .map((q) => ({ vendor_id: q.vendor!.id, vendor_name: q.vendor!.name, total: Number(q.total), expires_on: q.expires_on })),
    rsvp: { waiting: planner ? waiting : 0, deadline: w.rsvp_deadline },
  });
  const payById = new Map(payments.map((p) => [p.id, p]));
  const names = new Map((members ?? []).map((m) => [m.user_id as string, (m.display_name as string | null) ?? "Your partner"]));
  const news = actRes.data ?? [];
  const bookedKeys = new Set((vendors ?? []).filter((v) => v.status === "booked").map((v) => v.category_key as string));
  const openCats = CATEGORIES.filter((c) => !["other", "favors"].includes(c.key) && !bookedKeys.has(c.key));
  const nextPay = payments.find((p) => p.due_on && p.due_on >= today);

  // Setup checklist (F1): shown until everything is in.
  const setup = [
    { done: !!w.date && !w.date_is_estimate, label: "Pick your date", href: `${base}/settings` },
    { done: w.lat != null, label: "Add where it is", href: `${base}/settings` },
    { done: !!w.guest_estimate && !w.guest_estimate_is_estimate, label: "Settle a guest count", href: `${base}/guests` },
    { done: (members ?? []).length > 1, label: "Invite your partner", href: `${base}/people` },
    { done: bookedKeys.has("venue"), label: "Book a venue", href: `${base}/explore/venues` },
  ];
  const setupLeft = setup.filter((s) => !s.done);

  // One status line. Calm on purpose: never "overdue", never red.
  const dueSoon = week.cards.filter((c) => c.sub.startsWith("This week") || c.kind === "payment" || c.title.startsWith("Ready when")).length;
  const overPlan = !!ctx.money && ctx.money.stillFlexible < 0;
  const status = `${overPlan ? "Your budget needs a small rethink." : "You're on track."} ${dueSoon === 0 ? "Nothing needs you this week." : `${dueSoon} ${dueSoon === 1 ? "thing" : "things"} this week.`}`;

  // One idea for this stage: the next category you haven't booked, in the usual booking order.
  const next = openCats[0];
  const adviceTopic = next?.key === "venue" ? "venue" : "vendors";

  // Phones read top to bottom. From a wide page up, what's next keeps the left and the money and setup sit in a rail beside it.
  return (
    <div className="page-wide @split:grid @split:grid-cols-[minmax(0,1fr)_21rem] @split:items-start @split:gap-x-12">
      <header className="mb-8 @split:col-span-full">
        <h1 className="h-page text-[2.75rem] sm:text-6xl">{countdown(w.date, today, w.date_is_estimate)}</h1>
        {planner ? <p className="mt-3 text-lg text-text-soft">{status}</p> : null}
        <p className="meta-row mt-3 text-sm text-text-soft">
          <span className="font-semibold text-text">{w.name}</span>
          {w.date ? <When label="Wedding date">{longDate(w.date)}{w.date_is_estimate ? " (estimate)" : ""}</When> : null}
          {w.location_text ? <Where>{w.location_text}</Where> : null}
          {w.guest_estimate ? <HowMany><span className="num">{w.guest_estimate}</span></HowMany> : null}
        </p>
      </header>

      <div className="min-w-0">
      {news.length > 0 && (
        <section className="stitched mb-8 px-4 py-3">
          <h2 className="h-section">Since you last looked</h2>
          <ul className="mt-2 space-y-1 text-sm">
            {news.map((n) => (
              <li key={n.id}>
                <span className="font-medium">{n.actor_type === "guest" ? "A guest" : names.get(n.actor_id ?? "") ?? "Your partner"}</span> {describeActivity(n)}{" "}
                <span className="text-text-muted">· {relativeTime(n.created_at)}</span>
              </li>
            ))}
          </ul>
          <Link href={`${base}/people`} className="mt-2 inline-block text-sm text-primary hover:underline">See everything</Link>
        </section>
      )}

      <section className="mb-8">
        <h2 className="h-section">Next up</h2>
        {week.cards.length === 0 ? (
          <p className="card card-pad mt-3 text-text-muted">Nothing needs you this week. Enjoy it.</p>
        ) : (
          <ul className="mt-4 flex flex-col gap-4">
            {week.cards.map((c, i) => <WeekCardView key={c.key} c={c} first={i === 0} base={base} weddingId={weddingId} today={today} readOnly={ctx.readOnly} pay={payById.get(c.refId)} />)}
          </ul>
        )}
        {week.more > 0 && planner && <Link href={`${base}/plan`} className="mt-3 inline-block text-sm text-primary hover:underline">{week.more} more in your to-do list<Go /></Link>}
      </section>
      </div>

      <aside aria-label="Money and setup" className="min-w-0 @split:pt-[2.125rem]">

      {ctx.money && (
        <Link href={`${base}/budget`} className="card card-pad card-link mb-8 block" aria-label="Open your budget">
          <div className="flex items-start justify-between gap-3">
            <p className={`tag-lg ${ctx.money.stillFlexible < 0 ? "" : "tag-flexible"} -ml-1 -rotate-1`}>
              <span className="block text-xs uppercase tracking-[0.08em]">{ctx.money.stillFlexible >= 0 ? "Still flexible" : "Over plan"}</span>
              <span className="block text-2xl font-bold">{formatMoney(Math.abs(ctx.money.stillFlexible))}</span>
            </p>
            <ChevronRight size={18} className="mt-1 text-text-muted" aria-hidden />
          </div>
          <div className="bar-track mt-4" aria-hidden>
            <div className="bar-fill" style={{ width: `${Math.min(100, (ctx.money.committed / Math.max(1, ctx.money.total)) * 100)}%` }} />
            <div className="bar-fill bar-fill-paid" style={{ width: `${Math.min(100, (ctx.money.paid / Math.max(1, ctx.money.total)) * 100)}%` }} />
          </div>
          <p className="mt-2.5 text-sm text-text-muted">
            <span className="money text-text">{formatMoney(ctx.money.committed)}</span> committed · <span className="money text-text">{formatMoney(ctx.money.paid)}</span> paid of <span className="money text-text">{formatMoney(ctx.money.total)}</span>
          </p>
          {nextPay ? <p className="mt-1 text-sm text-text-muted">Next payment <span className="money text-text">{formatMoney(Number(nextPay.amount))}</span> <When label="Due" className="ml-1">{shortDate(nextPay.due_on)}</When></p> : null}
        </Link>
      )}

      {planner && setupLeft.length > 0 && (
        <section className="mb-6">
          <h2 className="h-section mb-2">Getting set up</h2>
          <ul className="card divide-rows">
            {setup.map((s) => (
              <li key={s.label}>
                <Link href={s.href} className="flex items-center gap-3 px-4 py-3 text-sm hover:bg-primary-soft/50">
                  <span className={`flex size-5 items-center justify-center rounded-full border ${s.done ? "border-success bg-success text-surface" : "border-border"}`} aria-hidden>{s.done && <Check size={12} />}</span>
                  <span className={s.done ? "text-text-muted line-through" : ""}>{s.label}</span>
                  <span className="sr-only">{s.done ? "(done)" : ""}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {planner && next && (
        <section className="card card-pad mb-6">
          <h2 className="h-section flex items-center gap-2"><Sparkles size={18} strokeWidth={1.75} className="text-primary" aria-hidden /> Next to find: {next.name.toLowerCase()}</h2>
          <p className="mt-1 text-sm text-text-muted">Look at ideas first, then see who&apos;s near you. Saving never contacts anyone.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Link href={`${base}/explore/ideas?q=${encodeURIComponent(`wedding ${next.name.toLowerCase()}`)}&label=${encodeURIComponent(next.name)}`} className="btn btn-secondary btn-sm">See {next.name.toLowerCase()} ideas</Link>
            <Link href={next.key === "venue" ? `${base}/explore/venues` : `${base}/explore/vendors?cat=${next.key}`} className="btn btn-quiet">Find {plural(next.vendorNoun)} near you</Link>
          </div>
          <Link href={`${base}/explore/guides?topic=${adviceTopic}`} className="mt-3 block text-sm text-primary hover:underline">Advice from wedding blogs<Go /></Link>
        </section>
      )}
      </aside>
    </div>
  );
}

function WeekCardView({ c, first, base, weddingId, today, readOnly, pay }: { c: WeekCard; first: boolean; base: string; weddingId: string; today: string; readOnly: boolean; pay?: Pay }) {
  let action: React.ReactNode = null;
  if (c.kind === "payment" && pay && !readOnly) action = <MarkPaid primary={first} weddingId={weddingId} today={today} payment={{ id: pay.id, label: pay.label, vendor: pay.vendor?.name ?? null, amount: Number(pay.amount), due_on: pay.due_on }} />;
  else if (c.kind === "task" && !readOnly) action = <TaskDone taskId={c.refId} />;
  else if (c.kind === "rsvp") action = <Link className="btn btn-secondary btn-sm" href={`${base}/guests?show=waiting`}>{c.action}</Link>;
  else if (c.kind === "quote") action = <Link className="btn btn-secondary btn-sm" href={`${base}/vendors/${c.refId}`}>Decide</Link>;
  const Icon = c.kind === "payment" ? CircleDollarSign : c.kind === "quote" ? FileText : c.kind === "rsvp" ? Mail : ListChecks;
  // A payment slip is drawn from the payment itself: name, a dated symbol, and the amount as a typed figure by the check.
  const payment = c.kind === "payment" && pay ? pay : null;
  return (
    <li className="card pinned card-pad flex items-center gap-3">
      <Icon size={20} strokeWidth={1.75} aria-hidden className="shrink-0 text-text-muted" />
      <div className="min-w-0 flex-1">
        <p className="font-semibold leading-snug">{payment ? `${payment.vendor?.name ? `${payment.vendor.name} ` : ""}${payment.label.toLowerCase()}` : c.title}</p>
        {payment
          ? <p className="mt-0.5 text-sm text-text-muted">{payment.due_on && payment.due_on > today ? <When label="Due"><span className="num">{shortDate(payment.due_on)}</span></When> : "Due now"}</p>
          : <p className="mt-0.5 text-sm text-text-muted">{c.sub}</p>}
      </div>
      {payment ? <span className="money shrink-0 text-base font-bold">{formatMoney(Number(payment.amount))}</span> : null}
      {action}
    </li>
  );
}
