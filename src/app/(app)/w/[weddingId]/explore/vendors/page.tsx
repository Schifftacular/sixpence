import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Directory } from "@/components/explore/directory/directory";
import { Loading } from "@/components/shell/page-bits";
import { CATEGORIES } from "@/lib/plan/templates";
import { loadWedding } from "@/lib/wedding";

export default function ExploreVendorsPage({ params, searchParams }: PageProps<"/w/[weddingId]/explore/vendors">) {
  return (
    <Suspense fallback={<Loading />}>
      <ExploreVendors params={params} searchParams={searchParams} />
    </Suspense>
  );
}

const VENDOR_CATS = CATEGORIES.filter((c) => !["venue", "other", "favors"].includes(c.key));

async function ExploreVendors({ params, searchParams }: { params: Promise<{ weddingId: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { weddingId } = await params;
  const sp = await searchParams;
  if (sp.cat === "venue") {
    const rest = new URLSearchParams(Object.entries(sp).filter(([k, v]) => k !== "cat" && typeof v === "string") as [string, string][]).toString();
    redirect(`/w/${weddingId}/explore/venues${rest ? `?${rest}` : ""}`);
  }
  const ctx = await loadWedding(weddingId);
  // No category picked: open on the first one you haven't booked yet.
  const cat = VENDOR_CATS.find((c) => c.key === sp.cat) ?? VENDOR_CATS.find((c) => !ctx.byCategory[c.key]?.committed) ?? VENDOR_CATS[0];
  return <Directory ctx={ctx} categoryKey={cat.key} sp={sp} path={`/w/${weddingId}/explore/vendors`} keep={{ cat: cat.key }} />;
}
