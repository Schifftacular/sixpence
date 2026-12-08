import { BookOpen, ExternalLink, X, Check } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CategoryPlanEditor } from "@/components/budget/category-editor";
import { MarkPaid } from "@/components/budget/mark-paid";
import { TaskCheck } from "@/components/plan/task-check";
import { Loading } from "@/components/shell/page-bits";
import { EmptyState, Money, PlanFit, VendorStatusChip } from "@/components/ui/status";
import { AddVendor } from "@/components/vendors/vendor-forms";
import { shortDate } from "@/lib/dates";
import { formatMoney, quoteCost } from "@/lib/money";
import { BENCHMARK_NOTE, benchmarkNote, categoryBenchmark } from "@/lib/plan/benchmarks";
import { CATEGORIES, plural } from "@/lib/plan/templates";
import { createClient } from "@/lib/supabase/server";
import { todayIso } from "@/lib/today";
import { loadWedding } from "@/lib/wedding";
import { Back, Go, CategoryIcon, When } from "@/components/ui/symbols";

// One page per category (Flowers, Food & drink, Photography...). Replaces the separate Budget and
// Vendor category pages: the plan and local prices, your vendors side by side, payments, to-dos and saved ideas.
export default function CategoryPage({ params }: PageProps<"/w/[weddingId]/c/[key]">) {
  return (
    <Suspense fallback={<Loading />}>
      <Category params={params} />
    </Suspense>
  );
}

type Q = { id: string; total: number; pricing_basis: "flat" | "per_guest"; per_guest_amount: number | null; accepted_at: string | null; expires_on: string | null; inclusions: string | null };
type V = { id: string; name: string; status: string; tags: string[]; pass_reason: string | null; quote: Q[] };
type Pay = { id: string; label: string; amount: number; due_on: string | null; paid_on: string | null; vendor: { name: string; category_key: string } };
type Idea = { id: string; kind: string; title: string; image_url: string | null; source_url: string | null; note: string | null };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function Category({ params }: { params: Promise<{ weddingId: string; key: string }> }) {
  const { weddingId, key: rawKey } = await params;
  const ctx = await loadWedding(weddingId);
  const base = `/w/${weddingId}`;
  const supabase = await createClient();
  const today = todayIso();

  // Template categories are addressed by key (/c/flowers); custom ones by their id.
  const { data: cats } = await supabase.from("budget_category").select("id,key,name,target_amount").eq("wedding_id", weddingId).order("sort");
  const cat = (cats ?? []).find((c) => (UUID.test(rawKey) ? c.id === rawKey : c.key === rawKey)) ?? null;
  const meta = CATEGORIES.find((c) => c.key === (cat?.key ?? rawKey)) ?? null;
  if (!cat && !meta) notFound();
  const key = cat?.key ?? meta?.key ?? "";
  const name = cat?.name ?? meta!.name;
  const noun = meta?.vendorNoun ?? "vendor";
  const isVendorCat = !!key && key !== "other";

  const [vendorsRes, paymentsRes, tasksRes, ideasRes] = await Promise.all([
    isVendorCat
      ? supabase.from("vendor").select("id,name,status,tags,pass_reason,quote(id,total,pricing_basis,per_guest_amount,accepted_at,expires_on,inclusions)").eq("wedding_id", weddingId).eq("category_key", key).order("created_at").returns<V[]>()
      : Promise.resolve({ data: [] as V[] }),
    ctx.money && isVendorCat
      ? supabase.from("payment").select("id,label,amount,due_on,paid_on,vendor:vendor_id!inner(name,category_key)").eq("wedding_id", weddingId).eq("vendor.category_key", key).order("due_on").returns<Pay[]>()
      : Promise.resolve({ data: [] as Pay[] }),
    key && ctx.role !== "funder"
      ? supabase.from("task").select("id,title,due_date,status").eq("wedding_id", weddingId).eq("category", key).neq("status", "skipped").order("due_date", { ascending: true, nullsFirst: false })
      : Promise.resolve({ data: [] as { id: string; title: string; due_date: string | null; status: string }[] }),
    key && ctx.role !== "funder"
      ? supabase.from("board_item").select("id,kind,title,image_url,source_url,note").eq("wedding_id", weddingId).eq("category_key", key).order("created_at", { ascending: false }).limit(8).returns<Idea[]>()
      : Promise.resolve({ data: [] as Idea[] }),
  ]);

  const guests = ctx.wedding.guest_estimate ?? 0;
  const planned = Number(cat?.target_amount ?? 0);
  const mny = ctx.byCategory[key] ?? { committed: 0, paid: 0, due: 0 };
  const b = key ? categoryBenchmark(key, guests || 117) : null;
  const note = benchmarkNote(planned, b);
  const scale = Math.max(planned, mny.committed, b?.high ?? 0) * 1.1 || 1;
  const vendors = vendorsRes.data ?? [];
  const active = vendors.filter((v) => v.status !== "passed");
  const passed = vendors.filter((v) => v.status === "passed");
  const booked = active.find((v) => v.status === "booked");
  const priced = (q: Q) => quoteCost({ total: Number(q.total), pricingBasis: q.pricing_basis, perGuestAmount: q.per_guest_amount == null ? null : Number(q.per_guest_amount) }, guests);
  const best = (v: V) => v.quote.find((q) => q.accepted_at) ?? [...v.quote].sort((a, c) => priced(a) - priced(c))[0] ?? null;
  const payments = paymentsRes.data ?? [];
  const tasks = (tasksRes.data ?? []);
  const openTasks = tasks.filter((t) => t.status === "todo");
  const ideas = ideasRes.data ?? [];
  const adviceTopic = key === "venue" ? "venue" : key === "attire" || key === "flowers" ? "style" : "vendors";
  const findHref = key === "venue" ? `${base}/explore/venues` : `${base}/explore/vendors?cat=${key}`;

  // Where to move money from, most room above the typical low end first (F3). Committed money can't move.
  const sources = (cats ?? [])
    .filter((c) => c.id !== cat?.id)
    .map((c) => {
      const p = Number(c.target_amount);
      const committed = ctx.byCategory[c.key ?? ""]?.committed ?? 0;
      const low = c.key ? categoryBenchmark(c.key, guests || 117)?.low ?? 0 : 0;
      return { id: c.id, name: c.name, planned: p, free: Math.max(0, p - committed), aboveLow: Math.max(0, p - Math.max(low, committed)) };
    })
    .filter((s) => s.free > 0)
    .sort((a, c) => c.aboveLow - a.aboveLow);

  // Wide pages: money and the shortlist on the left, payments and to-dos beside them, ideas across the bottom.
  const hasRail = payments.length > 0 || tasks.length > 0;
  return (
    <div className="page-wide">
      <Back href={`${base}/budget`} label="All categories" />
      <header className="mb-5">
        <h1 className="h-page flex items-center gap-3"><CategoryIcon k={key} size={30} className="text-primary" />{name}</h1>
        <p className="mt-2 text-text-soft">
          {booked ? <>Booked: <Link className="font-medium text-text hover:underline" href={`${base}/vendors/${booked.id}`}>{booked.name}</Link></> : active.length ? `${active.length} ${active.length === 1 ? noun : `${plural(noun)}`} on your shortlist` : isVendorCat ? `No ${noun} yet` : "Money set aside for surprises"}
        </p>
      </header>

      <div className={hasRail ? "@split:grid @split:grid-cols-[minmax(0,1fr)_22rem] @split:items-start @split:gap-x-10" : "max-w-3xl"}>
      <div className="min-w-0">
      {/* 1. Money: your plan next to what weddings your size pay */}
      {ctx.money && cat ? (
        <section className="card card-pad mb-6" aria-label="Money">
          <dl className="grid grid-cols-3 gap-2">
            <div><dt className="eyebrow">Planned</dt><dd className="money text-lg font-bold">{formatMoney(planned)}</dd></div>
            <div><dt className="eyebrow">Committed</dt><dd className={`money text-lg font-bold ${mny.committed > planned ? "text-over-plan" : ""}`}>{formatMoney(mny.committed)}</dd></div>
            <div><dt className="eyebrow">Paid</dt><dd className="money text-lg font-bold">{formatMoney(mny.paid)}</dd></div>
          </dl>
          <div className="bar-track mt-4" aria-hidden="true">
            {b ? <span className="bar-band" style={{ left: `${(b.low / scale) * 100}%`, width: `${((b.high - b.low) / scale) * 100}%` }} /> : null}
            <span className={`bar-fill ${mny.committed > planned ? "bar-fill-over" : ""}`} style={{ width: `calc(${(mny.committed / scale) * 100}% - 4px)`, opacity: mny.committed ? 1 : 0 }} />
            <span className="absolute -top-px -bottom-px w-0 border-l-2 border-dashed border-text" style={{ left: `${(planned / scale) * 100}%` }} />
          </div>
          {b ? <p className="mt-2 text-sm text-text-muted">What {plural(noun)} usually charge for {guests || 117} guests: <span className="money">{formatMoney(b.low)} to {formatMoney(b.high)}</span></p> : null}
          {note ? <p className="mt-1 text-sm text-text-muted">{note}</p> : null}
          {mny.committed > planned ? (
            <p className="mt-2 text-sm text-text">You&apos;ve committed {formatMoney(mny.committed - planned)} more than you planned here. That&apos;s fine if this matters most to you.</p>
          ) : null}
          {!ctx.readOnly ? (
            <div className="mt-3">
              <CategoryPlanEditor weddingId={weddingId} categoryId={cat.id} name={cat.name} planned={planned} committed={mny.committed} total={ctx.money.total} guests={guests || 117} sources={sources} />
            </div>
          ) : null}
          {b ? <p className="hint mt-2">{BENCHMARK_NOTE}</p> : null}
        </section>
      ) : null}

      {/* 2. Your vendors, side by side */}
      {isVendorCat && ctx.role !== "funder" ? (
        <section className="mb-6">
          <div className="mb-2 flex items-center justify-between gap-2">
            <h2 className="h-section">{booked ? "Your " + noun : "Shortlist"}</h2>
            {!ctx.readOnly && <AddVendor weddingId={weddingId} categories={[{ key, name }]} defaultKey={key} label="+ Add one you know" />}
          </div>
          {active.length === 0 ? (
            <EmptyState title={`No ${plural(noun)} yet`} action={<Link href={findHref} className="btn btn-primary btn-sm">Find {plural(noun)} near you</Link>}>
              Heart a few in Explore. They line up here, side by side, with their quotes. Saving never contacts anyone.
            </EmptyState>
          ) : (
            <div className="pb-2 sm:-mx-4 sm:overflow-x-auto sm:px-4">
              <div className="flex flex-col gap-3 sm:min-w-[var(--mw)] sm:flex-row" style={{ "--mw": active.length > 1 ? `${active.length * 15}rem` : "0px" } as React.CSSProperties}>
                {(booked ? [booked] : active).map((v) => {
                  const q = best(v);
                  const cost = q ? priced(q) : null;
                  return (
                    <article key={v.id} className="card card-pad flex flex-col gap-2 sm:flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <Link href={`${base}/vendors/${v.id}`} className="font-medium hover:underline">{v.name}</Link>
                        <VendorStatusChip status={v.status} />
                      </div>
                      {cost != null ? (
                        <>
                          <p className="money text-xl font-bold">{formatMoney(cost)}</p>
                          {q!.pricing_basis === "per_guest" && <p className="money text-xs text-text-muted">{formatMoney(Number(q!.per_guest_amount))} <X size={10} strokeWidth={2.5} aria-hidden className="inline align-[0px]" /><span className="sr-only">times</span> {guests} guests</p>}
                          {ctx.money ? <PlanFit cost={cost} planned={planned} /> : null}
                          {q!.inclusions && <p className="text-sm text-text-muted">{q!.inclusions}</p>}
                          {q!.expires_on && !q!.accepted_at && <p className={`text-xs text-text-muted ${q!.expires_on < today ? "line-through" : ""}`}>Good until {shortDate(q!.expires_on)}</p>}
                        </>
                      ) : (
                        <p className="text-sm text-text-muted">No quote yet.</p>
                      )}
                      {v.tags.length > 0 && <div className="flex flex-wrap gap-1">{v.tags.map((t) => <span key={t} className="chip chip-muted">{t}</span>)}</div>}
                      <Link href={`${base}/vendors/${v.id}`} className="btn btn-secondary btn-sm mt-auto">{v.status === "booked" ? "Open" : cost != null ? "Review and book" : "Open"}</Link>
                    </article>
                  );
                })}
              </div>
            </div>
          )}
          {booked && active.length > 1 ? <p className="mt-2 text-sm text-text-muted">{active.length - 1} others considered.</p> : null}
          {passed.length > 0 && (
            <details className="mt-2">
              <summary className="disc text-sm text-text-muted">Passed <span className="num">{passed.length}</span></summary>
              <ul className="card divide-rows mt-2">
                {passed.map((v) => (
                  <li key={v.id} className="flex items-center justify-between px-4 py-2 text-sm">
                    <Link href={`${base}/vendors/${v.id}`} className="hover:underline">{v.name}</Link>
                    <span className="text-text-muted">{v.pass_reason ?? ""}</span>
                  </li>
                ))}
              </ul>
            </details>
          )}
          {!booked && active.length > 0 ? <p className="mt-2 text-sm"><Link className="font-medium text-primary hover:underline" href={findHref}>Find more {plural(noun)} near you<Go /></Link></p> : null}
        </section>
      ) : null}

      </div>
      <aside aria-label="Payments and to-dos" className="min-w-0">
      {/* 3. Payments */}
      {payments.length ? (
        <section className="mb-6">
          <h2 className="h-section mb-2">Payments</h2>
          <ul className="card divide-rows">
            {payments.map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                <span>
                  <span className="block text-text">{p.vendor.name} · {p.label.toLowerCase()}</span>
                  <span className="text-text-muted">{p.paid_on ? <When label="Paid"><span className="num">{shortDate(p.paid_on)}</span></When> : p.due_on ? <When label="Due"><span className="num">{shortDate(p.due_on)}</span></When> : "No date yet"}</span>
                </span>
                <span className="flex items-center gap-3">
                  <Money value={Number(p.amount)} className={p.paid_on ? "text-success" : "font-bold"} />
                  {p.paid_on ? <span className="grid size-10 place-items-center text-success" title="Paid"><Check size={18} strokeWidth={2.25} aria-hidden /><span className="sr-only">Paid</span></span> : null}
                  {!p.paid_on && !ctx.readOnly ? <MarkPaid weddingId={weddingId} today={today} payment={{ id: p.id, label: p.label, vendor: p.vendor.name, amount: Number(p.amount), due_on: p.due_on }} /> : null}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {/* 4. To-dos for this category */}
      {tasks.length ? (
        <section className="mb-6">
          <h2 className="h-section mb-2 flex items-baseline gap-2">To-do <span className="text-sm font-normal text-text-muted"><span className="num">{openTasks.length}</span> left</span></h2>
          <ul className="card divide-rows">
            {tasks.slice(0, 8).map((t) => (
              <li key={t.id} className="flex items-center justify-between gap-3 px-4 py-3">
                <TaskCheck taskId={t.id} title={t.title} done={t.status === "done"} disabled={ctx.readOnly} />
                {t.due_date && t.status === "todo" ? <span className="shrink-0 text-sm text-text-muted">{t.due_date < today ? "Ready when you are" : <When label="Due"><span className="num">{shortDate(t.due_date)}</span></When>}</span> : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      </aside>
      </div>

      {/* 5. Ideas you saved, and planning advice from the blogs */}
        <section className="mb-6">
          <h2 className="h-section mb-2">Ideas</h2>
          {ideas.length ? (
            <ul className="mb-3 grid grid-cols-2 gap-2 @xl:grid-cols-4 @5xl:grid-cols-6">
              {ideas.map((i) => (
                <li key={i.id} className="card overflow-hidden">
                  {i.image_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={i.image_url} alt={i.title} className="aspect-square w-full object-cover" loading="lazy" />
                  ) : (
                    <p className="p-3 text-sm">{i.title}{i.note ? <span className="mt-1 block text-xs text-text-muted">{i.note}</span> : null}</p>
                  )}
                  {i.source_url ? <a href={i.source_url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 px-3 py-1.5 text-xs text-text-muted hover:underline"><ExternalLink size={12} aria-hidden /> Source</a> : null}
                </li>
              ))}
            </ul>
          ) : null}
          <div className="flex flex-wrap gap-2">
            <Link href={`${base}/explore/ideas?q=${encodeURIComponent(`wedding ${name.toLowerCase()}`)}&label=${encodeURIComponent(name)}`} className="btn btn-secondary btn-sm">Browse {name.toLowerCase()} ideas</Link>
            <Link href={`${base}/explore/guides?topic=${adviceTopic}`} className="btn btn-quiet inline-flex items-center gap-1.5"><BookOpen size={15} aria-hidden /> Planning advice</Link>
          </div>
        </section>
    </div>
  );
}
