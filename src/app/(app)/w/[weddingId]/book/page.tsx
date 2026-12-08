import { Suspense } from "react";
import { AddToBook, DocRow, ReviewGroup, type BookDoc, type BookItem } from "@/components/book/wedding-book";
import { Loading, PageTitle } from "@/components/shell/page-bits";
import { EmptyState } from "@/components/ui/status";
import type { FieldMeta } from "@/lib/book/read";
import { CATEGORIES } from "@/lib/plan/templates";
import { createClient } from "@/lib/supabase/server";
import { loadWedding } from "@/lib/wedding";

export default function Page({ params }: PageProps<"/w/[weddingId]/book">) {
  return (
    <Suspense fallback={<Loading />}>
      <Book params={params} />
    </Suspense>
  );
}

type DocDb = Omit<BookDoc, "has_file" | "read" | "saved"> & { storage_path: string | null; extraction_job: { status: string }[] };
type ItemDb = { id: string; document_id: string; target_entity: string; proposed: Record<string, unknown>; field_meta: FieldMeta; status: string };

async function Book({ params }: { params: Promise<{ weddingId: string }> }) {
  const { weddingId } = await params;
  const ctx = await loadWedding(weddingId);
  const supabase = await createClient();
  const [docsRes, itemsRes, vendorsRes] = await Promise.all([
    supabase.from("document").select("id,filename,mime,size_bytes,source,doc_type,vendor_id,storage_path,created_at,extraction_job(status)").eq("wedding_id", weddingId).order("created_at", { ascending: false }).limit(300).returns<DocDb[]>(),
    supabase.from("extracted_item").select("id,document_id,target_entity,proposed,field_meta,status").eq("wedding_id", weddingId).in("status", ["pending", "saved", "edited"]).order("sort").limit(2000).returns<ItemDb[]>(),
    supabase.from("vendor").select("id,name").eq("wedding_id", weddingId).order("name").returns<{ id: string; name: string }[]>(),
  ]);
  const sub = "Every contract, quote and receipt in one place. Nothing is added to your plan until you say so.";

  // The book's tables arrive with a database update. Until then, say so plainly instead of failing.
  if (docsRes.error || itemsRes.error) {
    return (
      <>
        <PageTitle sub={sub}>Wedding book</PageTitle>
        <EmptyState title="Almost ready">The wedding book is being switched on. Check back shortly.</EmptyState>
      </>
    );
  }

  const items = itemsRes.data ?? [];
  const pending = items.filter((i) => i.status === "pending");
  const savedBy = new Map<string, number>();
  for (const i of items) if (i.status !== "pending") savedBy.set(i.document_id, (savedBy.get(i.document_id) ?? 0) + 1);
  const docs: BookDoc[] = (docsRes.data ?? []).map(({ storage_path, extraction_job, ...d }) => ({
    ...d, has_file: !!storage_path, read: extraction_job.some((j) => j.status === "ready"), saved: savedBy.get(d.id) ?? 0,
  }));
  const vendors = vendorsRes.data ?? [];
  const cats = CATEGORIES.map((c) => ({ key: c.key, name: c.name }));
  const toReview = docs.map((d) => ({ doc: d, items: pending.filter((i) => i.document_id === d.id) })).filter((g) => g.items.length > 0);
  const unread = docs.filter((d) => !d.read).length;

  return (
    <div className="page-wide">
      <PageTitle sub={sub}>Wedding book</PageTitle>
      {/* Wide pages: adding sits in a rail on the right, what to check and your documents take the left. */}
      <div className={ctx.readOnly ? "max-w-3xl" : "@split:grid @split:grid-cols-[minmax(0,1fr)_22rem] @split:items-start @split:gap-x-10"}>
      {ctx.readOnly ? (
        ctx.wedding.is_sample ? <p className="mb-6 text-sm text-text-muted">This is the sample wedding, so adding documents is turned off here.</p> : null
      ) : (
        <aside aria-label="Add to the book" className="min-w-0 @split:col-start-2 @split:row-start-1"><AddToBook weddingId={weddingId} /></aside>
      )}
      <div className="min-w-0 @split:col-start-1 @split:row-start-1">

      {toReview.length > 0 && !ctx.readOnly ? (
        <section className="mb-8" aria-labelledby="review-h">
          <h2 id="review-h" className="h-section mb-3">For you to check</h2>
          <div className="flex flex-col gap-4">
            {toReview.map((g) => <ReviewGroup key={g.doc.id} doc={g.doc} items={g.items as BookItem[]} cats={cats} />)}
          </div>
        </section>
      ) : null}

      <section aria-labelledby="docs-h">
        <h2 id="docs-h" className="h-section mb-3">Your documents</h2>
        {docs.length === 0 ? (
          <EmptyState title="Nothing here yet">Add a contract, a quote, a receipt or your guest list spreadsheet, and it will be kept here.</EmptyState>
        ) : (
          <>
            <ul className="card divide-rows">
              {docs.map((d) => <DocRow key={d.id} doc={d} vendors={vendors} weddingId={weddingId} waiting={pending.filter((i) => i.document_id === d.id).length} readOnly={ctx.readOnly} />)}
            </ul>
            {unread > 0 ? (
              <p className="mt-3 text-sm text-text-muted">
                Typed text and spreadsheets saved as CSV are read right away. Photos, scans, PDFs and Word or Excel files are kept safe here and can be opened any time; reading those for you isn&apos;t switched on yet.
              </p>
            ) : null}
          </>
        )}
      </section>
      </div>
      </div>
    </div>
  );
}
