import type { Metadata } from "next";
import { Suspense } from "react";
import { CollectForm } from "@/components/addresses/collect-form";
import { brand } from "@/lib/brand";
import { longDate } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";
import { ClothEdge } from "@/components/shell/book-band";
import { When, Where } from "@/components/ui/symbols";

// Public address collector (replica/recon.md S05). Off unless production, sending is on and the couple turned the link on.
export const metadata: Metadata = { title: "Send your address", robots: { index: false, follow: false } };

export default function CollectPage({ params }: PageProps<"/collect/[slug]">) {
  return (
    <>
    <ClothEdge />
    <main className="min-h-dvh px-4 py-10 text-text">
      <Suspense fallback={<p className="text-center text-text-muted">Loading…</p>}><Collect params={params} /></Suspense>
      <p className="mt-10 text-center text-xs text-text-muted">Sent with {brand.name}</p>
    </main>
    </>
  );
}

async function Collect({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const open = process.env.APP_ENV === "production" && /^[a-z0-9-]{3,40}$/.test(slug);
  const supabase = await createClient();
  const { data } = open ? await supabase.rpc("collect_open", { p_slug: slug }) : { data: null };
  const w = data as { name: string; date: string | null; dateFlex: string | null; location: string | null } | null;
  if (!w) return <p className="mx-auto max-w-md text-center text-text-muted">This link isn&apos;t open. If you were expecting it to work, please check with the couple.</p>;
  return (
    <div className="mx-auto max-w-md">
      <header className="mb-6 text-center">
        <h1 className="font-display text-5xl">{w.name}</h1>
        <p className="meta-row mt-3 justify-center text-text-soft">
          {w.date || w.dateFlex ? <When label="Wedding date">{w.date ? longDate(w.date) : w.dateFlex}</When> : null}
          {w.location ? <Where>{w.location}</Where> : null}
        </p>
      </header>
      <p className="mb-4 text-center">Something&apos;s coming in the mail. Where should we send your invitation?</p>
      <CollectForm slug={slug} />
    </div>
  );
}
