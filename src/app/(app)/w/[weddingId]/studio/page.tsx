import type { Metadata } from "next";
import { Suspense } from "react";
import { StudioLoader as TableStudio } from "@/components/studio/studio-loader";
import type { SavedDesign } from "@/actions/studio";
import { createClient } from "@/lib/supabase/server";
import { loadStudioDrafts } from "@/lib/studio-sync/load";
import { loadWedding } from "@/lib/wedding";

export const metadata: Metadata = { title: "Table studio" };

// Reception Table Studio: full screen over the app shell. Spec: docs/table-studio.md.
export default function StudioPage({ params }: PageProps<"/w/[weddingId]/studio">) {
  return (
    <Suspense fallback={<div className="fixed inset-0 z-50 grid place-items-center bg-[#1E2430] text-sm text-white/70">Setting the table…</div>}>
      <Studio params={params} />
    </Suspense>
  );
}

async function Studio({ params }: { params: Promise<{ weddingId: string }> }) {
  const { weddingId } = await params;
  const ctx = await loadWedding(weddingId);
  // Saved versions. If the table isn't there yet (migration not applied), the studio still works without them.
  const supabase = await createClient();
  const [{ data, error }, shared] = await Promise.all([supabase.from("table_design").select("id,name,design,created_at").eq("wedding_id", weddingId).order("created_at", { ascending: false }).limit(24), loadStudioDrafts(weddingId, ["table"])]);
  return (
    <TableStudio weddingId={weddingId} guestEstimate={ctx.wedding.guest_estimate} closeHref={`/w/${weddingId}`}
      saved={(data ?? []) as SavedDesign[]} canSave={!ctx.readOnly && !error}
      draft={shared.drafts.table ?? null} draftsReady={shared.ready} canEdit={!ctx.readOnly} />
  );
}
