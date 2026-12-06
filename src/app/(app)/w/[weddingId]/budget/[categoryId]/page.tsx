import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

// Merged into one page per category (/c/[key]) in the Dec 2026 restructure. Old links still work.
export default async function Moved({ params }: PageProps<"/w/[weddingId]/budget/[categoryId]">) {
  const { weddingId, categoryId } = await params;
  const supabase = await createClient();
  const { data } = await supabase.from("budget_category").select("key").eq("id", categoryId).maybeSingle();
  redirect(`/w/${weddingId}/c/${data?.key ?? categoryId}`);
}
