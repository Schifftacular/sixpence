import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Loading } from "@/components/shell/page-bits";
import { SiteView } from "@/components/website/site-view";
import { todayIso } from "@/lib/today";
import { loadWedding } from "@/lib/wedding";
import { contentOf, loadWebsite, siteWedding } from "@/lib/website/load";

export default function WebsitePreviewPage({ params }: PageProps<"/w/[weddingId]/website/preview">) {
  return <Suspense fallback={<Loading />}><Preview params={params} /></Suspense>;
}

async function Preview({ params }: { params: Promise<{ weddingId: string }> }) {
  const { weddingId } = await params;
  const ctx = await loadWedding(weddingId);
  const site = await loadWebsite(weddingId);
  if (!site) redirect(`/w/${weddingId}/website`);
  return (
    <>
      <Link href={`/w/${weddingId}/website`} className="btn btn-quiet -ml-2 mb-2">← Website</Link>
      <p className="card card-pad mb-2 bg-primary-soft text-sm">This is exactly what guests will see{site.published ? "" : " once you publish"}. Only you and the people planning with you can see this preview.</p>
      <div className="rounded-[var(--radius-md)] border border-border bg-bg px-4">
        <SiteView wedding={siteWedding(ctx.wedding)} content={contentOf(site)} slug={site.slug} today={todayIso()} preview rsvpOpen={false} />
      </div>
    </>
  );
}
