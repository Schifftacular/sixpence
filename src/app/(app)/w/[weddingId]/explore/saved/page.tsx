import Link from "next/link";
import { Suspense } from "react";
import { AddLink, AddNote } from "@/components/boards/board-forms";
import { TwoHearts } from "@/components/hearts/hearts";
import { BothShelf, SavedCard, type SavedItem, type SavedRow } from "@/components/hearts/saved-bits";
import { Loading, PageTitle } from "@/components/shell/page-bits";
import { EmptyState } from "@/components/ui/status";
import { heartState } from "@/lib/hearts";
import { loadHearts } from "@/lib/hearts-server";
import { categoryName } from "@/lib/plan/templates";
import { createClient } from "@/lib/supabase/server";
import { loadWedding } from "@/lib/wedding";

export default function SavedPage({ params, searchParams }: PageProps<"/w/[weddingId]/explore/saved">) {
  return (
    <Suspense fallback={<Loading />}>
      <Boards params={params} searchParams={searchParams} />
    </Suspense>
  );
}

type Row = SavedRow;
type Item = SavedItem;
type Who = "" | "me" | "partner" | "both";

async function Boards({ params, searchParams }: { params: Promise<{ weddingId: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { weddingId } = await params;
  const sp = await searchParams;
  const cat = String(sp.cat ?? "");
  const whoRaw = String(sp.who ?? "");
  const who: Who = whoRaw === "me" || whoRaw === "partner" || whoRaw === "both" ? whoRaw : "";
  const ctx = await loadWedding(weddingId);
  const base = `/w/${weddingId}`;
  const supabase = await createClient();
  const [{ data }, hearts] = await Promise.all([
    supabase.from("board_item").select("id,kind,title,image_url,credit,source_url,place_id,category_key,note,match_key,payload").eq("wedding_id", weddingId).order("created_at", { ascending: false }).returns<Row[]>(),
    loadHearts(weddingId, ctx.userId),
  ]);
  const byId = new Map(hearts.items.map((h) => [h.id, h.hearts]));
  const partner = hearts.partners.find((p) => !p.me) ?? null;
  const partnerName = partner?.name ?? "Your partner";
  const me = ctx.readOnly ? null : ctx.userId;

  const all: Item[] = (data ?? []).map((r) => {
    const hs = byId.get(r.id) ?? [];
    const sorted = [...hs].sort((a, b) => a.at.localeCompare(b.at));
    const people = new Set(hs.map((h) => h.userId));
    return { ...r, state: me ? heartState(hs, me) : people.size >= 2 ? "both" : "none", matchedAt: people.size >= 2 ? sorted[1].at : null };
  });
  const loved = (i: Item, w: Who) => w === "" || (w === "both" ? i.state === "both" : w === "me" ? i.state === "me" || i.state === "both" : i.state === "partner" || i.state === "both");
  const count = { me: all.filter((i) => loved(i, "me")).length, partner: all.filter((i) => loved(i, "partner")).length, both: all.filter((i) => i.state === "both").length };
  const matches = all.filter((i) => i.state === "both").sort((a, b) => (b.matchedAt ?? "").localeCompare(a.matchedAt ?? ""));

  const cats = [...new Set(all.map((i) => i.category_key).filter((k): k is string => !!k))];
  const showShelf = who === "" && !cat && matches.length > 0;
  const items = all.filter((i) => loved(i, who) && (!cat || i.category_key === cat) && !(showShelf && i.state === "both"));
  const href = (q: { who?: Who; cat?: string }) => {
    const u = new URLSearchParams();
    const w = q.who ?? who, c = q.cat ?? cat;
    if (w) u.set("who", w);
    if (c) u.set("cat", c);
    const s = u.toString();
    return `${base}/explore/saved${s ? `?${s}` : ""}`;
  };

  return (
    <>
      <div className="flex items-start justify-between gap-3">
        <PageTitle sub={partner ? `Everything either of you loved. You see ${partnerName}'s hearts and ${partnerName} sees yours.` : "Everything you've loved: photos, palettes, places, designs and notes."}>Saved</PageTitle>
        {!ctx.readOnly && <div className="flex flex-wrap justify-end gap-2"><AddLink weddingId={weddingId} label="+ Add a link" /><AddNote weddingId={weddingId} /></div>}
      </div>

      {showShelf && <BothShelf items={matches} base={base} partnerName={partnerName} />}
      {who === "" && !cat && matches.length === 0 && all.length > 0 && me && (
        <p className="mb-5 flex items-center gap-2.5 rounded-[var(--radius-md)] border border-dashed border-[color-mix(in_srgb,var(--accent)_45%,var(--border))] px-4 py-3 text-sm text-text-muted">
          <TwoHearts size={20} filled={false} className="shrink-0 text-[var(--accent)]" />
          {partner ? <span>When you and {partnerName} heart the same thing, it gets its own shelf right here.</span>
            : <span>Invite your partner and you&apos;ll see what they love, plus a shelf for what you both love. <Link href={`${base}/people`} className="font-medium text-primary underline-offset-4 hover:underline">Invite them</Link></span>}
        </p>
      )}

      {(partner || cats.length > 1) && all.length > 0 && (
        <nav aria-label="Filter" className="-mx-4 mb-4 flex gap-2 overflow-x-auto px-4 pb-1">
          {partner && me && (
            <>
              <Chip href={href({ who: "" })} on={who === ""}>Everything</Chip>
              <Chip href={href({ who: "me" })} on={who === "me"}>You loved <Count n={count.me} /></Chip>
              <Chip href={href({ who: "partner" })} on={who === "partner"}>{partnerName} loved <Count n={count.partner} /></Chip>
              <Chip href={href({ who: "both" })} on={who === "both"} brass><TwoHearts size={15} className="text-[var(--accent)]" /> Both <Count n={count.both} /></Chip>
              {cats.length > 1 && <span aria-hidden className="mx-1 w-px shrink-0 self-stretch bg-border" />}
            </>
          )}
          {cats.length > 1 && (
            <>
              {!(partner && me) && <Chip href={href({ cat: "" })} on={!cat}>Everything</Chip>}
              {cats.map((k) => <Chip key={k} href={href({ cat: cat === k ? "" : k })} on={cat === k}>{categoryName(k)}</Chip>)}
            </>
          )}
        </nav>
      )}

      {all.length === 0 ? (
        <EmptyState title="Nothing saved yet" action={<Link href={`${base}/explore/ideas`} className="btn btn-primary btn-sm">Browse ideas</Link>}>
          Tap the heart on an idea, a place, a palette or a studio design and it lands here{partner ? `, where ${partnerName} sees it too` : ""}. You can also paste a Pinterest, Instagram, TikTok or YouTube link.
        </EmptyState>
      ) : items.length === 0 ? (
        <p className="card card-pad text-sm text-text-muted">
          {who === "both" ? `Nothing you've both loved yet. Have a look at what ${partnerName} loved and see if anything speaks to you.` : who === "partner" ? `${partnerName} hasn't loved anything here yet.` : who === "me" ? "You haven't loved anything here yet." : "Nothing here yet."}
          {who === "both" && <> <Link href={href({ who: "partner" })} className="font-medium text-primary underline-offset-4 hover:underline">See what {partnerName} loved</Link></>}
        </p>
      ) : (
        <>
          {showShelf && <h2 className="h-section mb-3">Everything else</h2>}
          <ul className="columns-2 gap-3 sm:columns-3">
            {items.map((i) => <SavedCard key={i.id} i={i} base={base} canHeart={!!me} />)}
          </ul>
        </>
      )}
    </>
  );
}

function Chip({ href, on, brass, children }: { href: string; on: boolean; brass?: boolean; children: React.ReactNode }) {
  return (
    <Link href={href} aria-current={on ? "true" : undefined}
      className={`chip chip-toggle inline-flex shrink-0 items-center gap-1.5 ${on ? (brass ? "border-[var(--accent)] bg-[color-mix(in_srgb,var(--accent)_16%,var(--surface))] text-[var(--accent-text)]" : "chip-success") : ""}`}>
      {children}
    </Link>
  );
}

function Count({ n }: { n: number }) {
  return <span className="tabular-nums opacity-70">{n}</span>;
}

