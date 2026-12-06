"use server";
import { refresh } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { editor, fail, logActivity, ok, type ActionResult } from "@/lib/actions";
import { parseEmbed } from "@/lib/explore/feeds/embeds";
import { trackUnsplashSave } from "@/lib/explore/feeds/stock";
import { track } from "@/lib/analytics/server";
import { matchKeyOf } from "@/lib/hearts";

// Boards: saved ideas, places, notes, article links, platform embeds, palettes and studio designs.
// Photos are linked (with credit), never copied. Articles keep headline + link only; embeds keep the link only.
// Hearts: each partner's heart is their own and visible to the other. An item lives while someone loves it.
const Payload = z.discriminatedUnion("type", [
  z.object({ type: z.literal("palette"), colors: z.array(z.string().regex(/^#[0-9a-fA-F]{3,8}$/)).min(1).max(12) }),
  z.object({ type: z.literal("table"), designId: z.uuid(), thumb: z.string().startsWith("data:image/jpeg;base64,").max(90000).optional() }),
  z.object({ type: z.literal("attire"), attireKind: z.enum(["gown", "suit", "bridesmaids", "groomsmen"]), room: z.record(z.string(), z.unknown()), thumb: z.string().startsWith("data:image/jpeg;base64,").max(90000).optional() }),
]);
const Item = z.object({
  weddingId: z.uuid(),
  kind: z.enum(["photo", "place", "note", "link", "embed", "design"]),
  title: z.string().trim().min(1).max(200),
  imageUrl: z.url().max(1000).optional(),
  credit: z.string().max(200).optional(),
  sourceUrl: z.url().max(1000).optional(),
  placeId: z.string().max(200).optional(),
  categoryKey: z.string().max(40).optional(),
  note: z.string().max(2000).optional(),
  photoId: z.string().max(100).optional(), // "<source>:<id>", used for Unsplash download tracking
  matchKey: z.string().max(1100).optional(),
  payload: Payload.optional(),
});
type ItemInput = z.infer<typeof Item>;

export type HeartResult = { id: string | null; hearts: { userId: string; at: string }[]; matched: boolean };

type Db = Awaited<ReturnType<typeof createClient>>;

/** Find the wedding's item for this thing, or create it. Returns its id. */
async function findOrCreate(db: Db, d: ItemInput, userId: string): Promise<ActionResult<{ id: string; created: boolean }>> {
  if (d.kind === "embed") {
    const e = parseEmbed(d.sourceUrl ?? "");
    if ("error" in e) return fail(e.error);
    d.sourceUrl = e.url; d.imageUrl = undefined;
  }
  if (d.kind === "link" && !d.sourceUrl) return fail("That link is missing.");
  if (d.kind === "design" && !d.matchKey) return fail("Something went wrong.");
  const key = matchKeyOf(d);
  const { data: dup } = await db.from("board_item").select("id").eq("wedding_id", d.weddingId).eq("match_key", key).order("created_at").limit(1).maybeSingle();
  if (dup) return ok({ id: dup.id as string, created: false });
  const { data, error } = await db.from("board_item").insert({
    wedding_id: d.weddingId, kind: d.kind, title: d.title, image_url: d.imageUrl ?? null, credit: d.credit ?? null,
    source_url: d.sourceUrl ?? null, place_id: d.placeId ?? null, category_key: d.categoryKey ?? null, note: d.note ?? null,
    match_key: key, payload: d.payload ?? null, created_by: userId,
  }).select("id").single();
  if (error || !data) return fail("We couldn't save that. Please try again.");
  if (d.kind === "photo" && d.photoId?.startsWith("unsplash:")) await trackUnsplashSave(d.photoId.slice(9));
  await logActivity(db, d.weddingId, "board.saved", "board_item", data.id, { kind: d.kind, title: d.title });
  return ok({ id: data.id as string, created: true });
}

async function heartsOf(db: Db, itemId: string) {
  const { data } = await db.from("board_heart").select("user_id,created_at").eq("item_id", itemId).order("created_at");
  return (data ?? []).map((h) => ({ userId: h.user_id as string, at: h.created_at as string }));
}

/** Save something to the board (notes, links you add). Whoever saves it loves it. */
export async function saveToBoard(input: unknown): Promise<ActionResult<{ id: string }>> {
  const p = Item.safeParse(input);
  if (!p.success) return fail("Give it a title.");
  const g = await editor(p.data.weddingId);
  if ("error" in g) return fail(g.error);
  const r = await findOrCreate(g.supabase, { ...p.data }, g.userId);
  if (!r.ok) return r;
  await g.supabase.from("board_heart").upsert({ item_id: r.data.id, wedding_id: p.data.weddingId, user_id: g.userId }, { onConflict: "item_id,user_id", ignoreDuplicates: true });
  refresh();
  return ok({ id: r.data.id });
}

/** Heart or un-heart something for the signed-in partner. Taking off the last heart removes the item. */
export async function setHeart(input: unknown): Promise<ActionResult<HeartResult>> {
  const p = z.object({ item: Item, on: z.boolean() }).safeParse(input);
  if (!p.success) return fail("Something went wrong. Please try again.");
  const { item, on } = p.data;
  const g = await editor(item.weddingId);
  if ("error" in g) return fail(g.error);
  const db = g.supabase;

  if (on) {
    const r = await findOrCreate(db, { ...item }, g.userId);
    if (!r.ok) return r;
    const before = await heartsOf(db, r.data.id);
    const { error } = await db.from("board_heart").upsert({ item_id: r.data.id, wedding_id: item.weddingId, user_id: g.userId }, { onConflict: "item_id,user_id", ignoreDuplicates: true });
    if (error) return fail("We couldn't save that. Please try again.");
    const hearts = await heartsOf(db, r.data.id);
    const people = new Set(hearts.map((h) => h.userId));
    const wasMine = before.some((h) => h.userId === g.userId);
    const matched = !wasMine && people.size >= 2;
    if (!r.data.created && !wasMine) {
      await logActivity(db, item.weddingId, matched ? "board.matched" : "board.loved", "board_item", r.data.id, { kind: item.kind, title: item.title });
    }
    if (matched) after(() => track(g.userId, "hearts.matched", { area: "explore", wedding_id: item.weddingId, kind: item.kind, design: item.payload?.type ?? null }));
    refresh();
    return ok({ id: r.data.id, hearts, matched });
  }

  const key = matchKeyOf(item);
  const { data: row } = await db.from("board_item").select("id").eq("wedding_id", item.weddingId).eq("match_key", key).order("created_at").limit(1).maybeSingle();
  if (!row) return ok({ id: null, hearts: [], matched: false });
  await db.from("board_heart").delete().eq("item_id", row.id).eq("user_id", g.userId);
  const hearts = await heartsOf(db, row.id as string);
  if (hearts.length === 0) {
    await db.from("board_item").delete().eq("id", row.id);
    await logActivity(db, item.weddingId, "board.removed", "board_item", row.id as string, { title: item.title });
  }
  refresh();
  return ok({ id: hearts.length ? (row.id as string) : null, hearts, matched: false });
}

export async function removeBoardItem(input: unknown): Promise<ActionResult> {
  const p = z.object({ itemId: z.uuid() }).safeParse(input);
  if (!p.success) return fail("Something went wrong.");
  const supabase = await createClient();
  const { data: item } = await supabase.from("board_item").select("id,wedding_id,title").eq("id", p.data.itemId).maybeSingle();
  if (!item) return fail("That's already gone.");
  const g = await editor(item.wedding_id as string);
  if ("error" in g) return fail(g.error);
  await g.supabase.from("board_item").delete().eq("id", item.id);
  await logActivity(g.supabase, item.wedding_id as string, "board.removed", "board_item", item.id as string, { title: item.title });
  refresh();
  return ok(null);
}

/** Paste a Pinterest, Instagram, TikTok, YouTube or Facebook link onto the board. */
export async function saveEmbed(input: unknown): Promise<ActionResult<{ id: string }>> {
  const p = z.object({ weddingId: z.uuid(), url: z.string().trim().min(1).max(1000), categoryKey: z.string().max(40).optional() }).safeParse(input);
  if (!p.success) return fail("Paste a link first.");
  const e = parseEmbed(p.data.url);
  if ("error" in e) return fail(e.error);
  return saveToBoard({ weddingId: p.data.weddingId, kind: "embed", title: e.label, sourceUrl: e.url, categoryKey: p.data.categoryKey });
}
