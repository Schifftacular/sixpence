import { RsvpForm, type RsvpGuest } from "@/components/guests/rsvp-form";
import { longDate, shortDate } from "@/lib/dates";
import { When, Where } from "@/components/ui/symbols";

export function RsvpCard({ wedding, household, guests, token, preview }: {
  wedding: { name: string; date: string | null; location: string | null; deadline: string | null; meals: string[] };
  household: string; guests: RsvpGuest[]; token: string; preview?: boolean;
}) {
  return (
    <div className="mx-auto max-w-md">
      <header className="mb-6 text-center">
        <h1 className="font-display text-5xl">{wedding.name}</h1>
        <p className="meta-row mt-3 justify-center text-text-soft">
          {wedding.date ? <When label="Wedding date">{longDate(wedding.date)}</When> : null}
          {wedding.location ? <Where>{wedding.location}</Where> : null}
        </p>
      </header>
      <p className="mb-4 text-center">Dear {household}, will you join us?{wedding.deadline ? ` Please reply by ${shortDate(wedding.deadline)}.` : ""}</p>
      <RsvpForm token={token} guests={guests} meals={wedding.meals} preview={preview} />
    </div>
  );
}
