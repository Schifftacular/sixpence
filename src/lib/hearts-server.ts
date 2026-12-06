import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { firstName, type Lover } from "@/lib/hearts";

export type HeartRow = { id: string; key: string; hearts: { userId: string; at: string }[] };
export type HeartsData = { me: string | null; partners: Lover[]; items: HeartRow[] };

/** Every heart on the wedding plus the couple's names. Small (one row per saved thing). Cached per request. */
export const loadHearts = cache(async (weddingId: string, me: string | null): Promise<HeartsData> => {
  const supabase = await createClient();
  const [{ data: items }, { data: hearts }, { data: members }] = await Promise.all([
    supabase.from("board_item").select("id,match_key").eq("wedding_id", weddingId),
    supabase.from("board_heart").select("item_id,user_id,created_at").eq("wedding_id", weddingId).order("created_at"),
    supabase.from("wedding_member").select("user_id,display_name,role").eq("wedding_id", weddingId).eq("status", "active").in("role", ["owner", "collaborator"]),
  ]);
  const by = new Map<string, { userId: string; at: string }[]>();
  for (const h of hearts ?? []) {
    const list = by.get(h.item_id as string) ?? [];
    list.push({ userId: h.user_id as string, at: h.created_at as string });
    by.set(h.item_id as string, list);
  }
  const partners: Lover[] = (members ?? [])
    .filter((m) => m.user_id)
    .map((m) => ({ userId: m.user_id as string, name: firstName(m.display_name as string | null, m.user_id === me ? "You" : "Your partner"), me: m.user_id === me }));
  return {
    me,
    partners,
    items: (items ?? []).filter((i) => i.match_key).map((i) => ({ id: i.id as string, key: i.match_key as string, hearts: by.get(i.id as string) ?? [] })),
  };
});
