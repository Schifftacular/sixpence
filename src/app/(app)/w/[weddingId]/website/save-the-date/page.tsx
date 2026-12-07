import { headers } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Loading } from "@/components/shell/page-bits";
import { CopyLink, PrintButton, PrintOnly } from "@/components/ui/print-bits";
import { longDate } from "@/lib/dates";
import { loadWedding } from "@/lib/wedding";
import { loadWebsite } from "@/lib/website/load";

// A save-the-date card built from the plan: names, date, place, palette and the website address.
// Free to print or save as a PDF; nothing is mailed or emailed from here.
export default function SaveTheDatePage({ params }: PageProps<"/w/[weddingId]/website/save-the-date">) {
  return <Suspense fallback={<Loading />}><Card params={params} /></Suspense>;
}

async function Card({ params }: { params: Promise<{ weddingId: string }> }) {
  const { weddingId } = await params;
  const ctx = await loadWedding(weddingId);
  const site = await loadWebsite(weddingId);
  if (!site) redirect(`/w/${weddingId}/website`);
  const w = ctx.wedding;
  const h = await headers();
  const host = (h.get("x-forwarded-host") ?? h.get("host") ?? "").split(",")[0].trim();
  const colors = w.palette?.colors?.slice(0, 5) ?? [];
  const ink = colors[0] ?? "var(--text)";
  const when = w.date ? longDate(w.date) : w.date_flex ? `Coming ${w.date_flex}` : "Date to come";
  return (
    <>
      <PrintOnly targetId="std-card" />
      <Link href={`/w/${weddingId}/website`} className="btn btn-quiet -ml-2 mb-2">← Website</Link>
      <h1 className="mb-1 font-display text-3xl">Save-the-date</h1>
      <p className="mb-5 text-text-muted">Made from your plan{colors.length ? ` in your ${w.palette?.name ?? ""} palette` : ""}. Print it, save it as a PDF to text or email yourself, or post a photo of it.</p>
      <div className="mb-5 flex flex-wrap gap-2">
        <PrintButton />
        <CopyLink path={`/site/${site.slug}`} label="Copy website link" />
      </div>
      <div id="std-card" className="mx-auto aspect-[5/7] w-full max-w-sm overflow-hidden rounded-[var(--radius-md)] border border-border bg-surface shadow-float">
        <div className="flex h-full flex-col items-center justify-between px-8 py-10 text-center">
          <div className="flex w-24 overflow-hidden rounded-pill" aria-hidden>{(colors.length ? colors : ["var(--primary)"]).map((c, i) => <span key={i} className="h-1.5 flex-1" style={{ background: c }} />)}</div>
          <div>
            <p className="eyebrow">Save the date</p>
            <p className="mt-4 font-display text-4xl leading-tight" style={{ color: ink }}>{w.name}</p>
            <p className="mt-2 text-text-muted">are getting married</p>
          </div>
          <div>
            <p className="text-lg font-medium">{when}</p>
            {w.location_text && <p className="text-text-muted">{w.location_text}</p>}
          </div>
          <div className="text-xs text-text-muted">
            <p>Formal invitation to follow</p>
            <p className="mt-1 font-mono">{host}/site/{site.slug}</p>
          </div>
        </div>
      </div>
    </>
  );
}
