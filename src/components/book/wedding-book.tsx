"use client";
import { Camera, ClipboardPaste, FileText, Image as ImageIcon, Table2, Upload } from "lucide-react";
import Link from "next/link";
import { useRef, useState } from "react";
import { addPastedText, confirmAll, confirmItem, discardItems, documentUrl, registerDocument, removeDocument, updateDocument } from "@/actions/book";
import { FormError, Sheet, useAction } from "@/components/ui/sheet";
import { DOC_TYPES, docTypeName, isTextFile, type FieldMeta } from "@/lib/book/read";
import { shortDate } from "@/lib/dates";
import { createClient } from "@/lib/supabase/client";

export type BookDoc = { id: string; filename: string; mime: string | null; size_bytes: number | null; source: string; doc_type: string; vendor_id: string | null; has_file: boolean; created_at: string; read: boolean; saved: number };
export type BookItem = { id: string; document_id: string; target_entity: string; proposed: Record<string, unknown>; field_meta: FieldMeta };
type Named = { id: string; name: string };
type Cat = { key: string; name: string };

const MAX_BYTES = 20 * 1024 * 1024;
const TYPES: Record<string, string> = {
  pdf: "application/pdf", jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", heic: "image/heic", heif: "image/heif", txt: "text/plain", csv: "text/csv",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
};
const ACCEPT = Object.keys(TYPES).map((e) => `.${e}`).join(",");
const hex = (buf: ArrayBuffer) => Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
const size = (n: number | null) => (n == null ? "" : n < 1024 * 1024 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`);
const str = (v: unknown) => (typeof v === "string" ? v : v == null ? "" : String(v));

type Progress = { name: string; state: "working" | "done" | "error"; note: string };

/** Add files, take a photo, or paste text. Files upload straight to private storage, then get filed. */
export function AddToBook({ weddingId }: { weddingId: string }) {
  const [rows, setRows] = useState<Progress[]>([]);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const camRef = useRef<HTMLInputElement>(null);
  const paste = useAction(addPastedText);

  async function addOne(file: File, source: "upload" | "camera"): Promise<Progress> {
    const name = file.name || "Photo.jpg";
    const ext = name.split(".").pop()?.toLowerCase() ?? "";
    const mime = TYPES[ext] ?? file.type;
    if (!TYPES[ext] && !Object.values(TYPES).includes(file.type)) return { name, state: "error", note: "We can't keep this kind of file yet. PDFs, photos, Word, Excel, CSV and text work." };
    if (file.size > MAX_BYTES) return { name, state: "error", note: "That's over 20 MB. A smaller scan or photo will work." };
    if (file.size === 0) return { name, state: "error", note: "That file is empty." };
    const sha256 = hex(await crypto.subtle.digest("SHA-256", await file.arrayBuffer()));
    const safe = name.normalize("NFKD").replace(/[^A-Za-z0-9._-]+/g, "_").slice(-100) || "file";
    const path = `${weddingId}/${crypto.randomUUID()}/${safe}`;
    const { error } = await createClient().storage.from("wedding-docs").upload(path, file, { contentType: mime, upsert: false });
    if (error) return { name, state: "error", note: "That didn't upload. Check your connection and try again." };
    const text = isTextFile(name, mime) ? (await file.text()).slice(0, 200_000) : undefined;
    const res = await registerDocument({ weddingId, path, filename: name.slice(0, 200), mime, size: file.size, sha256, source, text });
    if (!res.ok) return { name, state: "error", note: res.error };
    if (res.data.duplicate) return { name, state: "done", note: "You already added this one, so we kept the first copy." };
    return { name, state: "done", note: res.data.found ? `Filed. We found ${res.data.found} thing${res.data.found === 1 ? "" : "s"} for you to check below.` : "Filed." };
  }

  async function add(list: FileList | null, source: "upload" | "camera") {
    const files = Array.from(list ?? []).slice(0, 20);
    if (!files.length) return;
    setBusy(true);
    setRows(files.map((f) => ({ name: f.name || "Photo.jpg", state: "working", note: "Adding…" })));
    for (const [i, f] of files.entries()) {
      const done = await addOne(f, source).catch((): Progress => ({ name: f.name, state: "error", note: "That didn't upload. Please try again." }));
      setRows((r) => r.map((x, j) => (j === i ? done : x)));
    }
    setBusy(false);
    if (fileRef.current) fileRef.current.value = "";
    if (camRef.current) camRef.current.value = "";
  }

  return (
    <section className="card card-pad mb-6">
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn btn-primary" disabled={busy} onClick={() => fileRef.current?.click()}><Upload size={16} aria-hidden /> {busy ? "Adding…" : "Add files"}</button>
        <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => camRef.current?.click()}><Camera size={16} aria-hidden /> Take a photo</button>
        <Sheet label={<><ClipboardPaste size={16} aria-hidden /> Paste text</>} title="Paste text" buttonClass="btn btn-secondary" disabled={busy}>
          {(close) => (
            <form className="flex flex-col gap-4" action={(fd) => paste.run({ weddingId, title: str(fd.get("title")), text: str(fd.get("text")) }, (d) => { setRows([{ name: str(fd.get("title")) || "Pasted text", state: "done", note: d.found ? `Filed. We found ${d.found} thing${d.found === 1 ? "" : "s"} for you to check below.` : "Filed. We didn't spot anything to add to your plan." }]); close(); })}>
              <div><label className="label" htmlFor="b-title">What is it?</label><input className="input" id="b-title" name="title" maxLength={120} placeholder="Photographer quote" /></div>
              <div><label className="label" htmlFor="b-text">The text</label><textarea className="input min-h-48" id="b-text" name="text" required minLength={10} maxLength={200000} placeholder="Paste an email, a quote or a contract here." /></div>
              <p className="hint">We look for the business, amounts and due dates. You check everything before it&apos;s saved.</p>
              <FormError error={paste.error} />
              <button className="btn btn-primary" disabled={paste.pending}>{paste.pending ? "Reading…" : "File it"}</button>
            </form>
          )}
        </Sheet>
        <input ref={fileRef} type="file" multiple accept={ACCEPT} className="sr-only" tabIndex={-1} aria-label="Add files" onChange={(e) => add(e.target.files, "upload")} />
        <input ref={camRef} type="file" accept="image/*" capture="environment" className="sr-only" tabIndex={-1} aria-label="Take a photo" onChange={(e) => add(e.target.files, "camera")} />
      </div>
      <p className="mt-3 text-sm text-text-muted">Contracts, quotes, receipts, a guest list spreadsheet. Up to 20 MB each. Only the people planning this wedding can see them.</p>
      {rows.length > 0 && (
        <ul className="mt-3 flex flex-col gap-1 text-sm" aria-live="polite">
          {rows.map((r, i) => (
            <li key={i} className={r.state === "error" ? "text-danger" : "text-text-muted"}><span className="font-medium text-text">{r.name}</span> · {r.note}</li>
          ))}
        </ul>
      )}
    </section>
  );
}

const CONFIDENCE: Record<string, string> = { check: "Please check", low: "Our best guess" };
function Quote({ meta, field }: { meta: FieldMeta; field: string }) {
  const m = meta[field];
  if (!m || (m.confidence === "high" && !m.quote)) return null;
  return (
    <p className="mt-1 text-xs text-text-muted">
      {CONFIDENCE[m.confidence] ? <span className="chip chip-brass mr-1">{CONFIDENCE[m.confidence]}</span> : null}
      {m.quote ? <>From the document: “{m.quote}”</> : null}
    </p>
  );
}

const TARGET: Record<string, string> = { vendor: "Vendor", payment: "Payment", household: "Guests" };

/** One thing we found, with its fields open for fixing. Save runs the normal add; Skip drops it. */
function ReviewItem({ item, cats }: { item: BookItem; cats: Cat[] }) {
  const save = useAction(confirmItem);
  const skip = useAction(discardItems);
  const p = item.proposed;
  const id = item.id.slice(0, 8);
  const busy = save.pending || skip.pending;
  function values(fd: FormData): Record<string, unknown> {
    if (item.target_entity === "vendor") return { name: str(fd.get("name")), categoryKey: str(fd.get("cat")), email: str(fd.get("email")), phone: str(fd.get("phone")), website: str(fd.get("website")) };
    if (item.target_entity === "payment") return { label: str(fd.get("label")), amount: Number(str(fd.get("amount")).replace(/[$,\s]/g, "")), dueOn: str(fd.get("due")) || null, paid: fd.get("paid") === "on" };
    return { name: str(fd.get("name")) };
  }
  return (
    <li className="px-4 py-4">
      <form className="flex flex-col gap-3" action={(fd) => save.run({ id: item.id, values: values(fd) })}>
        <p className="text-xs font-medium uppercase tracking-wide text-text-muted">{TARGET[item.target_entity] ?? "Found"}</p>
        {item.target_entity === "vendor" && (
          <>
            <div><label className="label" htmlFor={`n-${id}`}>Name</label><input className="input" id={`n-${id}`} name="name" required maxLength={200} defaultValue={str(p.name)} /><Quote meta={item.field_meta} field="name" /></div>
            <div><label className="label" htmlFor={`c-${id}`}>What for</label>
              <select className="input" id={`c-${id}`} name="cat" defaultValue={str(p.categoryKey) || "other"}>{cats.map((c) => <option key={c.key} value={c.key}>{c.name}</option>)}</select>
              <Quote meta={item.field_meta} field="categoryKey" />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div><label className="label" htmlFor={`p-${id}`}>Phone</label><input className="input" id={`p-${id}`} name="phone" type="tel" defaultValue={str(p.phone)} /></div>
              <div><label className="label" htmlFor={`e-${id}`}>Email</label><input className="input" id={`e-${id}`} name="email" type="email" defaultValue={str(p.email)} /></div>
            </div>
            <div><label className="label" htmlFor={`w-${id}`}>Website</label><input className="input" id={`w-${id}`} name="website" defaultValue={str(p.website)} /></div>
          </>
        )}
        {item.target_entity === "payment" && (
          <>
            <div className="grid gap-3 sm:grid-cols-3">
              <div><label className="label" htmlFor={`l-${id}`}>What it is</label><input className="input" id={`l-${id}`} name="label" required maxLength={80} defaultValue={str(p.label)} /></div>
              <div><label className="label" htmlFor={`a-${id}`}>Amount</label><input className="input money" id={`a-${id}`} name="amount" required inputMode="decimal" defaultValue={str(p.amount)} /></div>
              <div><label className="label" htmlFor={`d-${id}`}>Due</label><input className="input" id={`d-${id}`} name="due" type="date" defaultValue={str(p.dueOn)} /></div>
            </div>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="paid" defaultChecked={p.paid === true} /> Already paid</label>
            <Quote meta={item.field_meta} field="label" />
            {!p.dueOn ? <p className="text-xs text-text-muted">We didn&apos;t see a due date. Add one if you know it.</p> : null}
          </>
        )}
        {item.target_entity === "household" && (
          <div>
            <label className="label" htmlFor={`n-${id}`}>Who&apos;s invited</label>
            <input className="input" id={`n-${id}`} name="name" required maxLength={200} defaultValue={str(p.name)} />
            {p.address || p.email ? <p className="mt-1 text-xs text-text-muted">{[str(p.email), str(p.address)].filter(Boolean).join(" · ")} stays in the document for now.</p> : null}
          </div>
        )}
        <FormError error={save.error ?? skip.error} />
        <div className="flex gap-2">
          <button className="btn btn-primary btn-sm" disabled={busy}>{save.pending ? "Saving…" : "Save to my plan"}</button>
          <button type="button" className="btn btn-quiet btn-sm" disabled={busy} onClick={() => skip.run({ id: item.id })}>Skip</button>
        </div>
      </form>
    </li>
  );
}

/** Everything found in one document, waiting for a yes. */
export function ReviewGroup({ doc, items, cats }: { doc: BookDoc; items: BookItem[]; cats: Cat[] }) {
  const all = useAction(confirmAll);
  const skip = useAction(discardItems);
  const [note, setNote] = useState<string | null>(null);
  const homes = items.filter((i) => i.target_entity === "household");
  const rest = items.filter((i) => i.target_entity !== "household");
  const [showAll, setShowAll] = useState(false);
  const shown = showAll ? homes : homes.slice(0, 5);
  const busy = all.pending || skip.pending;
  return (
    <section className="card">
      <header className="px-4 pt-3 pb-2">
        <h3 className="h-section">{doc.filename}</h3>
        <p className="text-sm text-text-muted">
          {homes.length ? `${homes.length} household${homes.length === 1 ? "" : "s"}` : ""}{homes.length && rest.length ? " and " : ""}{rest.length ? `${rest.length} detail${rest.length === 1 ? "" : "s"}` : ""} found. Nothing is saved until you say so.
        </p>
      </header>
      <ul className="divide-rows border-t border-border">
        {rest.map((i) => <ReviewItem key={i.id} item={i} cats={cats} />)}
        {shown.map((i) => <ReviewItem key={i.id} item={i} cats={cats} />)}
      </ul>
      {homes.length > 5 && !showAll ? (
        <p className="border-t border-border px-4 py-2 text-sm"><button type="button" className="font-medium text-primary hover:underline" onClick={() => setShowAll(true)}>Show all {homes.length} households</button></p>
      ) : null}
      <footer className="flex flex-wrap items-center gap-2 border-t border-border px-4 py-3">
        <button type="button" className="btn btn-primary btn-sm" disabled={busy} onClick={() => all.run({ documentId: doc.id }, (d) => setNote(d.left ? `Saved ${d.saved}. ${d.left} still need a look.` : null))}>
          {all.pending ? "Saving…" : `Save all ${items.length} as shown`}
        </button>
        <button type="button" className="btn btn-quiet btn-sm" disabled={busy} onClick={() => skip.run({ documentId: doc.id })}>Skip the rest</button>
        {note ? <span className="text-sm text-text-muted" role="status">{note}</span> : null}
        <FormError error={all.error ?? skip.error} />
      </footer>
    </section>
  );
}

function DocIcon({ doc }: { doc: BookDoc }) {
  const I = doc.mime?.startsWith("image/") ? ImageIcon : /csv|sheet/.test(doc.mime ?? "") ? Table2 : FileText;
  return <I size={20} strokeWidth={1.5} className="mt-0.5 shrink-0 text-text-muted" aria-hidden />;
}

/** One filed document: what it is, who it's from, open it, remove it. */
export function DocRow({ doc, vendors, weddingId, waiting, readOnly }: { doc: BookDoc; vendors: Named[]; weddingId: string; waiting: number; readOnly: boolean }) {
  const update = useAction(updateDocument);
  const remove = useAction(removeDocument);
  const open = useAction(documentUrl);
  const status = waiting ? `${waiting} to check above` : doc.saved ? `${doc.saved} saved to your plan` : doc.read ? "Read. Nothing to add" : "Filed. Not read yet";
  const vendor = vendors.find((v) => v.id === doc.vendor_id);
  return (
    <li className="flex gap-3 px-4 py-3">
      <DocIcon doc={doc} />
      <div className="min-w-0 flex-1">
        <p className="truncate font-medium">{doc.filename}</p>
        <p className="text-sm text-text-muted">{[shortDate(doc.created_at.slice(0, 10)), size(doc.size_bytes), status].filter(Boolean).join(" · ")}</p>
        {readOnly ? (
          <p className="mt-1 text-sm text-text-muted">{docTypeName(doc.doc_type)}{vendor ? ` · ${vendor.name}` : ""}</p>
        ) : (
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <select className="input w-auto py-1 text-sm" aria-label="Kind of document" value={doc.doc_type} disabled={update.pending} onChange={(e) => update.run({ id: doc.id, docType: e.target.value })}>
              {DOC_TYPES.map((t) => <option key={t.key} value={t.key}>{t.name}</option>)}
            </select>
            <select className="input w-auto max-w-48 py-1 text-sm" aria-label="Vendor" value={doc.vendor_id ?? ""} disabled={update.pending} onChange={(e) => update.run({ id: doc.id, vendorId: e.target.value || null })}>
              <option value="">No vendor</option>
              {vendors.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
            </select>
          </div>
        )}
        <div className="mt-2 flex flex-wrap items-center gap-3 text-sm">
          {doc.has_file ? <button type="button" className="font-medium text-primary hover:underline" disabled={open.pending} onClick={() => open.run({ id: doc.id }, (d) => window.open(d.url, "_blank", "noopener"))}>{open.pending ? "Opening…" : "Open"}</button> : null}
          {vendor ? <Link className="font-medium text-primary hover:underline" href={`/w/${weddingId}/vendors/${vendor.id}`}>Go to {vendor.name}</Link> : null}
          {!readOnly ? (
            <Sheet label="Remove" title="Remove this document?" buttonClass="text-text-muted hover:underline">
              {(close) => (
                <div className="flex flex-col gap-4">
                  <p>{doc.filename} will be removed from your wedding book. Anything you already saved to your plan from it stays.</p>
                  <FormError error={remove.error} />
                  <div className="flex gap-2">
                    <button type="button" className="btn btn-danger" disabled={remove.pending} onClick={() => remove.run({ id: doc.id }, close)}>{remove.pending ? "Removing…" : "Remove it"}</button>
                    <button type="button" className="btn btn-quiet" onClick={close}>Keep it</button>
                  </div>
                </div>
              )}
            </Sheet>
          ) : null}
        </div>
        <FormError error={update.error ?? open.error} />
      </div>
    </li>
  );
}
