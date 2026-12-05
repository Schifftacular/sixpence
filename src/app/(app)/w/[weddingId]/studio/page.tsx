import type { Metadata } from "next";
import { Suspense } from "react";
import { StudioLoader as TableStudio } from "@/components/studio/studio-loader";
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
  return <TableStudio weddingId={weddingId} guestEstimate={ctx.wedding.guest_estimate} closeHref={`/w/${weddingId}`} />;
}
