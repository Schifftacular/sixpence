import { Eye, Mail } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { Loading, PageTitle } from "@/components/shell/page-bits";
import { EmptyState } from "@/components/ui/status";
import { StartWebsite, WebsiteEditor, WebsiteOptions } from "@/components/website/website-editor";
import { loadWedding } from "@/lib/wedding";
import { contentOf, loadWebsite } from "@/lib/website/load";
import { publicPagesOn } from "@/lib/website/types";

// Plan > Website: the guest website, registry and cash funds (replica/recon.md S10, S12).
export default function WebsitePage({ params }: PageProps<"/w/[weddingId]/website">) {
  return <Suspense fallback={<Loading />}><Website params={params} /></Suspense>;
}

async function Website({ params }: { params: Promise<{ weddingId: string }> }) {
  const { weddingId } = await params;
  const ctx = await loadWedding(weddingId);
  const base = `/w/${weddingId}`;
  const site = await loadWebsite(weddingId);
  if (!site) {
    return (
      <>
        <PageTitle sub="One link for guests: schedule, travel, registry, questions and RSVP.">Website</PageTitle>
        <EmptyState title="No website yet" action={!ctx.readOnly ? <StartWebsite weddingId={weddingId} /> : undefined}>
          We&apos;ll fill in your date, place and a first schedule from your plan. Nothing is public until you publish it.
        </EmptyState>
      </>
    );
  }
  const live = site.published && publicPagesOn(ctx.wedding.outbound_enabled);
  return (
    <>
      <PageTitle sub="One link for guests: schedule, travel, registry, questions and RSVP.">Website</PageTitle>
      <section className="card card-pad mb-6 flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className={`chip ${live ? "chip-success" : "chip-muted"}`}>{live ? "Live" : site.published ? "Published, waiting for sending to turn on" : "Draft"}</span>
          <span className="font-mono text-sm text-text-muted">/site/{site.slug}</span>
        </div>
        <p className="text-sm text-text-muted">
          {live ? "Guests with the link can open it. It's hidden from search engines."
            : "Guests can't open it yet. It stays private until you publish it and sending is turned on (it's off while the app is in testing)."}
        </p>
        <div className="flex flex-wrap gap-2">
          <Link href={`${base}/website/preview`} className="btn btn-secondary btn-sm"><Eye size={16} /> Preview</Link>
          <Link href={`${base}/website/save-the-date`} className="btn btn-secondary btn-sm"><Mail size={16} /> Save-the-date card</Link>
        </div>
        {!ctx.readOnly && <WebsiteOptions weddingId={weddingId} slug={site.slug} published={site.published} collectAddresses={site.collect_addresses} readOnly={ctx.readOnly} />}
      </section>
      <WebsiteEditor key={site.updated_at} weddingId={weddingId} initial={contentOf(site)} readOnly={ctx.readOnly} />
    </>
  );
}
