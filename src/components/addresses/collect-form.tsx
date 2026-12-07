"use client";
import { useState } from "react";
import { submitAddress } from "@/actions/addresses";
import { FormError, useAction } from "@/components/ui/sheet";

/** Guest-side form: names, mailing address, optional email. */
export function CollectForm({ slug }: { slug: string }) {
  const { run, pending, error } = useAction(submitAddress);
  const [done, setDone] = useState(false);
  if (done) return <div className="card card-pad text-center"><p className="font-display text-2xl">Thank you!</p><p className="mt-1 text-text-muted">Your address is on its way to the couple. Keep an eye on your mailbox.</p></div>;
  return (
    <form className="card card-pad flex flex-col gap-3" action={(fd) => run({
      slug, names: fd.get("names"), email: fd.get("email") ?? "", address: fd.get("address"), note: fd.get("note") ?? "", website: fd.get("website") ?? "",
    }, () => setDone(true))}>
      <label className="text-sm"><span className="label">Your names, as you&apos;d like them on the envelope</span><input name="names" className="input" required maxLength={200} placeholder="Ana & Luis Pérez" autoComplete="name" /></label>
      <label className="text-sm"><span className="label">Mailing address</span><textarea name="address" className="input" rows={3} required maxLength={500} autoComplete="street-address" /></label>
      <label className="text-sm"><span className="label">Email (optional)</span><input name="email" type="email" className="input" maxLength={200} autoComplete="email" /></label>
      <label className="text-sm"><span className="label">Anything else? (optional)</span><input name="note" className="input" maxLength={500} placeholder="New address from June" /></label>
      {/* Bots fill every field; people never see this one. */}
      <input name="website" tabIndex={-1} autoComplete="off" aria-hidden className="absolute -left-[9999px] h-0 w-0 opacity-0" />
      <FormError error={error} />
      <button className="btn btn-primary" disabled={pending}>{pending ? "Sending…" : "Send my address"}</button>
      <p className="hint">Only the couple sees this. It isn&apos;t shared or used for anything else.</p>
    </form>
  );
}
