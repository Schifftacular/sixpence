import Link from "next/link";
import { Suspense } from "react";
import { ReplyCard, type Reply } from "@/components/addresses/review";
import { Loading, PageTitle } from "@/components/shell/page-bits";
import { CopyLink } from "@/components/ui/print-bits";
import { EmptyState } from "@/components/ui/status";
import { createClient } from "@/lib/supabase/server";
import { loadWedding } from "@/lib/wedding";
import { loadWebsite } from "@/lib/website/load";
import { publicPagesOn } from "@/lib/website/types";
import { Back } from "@/components/ui/symbols";

// Guests > Addresses: replies from the address link wait here until the couple accepts each one.
export default function AddressesPage({ params }: PageProps<"/w/[weddingId]/guests/addresses">) {
  return <Suspense fallback={<Loading />}><Addresses params={params} /></Suspense>;
}

async function Addresses({ params }: { params: Promise<{ weddingId: string }> }) {
  const { weddingId } = await params;
  const ctx = await loadWedding(weddingId);
  const base = `/w/${weddingId}`;
  const supabase = await createClient();
  const [site, { data: replies }, { data: hh }, { count: missing }] = await Promise.all([
    loadWebsite(weddingId),
    supabase.from("address_reply").select("id,names,email,address,note,household_id,created_at").eq("wedding_id", weddingId).eq("status", "new").order("created_at").returns<Reply[]>(),
    supabase.from("household").select("id,name,address").eq("wedding_id", weddingId).order("name").returns<{ id: string; name: string; address: string | null }[]>(),
    supabase.from("household").select("id", { count: "exact", head: true }).eq("wedding_id", weddingId).is("address", null),
  ]);
  const linkOn = !!site?.collect_addresses && publicPagesOn(ctx.wedding.outbound_enabled);
  return (
    <>
      <Back href={`${base}/guests`} label="Guests" />
      <PageTitle sub={`${missing ?? 0} households still need a mailing address.`}>Addresses</PageTitle>
      <section className="card card-pad mb-6 flex flex-col gap-2 text-sm">
        <p className="font-medium">Your address link {linkOn ? "is on" : "is off"}</p>
        <p className="text-text-muted">
          Send one link to everyone (a group text works). Guests type their own mailing address, and each reply waits here for you to check before it goes on your list.
          {!site ? " Start your website first; the link lives at the same web address." : !site.collect_addresses ? " Turn it on from the Website page." : !linkOn ? " It opens once sending is turned on (off while the app is in testing)." : ""}
        </p>
        <div className="flex flex-wrap gap-2">
          {site && <CopyLink path={`/collect/${site.slug}`} label="Copy address link" />}
          <Link href={`${base}/website`} className="btn btn-quiet btn-sm">Website settings</Link>
        </div>
      </section>
      <h2 className="h-section mb-2">Replies to check</h2>
      {(replies ?? []).length === 0
        ? <EmptyState title="Nothing to check">New replies show up here, with our best guess at who sent them.</EmptyState>
        : <ul className="flex flex-col gap-3">{replies!.map((r) => <ReplyCard key={r.id} reply={r} households={hh ?? []} readOnly={ctx.readOnly} />)}</ul>}
    </>
  );
}
