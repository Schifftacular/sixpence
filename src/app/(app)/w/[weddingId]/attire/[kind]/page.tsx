import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AttireRoomLoader } from "@/components/attire/attire-loader";
import type { Kind } from "@/lib/attire/model";
import { createClient } from "@/lib/supabase/server";
import { todayIso } from "@/lib/today";
import { ATTIRE_STUDIOS } from "@/lib/studio-sync/resolve";
import { loadStudioDrafts } from "@/lib/studio-sync/load";
import { loadWedding } from "@/lib/wedding";

const TITLES: Record<Kind, string> = { gown: "The gown", suit: "The suit", bridesmaids: "Bridesmaids", groomsmen: "Groomsmen" };
const isKind = (k: string): k is Kind => k in TITLES;

export async function generateMetadata({ params }: PageProps<"/w/[weddingId]/attire/[kind]">): Promise<Metadata> {
  const { kind } = await params;
  return { title: isKind(kind) ? `${TITLES[kind]} · Attire studio` : "Attire studio" };
}

export default function AttireRoomPage({ params }: PageProps<"/w/[weddingId]/attire/[kind]">) {
  return (
    <Suspense fallback={<div className="fixed inset-0 z-50 bg-[#14161B]" />}>
      <Room params={params} />
    </Suspense>
  );
}

async function Room({ params }: { params: Promise<{ weddingId: string; kind: string }> }) {
  const { weddingId, kind } = await params;
  if (!isKind(kind)) notFound();
  const [ctx, shared] = await Promise.all([loadWedding(weddingId), loadStudioDrafts(weddingId, ATTIRE_STUDIOS)]);
  // The attire line of the budget, only when this person can see the budget (RLS decides too).
  let budget: { target: number; committed: number } | null = null;
  if (ctx.money) {
    const supabase = await createClient();
    const { data } = await supabase.from("budget_category").select("target_amount").eq("wedding_id", weddingId).eq("key", "attire").maybeSingle<{ target_amount: number }>();
    if (data) budget = { target: Number(data.target_amount) || 0, committed: ctx.byCategory.attire?.committed ?? 0 };
  }
  return (
    <AttireRoomLoader weddingId={weddingId} kind={kind} closeHref={`/w/${weddingId}/attire`} planHref={`/w/${weddingId}/plan`}
      weddingDate={ctx.wedding.date} today={todayIso()} budget={budget} canEdit={!ctx.readOnly} shared={shared} />
  );
}
