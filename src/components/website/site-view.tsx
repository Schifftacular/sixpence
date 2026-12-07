import { CalendarDays, ExternalLink, Gift, HelpCircle, Hotel as HotelIcon, MapPin } from "lucide-react";
import { countdown, longDate } from "@/lib/dates";
import { fundLinks, type SiteContent, type SiteWedding } from "@/lib/website/types";
import { SiteRsvp } from "./site-rsvp";

/**
 * The guest-facing wedding website. The same component renders the public page (/site/[slug]) and the
 * couple's preview, so what they see is what guests get. Plain sections, big type, works on a phone.
 */
export function SiteView({ wedding, content, slug, today, preview, rsvpOpen }: {
  wedding: SiteWedding; content: SiteContent; slug: string; today: string; preview?: boolean; rsvpOpen: boolean;
}) {
  const colors = wedding.palette?.colors?.slice(0, 5) ?? [];
  const accent = colors[0];
  const when = wedding.date ? longDate(wedding.date) : wedding.dateFlex ?? "";
  const sections = [
    content.schedule.length && { id: "schedule", label: "Schedule" },
    (content.travelNote || content.hotels.length) && { id: "travel", label: "Travel" },
    (content.registries.length || content.funds.length) && { id: "registry", label: "Registry" },
    content.faq.length && { id: "faq", label: "Q&A" },
    { id: "rsvp", label: "RSVP" },
  ].filter(Boolean) as { id: string; label: string }[];

  return (
    <div className="mx-auto max-w-2xl" style={accent ? ({ "--site-accent": accent } as React.CSSProperties) : undefined}>
      <header className="py-10 text-center">
        {colors.length > 0 && (
          <div className="mx-auto mb-6 flex w-40 overflow-hidden rounded-pill" aria-hidden>
            {colors.map((c) => <span key={c} className="h-2 flex-1" style={{ background: c }} />)}
          </div>
        )}
        <p className="eyebrow">{content.headline || "We're getting married"}</p>
        <h1 className="mt-2 font-display text-5xl leading-tight sm:text-6xl">{wedding.name}</h1>
        <p className="mt-3 text-lg text-text-muted">{[when, wedding.location].filter(Boolean).join(" · ")}</p>
        {wedding.date && <p className="mt-2 text-sm font-medium" style={{ color: accent ? "var(--site-accent)" : undefined }}>{countdown(wedding.date, today)}</p>}
        <nav aria-label="On this page" className="mt-6 flex flex-wrap justify-center gap-2">
          {sections.map((s) => <a key={s.id} href={`#${s.id}`} className="chip chip-toggle">{s.label}</a>)}
        </nav>
      </header>

      {content.story && (
        <section className="mb-10 text-center">
          <p className="mx-auto max-w-prose whitespace-pre-line text-lg leading-relaxed">{content.story}</p>
        </section>
      )}

      {content.schedule.length > 0 && (
        <Section id="schedule" icon={<CalendarDays size={18} />} title="Schedule">
          <ol className="card divide-rows">
            {content.schedule.map((s, i) => (
              <li key={i} className="px-5 py-4">
                <p className="font-display text-xl">{s.title}</p>
                {(s.when || s.place) && <p className="text-text-muted">{[s.when, s.place].filter(Boolean).join(" · ")}</p>}
                {s.note && <p className="mt-1 text-sm">{s.note}</p>}
              </li>
            ))}
          </ol>
        </Section>
      )}

      {(content.travelNote || content.hotels.length > 0) && (
        <Section id="travel" icon={<MapPin size={18} />} title="Travel and places to stay">
          {content.travelNote && <p className="mb-4 whitespace-pre-line">{content.travelNote}</p>}
          <ul className="flex flex-col gap-3">
            {content.hotels.map((h, i) => (
              <li key={i} className="card card-pad">
                <p className="flex items-center gap-2 font-medium"><HotelIcon size={16} aria-hidden /> {h.name}</p>
                {(h.code || h.bookBy) && <p className="mt-1 text-sm">{h.code && <>Group code <span className="font-mono font-semibold">{h.code}</span></>}{h.code && h.bookBy ? " · " : ""}{h.bookBy && <>Book by {h.bookBy}</>}</p>}
                {h.note && <p className="mt-1 text-sm text-text-muted">{h.note}</p>}
                {h.url && <a href={h.url} target="_blank" rel="noopener noreferrer nofollow" className="mt-2 inline-flex items-center gap-1 text-sm text-primary hover:underline">Book a room <ExternalLink size={14} aria-hidden /></a>}
              </li>
            ))}
          </ul>
        </Section>
      )}

      {(content.registries.length > 0 || content.funds.length > 0) && (
        <Section id="registry" icon={<Gift size={18} />} title="Registry">
          <p className="mb-4 text-text-muted">Your being there is the real gift. If you&apos;d like to give something, here&apos;s what we&apos;d love.</p>
          {content.registries.length > 0 && (
            <ul className="mb-4 flex flex-wrap gap-2">
              {content.registries.map((r, i) => (
                <li key={i}><a href={r.url} target="_blank" rel="noopener noreferrer nofollow" className="btn btn-secondary btn-sm">{r.store} <ExternalLink size={14} aria-hidden /></a></li>
              ))}
            </ul>
          )}
          <ul className="grid gap-3 sm:grid-cols-2">
            {content.funds.map((f, i) => {
              const links = fundLinks(f);
              return (
                <li key={i} className="card card-pad flex flex-col gap-2">
                  <p className="font-display text-xl">{f.title}</p>
                  {f.note && <p className="text-sm">{f.note}</p>}
                  {f.goal ? <p className="text-sm text-text-muted">Goal: <span className="money">${f.goal.toLocaleString("en-US")}</span></p> : null}
                  <div className="mt-auto flex flex-wrap gap-2 pt-1">
                    {links.length === 0 && <span className="text-sm text-text-muted">Ask the couple how to give.</span>}
                    {links.map((l) => l.href
                      ? <a key={l.label} href={l.href} target="_blank" rel="noopener noreferrer nofollow" className="btn btn-secondary btn-sm">{l.label} {l.text}</a>
                      : <span key={l.label} className="chip">{l.label}: {l.text}</span>)}
                  </div>
                </li>
              );
            })}
          </ul>
          {content.funds.length > 0 && <p className="mt-3 text-xs text-text-muted">Gifts go straight to the couple. No fees are taken.</p>}
        </Section>
      )}

      {content.faq.length > 0 && (
        <Section id="faq" icon={<HelpCircle size={18} />} title="Questions and answers">
          <div className="card divide-rows">
            {content.faq.map((f, i) => (
              <details key={i} className="group px-5 py-3" open={i === 0}>
                <summary className="cursor-pointer font-medium">{f.q}</summary>
                <p className="mt-2 whitespace-pre-line text-text-muted">{f.a}</p>
              </details>
            ))}
          </div>
        </Section>
      )}

      <Section id="rsvp" title="RSVP">
        <SiteRsvp slug={slug} open={rsvpOpen} preview={preview} deadline={wedding.rsvpDeadline} />
      </Section>
    </div>
  );
}

function Section({ id, title, icon, children }: { id: string; title: string; icon?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section id={id} className="mb-12 scroll-mt-6">
      <h2 className="mb-4 flex items-center justify-center gap-2 text-center font-display text-3xl">{icon && <span className="text-text-muted" aria-hidden>{icon}</span>}{title}</h2>
      {children}
    </section>
  );
}
