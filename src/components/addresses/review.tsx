"use client";
import { useState } from "react";
import { acceptAddress, dismissAddress } from "@/actions/addresses";
import { FormError, useAction } from "@/components/ui/sheet";

export type Reply = { id: string; names: string; email: string | null; address: string; note: string | null; household_id: string | null; created_at: string };

/** One guest reply: put it on the matching household, add them as new, or dismiss it. */
export function ReplyCard({ reply, households, readOnly }: { reply: Reply; households: { id: string; name: string; address: string | null }[]; readOnly: boolean }) {
  const accept = useAction(acceptAddress);
  const dismiss = useAction(dismissAddress);
  const [target, setTarget] = useState<string>(reply.household_id ?? "");
  const current = households.find((h) => h.id === target);
  return (
    <li className="card card-pad flex flex-col gap-3">
      <div>
        <p className="font-medium">{reply.names}</p>
        <p className="whitespace-pre-line text-sm">{reply.address}</p>
        {reply.email && <p className="text-sm text-text-muted">{reply.email}</p>}
        {reply.note && <p className="mt-1 text-sm italic text-text-muted">&ldquo;{reply.note}&rdquo;</p>}
      </div>
      {!readOnly && (
        <>
          <label className="text-sm"><span className="label">Who is this?</span>
            <select className="input" value={target} onChange={(e) => setTarget(e.target.value)}>
              <option value="">Not on our list yet: add them</option>
              {households.map((h) => <option key={h.id} value={h.id}>{h.name}{h.id === reply.household_id ? " (best match)" : ""}</option>)}
            </select>
          </label>
          {current?.address && current.address !== reply.address && <p className="hint">This replaces the address you have now: {current.address.replace(/\n/g, ", ")}</p>}
          <div className="flex gap-2">
            <button className="btn btn-primary btn-sm" disabled={accept.pending} onClick={() => accept.run({ replyId: reply.id, householdId: target || null })}>{target ? "Use this address" : "Add to guest list"}</button>
            <button className="btn btn-quiet btn-sm" disabled={dismiss.pending} onClick={() => dismiss.run({ replyId: reply.id })}>Dismiss</button>
          </div>
          <FormError error={accept.error ?? dismiss.error} />
        </>
      )}
    </li>
  );
}
