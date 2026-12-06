"use server";
import { refresh } from "next/cache";
import { z } from "zod";
import { addHouseholds } from "@/actions/guests";
import { addPayment } from "@/actions/payments";
import { addVendor } from "@/actions/vendors";
import { editor, fail, logActivity, ok, type ActionResult } from "@/lib/actions";
import { track } from "@/lib/analytics/server";
import { DOC_TYPES, guessDocType, isTextFile, readDocument, type Proposal } from "@/lib/book/read";
import { CATEGORIES } from "@/lib/plan/templates";
import { createClient } from "@/lib/supabase/server";

// Wedding book (F1/F9). Files go to private storage; what a reader finds is staged in extracted_item.
// Nothing reaches vendors, payments or guests until a person presses Save, and Save runs the same typed
// actions as typing it in by hand, so permissions and activity apply.
const BUCKET = "wedding-docs";
const TEXT_MAX = 200_000;
const DocType = z.enum(DOC_TYPES.map((d) => d.key) as [string, ...string[]]);
type Db = Awaited<ReturnType<typeof createClient>>;

/** Stage what the in-app reader found. Returns how many lines are waiting for review. */
async function stage(db: Db, weddingId: string, documentId: string, readable: boolean, proposals: Proposal[]) {
  const { data: job } = await db.from("extraction_job")
    .insert({ wedding_id: weddingId, document_id: documentId, status: readable ? "ready" : "queued", engine: readable ? "rules" : null })
    .select("id").single();
  if (!job || !proposals.length) return 0;
  const { error } = await db.from("extracted_item").insert(proposals.map((p, i) => ({
    job_id: job.id, document_id: documentId, wedding_id: weddingId, target_entity: p.target, proposed: p.proposed, field_meta: p.meta, sort: i,
  })));
  return error ? 0 : proposals.length;
}

const Register = z.object({
  weddingId: z.uuid(),
  path: z.string().min(40).max(600),
  filename: z.string().trim().min(1).max(200),
  mime: z.string().max(120).default(""),
  size: z.number().int().min(1).max(20 * 1024 * 1024),
  sha256: z.string().regex(/^[0-9a-f]{64}$/),
  source: z.enum(["camera", "upload"]).default("upload"),
  text: z.string().max(TEXT_MAX).optional(),
});

/** File a document the browser just uploaded to storage. Text files and spreadsheets are read at once. */
export async function registerDocument(input: unknown): Promise<ActionResult<{ id: string; found: number; duplicate: boolean }>> {
  const p = Register.safeParse(input);
  if (!p.success) return fail("That file couldn't be added. Files can be up to 20 MB.");
  const d = p.data;
  if (!d.path.startsWith(`${d.weddingId}/`) || d.path.includes("..")) return fail("That file couldn't be added.");
  const g = await editor(d.weddingId);
  if ("error" in g) return fail(g.error);

  const { data: same } = await g.supabase.from("document").select("id").eq("wedding_id", d.weddingId).eq("sha256", d.sha256).maybeSingle();
  if (same) {
    await g.supabase.storage.from(BUCKET).remove([d.path]);
    return ok({ id: same.id as string, found: 0, duplicate: true });
  }
  const readable = isTextFile(d.filename, d.mime) && !!d.text?.trim();
  const read = readable ? readDocument(d.filename, d.text!) : null;
  const { data: doc, error } = await g.supabase.from("document").insert({
    wedding_id: d.weddingId, storage_path: d.path, filename: d.filename, mime: d.mime || null, size_bytes: d.size, source: d.source, sha256: d.sha256,
    doc_type: read?.docType ?? guessDocType(d.filename),
    text_content: readable ? d.text : null,
  }).select("id").single();
  if (error || !doc) {
    await g.supabase.storage.from(BUCKET).remove([d.path]);
    return fail("We couldn't file that. Please try again.");
  }
  const found = await stage(g.supabase, d.weddingId, doc.id as string, readable, read?.proposals ?? []);
  await logActivity(g.supabase, d.weddingId, "document.added", "document", doc.id as string, { type: read?.docType ?? "unsorted" });
  refresh();
  return ok({ id: doc.id as string, found, duplicate: false });
}

/** Paste the text of an email, quote or contract. Read at once by the in-app reader. */
export async function addPastedText(input: unknown): Promise<ActionResult<{ id: string; found: number }>> {
  const p = z.object({ weddingId: z.uuid(), title: z.string().trim().max(120).optional(), text: z.string().trim().min(10).max(TEXT_MAX) }).safeParse(input);
  if (!p.success) return fail("Paste a little more text (and up to about 100 pages).");
  const g = await editor(p.data.weddingId);
  if ("error" in g) return fail(g.error);
  const filename = p.data.title || "Pasted text";
  const read = readDocument(filename, p.data.text);
  const { data: doc, error } = await g.supabase.from("document")
    .insert({ wedding_id: p.data.weddingId, filename, mime: "text/plain", size_bytes: p.data.text.length, source: "paste", doc_type: read.docType, text_content: p.data.text })
    .select("id").single();
  if (error || !doc) return fail("We couldn't file that. Please try again.");
  const found = await stage(g.supabase, p.data.weddingId, doc.id as string, true, read.proposals);
  await logActivity(g.supabase, p.data.weddingId, "document.added", "document", doc.id as string, { type: read.docType });
  refresh();
  return ok({ id: doc.id as string, found });
}

type DocRow = { id: string; wedding_id: string; storage_path: string | null; filename: string; vendor_id: string | null };
async function docFor(id: string) {
  const supabase = await createClient();
  const { data } = await supabase.from("document").select("id,wedding_id,storage_path,filename,vendor_id").eq("id", id).maybeSingle();
  return data as DocRow | null;
}

/** Change what kind of document it is, which vendor it belongs to, or its note. */
export async function updateDocument(input: unknown): Promise<ActionResult> {
  const p = z.object({ id: z.uuid(), docType: DocType.optional(), vendorId: z.uuid().nullable().optional(), note: z.string().trim().max(2000).optional() }).safeParse(input);
  if (!p.success) return fail("That didn't save.");
  const doc = await docFor(p.data.id);
  if (!doc) return fail("That document is gone.");
  const g = await editor(doc.wedding_id);
  if ("error" in g) return fail(g.error);
  const patch: Record<string, unknown> = {};
  if (p.data.docType) { patch.doc_type = p.data.docType; patch.doc_type_by_user = true; }
  if (p.data.vendorId !== undefined) {
    if (p.data.vendorId) {
      const { data: v } = await g.supabase.from("vendor").select("id").eq("id", p.data.vendorId).eq("wedding_id", doc.wedding_id).maybeSingle();
      if (!v) return fail("We couldn't find that vendor.");
    }
    patch.vendor_id = p.data.vendorId;
  }
  if (p.data.note !== undefined) patch.note = p.data.note || null;
  if (!Object.keys(patch).length) return ok(null);
  const { error } = await g.supabase.from("document").update(patch).eq("id", doc.id);
  if (error) return fail("That didn't save. Please try again.");
  await logActivity(g.supabase, doc.wedding_id, "document.updated", "document", doc.id);
  refresh();
  return ok(null);
}

/** Remove a document and its file. Anything already saved to the plan from it stays. */
export async function removeDocument(input: unknown): Promise<ActionResult> {
  const p = z.object({ id: z.uuid() }).safeParse(input);
  if (!p.success) return fail("Something went wrong.");
  const doc = await docFor(p.data.id);
  if (!doc) return fail("That's already gone.");
  const g = await editor(doc.wedding_id);
  if ("error" in g) return fail(g.error);
  if (doc.storage_path) {
    const { error: sErr } = await g.supabase.storage.from(BUCKET).remove([doc.storage_path]);
    if (sErr) return fail("We couldn't remove that file. Please try again.");
  }
  const { error } = await g.supabase.from("document").delete().eq("id", doc.id);
  if (error) return fail("We couldn't remove that. Please try again.");
  await logActivity(g.supabase, doc.wedding_id, "document.removed", "document", doc.id);
  refresh();
  return ok(null);
}

/** A link to open the file, good for five minutes. Storage rules decide who may have one. */
export async function documentUrl(input: unknown): Promise<ActionResult<{ url: string }>> {
  const p = z.object({ id: z.uuid() }).safeParse(input);
  if (!p.success) return fail("Something went wrong.");
  const doc = await docFor(p.data.id);
  if (!doc?.storage_path) return fail("There's no file to open for this one.");
  const supabase = await createClient();
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(doc.storage_path, 300);
  if (error || !data?.signedUrl) return fail("We couldn't open that file.");
  return ok({ url: data.signedUrl });
}

// ---------- Review: save or skip what was found ----------

const Key = z.enum(CATEGORIES.map((c) => c.key) as [string, ...string[]]);
const blank = (max: number) => z.string().trim().max(max).optional().transform((v) => v || undefined);
const Shapes = {
  vendor: z.object({ name: z.string().trim().min(1).max(200), categoryKey: Key.catch("other"), email: blank(200), phone: blank(40), website: blank(500) }),
  payment: z.object({ label: z.string().trim().min(1).max(80), amount: z.coerce.number().positive().max(10_000_000), dueOn: z.iso.date().nullable().catch(null), paid: z.boolean().catch(false) }),
  household: z.object({ name: z.string().trim().min(1).max(200) }),
};
type ItemRow = { id: string; wedding_id: string; document_id: string; target_entity: string; proposed: Record<string, unknown>; status: string };

async function markReviewed(db: Db, userId: string, ids: string[], status: "saved" | "edited" | "discarded", proposed?: unknown, entityId?: string | null) {
  await db.from("extracted_item").update({ status, reviewed_by: userId, reviewed_at: new Date().toISOString(), ...(proposed ? { proposed } : {}), ...(entityId ? { saved_entity_id: entityId } : {}) }).in("id", ids);
}

/** Save one line to the plan, as shown (edits included). */
async function saveOne(db: Db, userId: string, item: ItemRow, edited: Record<string, unknown> | undefined, vendorId: string | null): Promise<ActionResult<{ vendorId: string | null }>> {
  const values = edited ?? item.proposed;
  const changed = !!edited && JSON.stringify(edited) !== JSON.stringify(item.proposed);
  if (item.target_entity === "vendor") {
    const v = Shapes.vendor.safeParse(values);
    if (!v.success) return fail("Add a name for this vendor.");
    const res = await addVendor({ weddingId: item.wedding_id, ...v.data });
    if (!res.ok) return res;
    await db.from("document").update({ vendor_id: res.data.id }).eq("id", item.document_id).is("vendor_id", null);
    await markReviewed(db, userId, [item.id], changed ? "edited" : "saved", v.data, res.data.id);
    return ok({ vendorId: res.data.id });
  }
  if (item.target_entity === "payment") {
    const v = Shapes.payment.safeParse(values);
    if (!v.success) return fail("Check the name and amount of this payment.");
    const res = await addPayment({ weddingId: item.wedding_id, vendorId, ...v.data });
    if (!res.ok) return res;
    await markReviewed(db, userId, [item.id], changed ? "edited" : "saved", v.data);
    return ok({ vendorId });
  }
  if (item.target_entity === "household") {
    const v = Shapes.household.safeParse(values);
    if (!v.success) return fail("Add a name for this household.");
    const res = await addHouseholds({ weddingId: item.wedding_id, text: v.data.name });
    if (!res.ok) return res;
    await markReviewed(db, userId, [item.id], changed ? "edited" : "saved", { ...item.proposed, ...v.data });
    return ok({ vendorId });
  }
  return fail("We can't save this kind of line yet.");
}

/** Save one reviewed line. `values` carries any edits the person made. */
export async function confirmItem(input: unknown): Promise<ActionResult> {
  const p = z.object({ id: z.uuid(), values: z.record(z.string(), z.unknown()).optional() }).safeParse(input);
  if (!p.success) return fail("Something went wrong.");
  const supabase = await createClient();
  const { data: item } = await supabase.from("extracted_item").select("id,wedding_id,document_id,target_entity,proposed,status").eq("id", p.data.id).maybeSingle<ItemRow>();
  if (!item) return fail("That line is gone.");
  if (item.status !== "pending") return fail("That one was already handled.");
  const g = await editor(item.wedding_id);
  if ("error" in g) return fail(g.error);
  const doc = await docFor(item.document_id);
  const res = await saveOne(g.supabase, g.userId, item, p.data.values, doc?.vendor_id ?? null);
  if (!res.ok) return res;
  track(g.userId, "document.item_confirmed", { area: "wedding_book", wedding_id: item.wedding_id, target: item.target_entity, edited: !!p.data.values });
  refresh();
  return ok(null);
}

/** Save everything still waiting on one document, as shown. The business is saved first so its payments attach to it. */
export async function confirmAll(input: unknown): Promise<ActionResult<{ saved: number; left: number }>> {
  const p = z.object({ documentId: z.uuid() }).safeParse(input);
  if (!p.success) return fail("Something went wrong.");
  const doc = await docFor(p.data.documentId);
  if (!doc) return fail("That document is gone.");
  const g = await editor(doc.wedding_id);
  if ("error" in g) return fail(g.error);
  const { data } = await g.supabase.from("extracted_item").select("id,wedding_id,document_id,target_entity,proposed,status")
    .eq("document_id", doc.id).eq("status", "pending").order("sort").returns<ItemRow[]>();
  const items = data ?? [];
  if (!items.length) return ok({ saved: 0, left: 0 });
  let saved = 0;

  // Households go in together: one write, one line in the activity feed.
  const homes = items.filter((i) => i.target_entity === "household" && Shapes.household.safeParse(i.proposed).success);
  if (homes.length) {
    const res = await addHouseholds({ weddingId: doc.wedding_id, text: homes.map((h) => String(h.proposed.name).replace(/[\r\n\t]+/g, " ")).join("\n") });
    if (res.ok) { await markReviewed(g.supabase, g.userId, homes.map((h) => h.id), "saved"); saved += homes.length; }
  }
  let vendorId = doc.vendor_id;
  const rest = items.filter((i) => i.target_entity !== "household").sort((a, b) => Number(b.target_entity === "vendor") - Number(a.target_entity === "vendor"));
  for (const item of rest) {
    const res = await saveOne(g.supabase, g.userId, item, undefined, vendorId);
    if (res.ok) { saved += 1; vendorId = res.data.vendorId; }
  }
  track(g.userId, "document.items_confirmed_all", { area: "wedding_book", wedding_id: doc.wedding_id, saved, left: items.length - saved });
  refresh();
  return ok({ saved, left: items.length - saved });
}

/** Skip one line, or every line still waiting on a document. Nothing is saved to the plan. */
export async function discardItems(input: unknown): Promise<ActionResult> {
  const p = z.union([z.object({ id: z.uuid() }), z.object({ documentId: z.uuid() })]).safeParse(input);
  if (!p.success) return fail("Something went wrong.");
  const supabase = await createClient();
  const q = supabase.from("extracted_item").select("id,wedding_id").eq("status", "pending");
  const { data } = await ("id" in p.data ? q.eq("id", p.data.id) : q.eq("document_id", p.data.documentId)).returns<{ id: string; wedding_id: string }[]>();
  if (!data?.length) return ok(null);
  const g = await editor(data[0].wedding_id);
  if ("error" in g) return fail(g.error);
  await markReviewed(g.supabase, g.userId, data.map((r) => r.id), "discarded");
  track(g.userId, "document.items_discarded", { area: "wedding_book", wedding_id: data[0].wedding_id, count: data.length });
  refresh();
  return ok(null);
}
