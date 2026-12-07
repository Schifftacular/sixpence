"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { findRsvp } from "@/actions/website";
import { FormError, useAction } from "@/components/ui/sheet";
import { shortDate } from "@/lib/dates";

/** "Find your invitation": first and last name, then on to the household's own RSVP page. */
export function SiteRsvp({ slug, open, preview, deadline }: { slug: string; open: boolean; preview?: boolean; deadline: string | null }) {
  const { run, pending, error, setError } = useAction(findRsvp);
  const router = useRouter();
  const [found, setFound] = useState<{ name: string; token: string }[] | null>(null);
  if (!open && !preview) return <p className="text-center text-text-muted">Online RSVPs aren&apos;t open yet.</p>;
  return (
    <div className="card card-pad mx-auto max-w-md">
      <p className="mb-3 text-center">Find your invitation{deadline ? ` and reply by ${shortDate(deadline)}` : ""}.</p>
      <form className="flex flex-col gap-3" action={(fd) => {
        if (preview) { setError("This is a preview. Guests will land on their own RSVP page here."); return; }
        run({ slug, first: fd.get("first"), last: fd.get("last") }, (r) => r.length === 1 ? router.push(`/rsvp/${r[0].token}`) : setFound(r));
      }}>
        <div className="grid grid-cols-2 gap-2">
          <div><label className="label" htmlFor="rf">First name</label><input id="rf" name="first" className="input" autoComplete="given-name" required maxLength={60} /></div>
          <div><label className="label" htmlFor="rl">Last name</label><input id="rl" name="last" className="input" autoComplete="family-name" required maxLength={60} /></div>
        </div>
        <FormError error={error} />
        <button className="btn btn-primary" disabled={pending}>{pending ? "Looking…" : "Find my invitation"}</button>
      </form>
      {found && found.length > 1 && (
        <div className="mt-4">
          <p className="mb-2 text-sm">A few invitations match. Which one is yours?</p>
          <ul className="flex flex-col gap-2">{found.map((f) => <li key={f.token}><a className="btn btn-secondary btn-block" href={`/rsvp/${f.token}`}>{f.name}</a></li>)}</ul>
        </div>
      )}
    </div>
  );
}
