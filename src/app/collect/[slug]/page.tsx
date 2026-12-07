import type { Metadata } from "next";
import { Suspense } from "react";
import { CollectForm } from "@/components/addresses/collect-form";
import { brand } from "@/lib/brand";
import { longDate } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";

// Public address collector (replica/recon.md S05). Off unless production, sending is on and the couple turned the link on.
export const metadata: Metadata = { title: "Send your address", robots: { index: false, follow: false } };

export default function CollectPage({ params }: PageProps<"/collect/[slug]">) {
  return (
    <main className="min-h-dvh bg-bg px-4 py-10 text-text">
      <Suspense fallback={<p className="text-center text-text-muted">Loading…</p>}><Collect params={params} /></Suspense>
      <p className="mt-10 text-center text-xs text-text-muted">Sent with {brand.name}</p>
    </main>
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
        <p className="eyebrow">Something&apos;s coming in the mail</p>
        <h1 className="font-display text-4xl">{w.name}</h1>
        <p className="mt-2 text-text-muted">{[w.date ? longDate(w.date) : w.dateFlex, w.location].filter(Boolean).join(" · ")}</p>
      </header>
      <p className="mb-4 text-center">Where should we send your invitation?</p>
      <CollectForm slug={slug} />
    </div>
  );
}
