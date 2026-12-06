import type { Metadata } from "next";
import { Suspense } from "react";
import { AttireHubLoader } from "@/components/attire/attire-loader";
import { ATTIRE_STUDIOS } from "@/lib/studio-sync/resolve";
import { loadStudioDrafts } from "@/lib/studio-sync/load";

export const metadata: Metadata = { title: "Attire studio" };

// Attire Studio: four fitting rooms, full screen over the app shell. Spec: docs/attire-studio.md.
export default function AttirePage({ params }: PageProps<"/w/[weddingId]/attire">) {
  return (
    <Suspense fallback={<div className="fixed inset-0 z-50 bg-[#14161B]" />}>
      <Hub params={params} />
    </Suspense>
  );
}

async function Hub({ params }: { params: Promise<{ weddingId: string }> }) {
  const { weddingId } = await params;
  const shared = await loadStudioDrafts(weddingId, ATTIRE_STUDIOS);
  return <AttireHubLoader weddingId={weddingId} closeHref={`/w/${weddingId}/explore/tools`} shared={shared} />;
}
