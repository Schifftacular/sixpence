import type { Metadata } from "next";
import { Suspense } from "react";
import { SiteView } from "@/components/website/site-view";
import { brand } from "@/lib/brand";
import { createClient } from "@/lib/supabase/server";
import { todayIso } from "@/lib/today";
import { contentOf } from "@/lib/website/load";
import type { SiteWedding } from "@/lib/website/types";

// The couple's public wedding website. Search engines are kept away; guests get the link from the couple.
export const metadata: Metadata = { title: "Our wedding", robots: { index: false, follow: false } };

export default function SitePage({ params }: PageProps<"/site/[slug]">) {
  return (
    <main className="min-h-dvh bg-bg px-4 text-text">
      <Suspense fallback={<p className="py-20 text-center text-text-muted">Loading…</p>}>
        <Site params={params} />
      </Suspense>
      <p className="py-10 text-center text-xs text-text-muted">Made with {brand.name}, the free wedding planner</p>
    </main>
  );
}

type Payload = { wedding: SiteWedding; site: { slug: string; headline: string | null; story: string | null; travelNote: string | null; schedule: unknown; hotels: unknown; registries: unknown; funds: unknown; faq: unknown } };

async function Site({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  // Same rule as RSVP: off outside production; the database also requires published + sending turned on.
  const open = process.env.APP_ENV === "production" && /^[a-z0-9-]{3,40}$/.test(slug);
  const supabase = await createClient();
  const { data } = open ? await supabase.rpc("site_public", { p_slug: slug }) : { data: null };
  const p = data as Payload | null;
  if (!p) return <p className="mx-auto max-w-md py-20 text-center text-text-muted">This wedding website isn&apos;t open. If you were sent this link, please check with the couple.</p>;
  return <SiteView wedding={p.wedding} content={contentOf(p.site)} slug={p.site.slug} today={todayIso()} rsvpOpen />;
}
