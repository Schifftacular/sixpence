"use client";
import { BookOpen, CalendarPlus, CircleDollarSign, Heart, Store, UserPlus } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Sheet } from "@/components/ui/sheet";
import { resetAnalytics } from "@/lib/analytics/client";
import { createClient } from "@/lib/supabase/client";
import { activeKey, type Nav, type NavLink } from "@/lib/nav";

type Props = {
  nav: Nav;
  base: string;
  weddingName: string;
  initial: string;
  stillFlexible: { label: string; amount: string; over: boolean } | null;
  budgetHref: string;
  canAdd: boolean;
  partnerDot: boolean;
  signedIn: boolean;
};

// The header on every screen: Home (the logo), Plan and Explore as words, the money line, + and your avatar.
// Under Plan or Explore, a row of tabs. No hamburger: three places fit across the top.
export function AppMenu({ nav, base, weddingName, initial, stillFlexible, budgetHref, canAdd, partnerDot, signedIn }: Props) {
  const pathname = usePathname();
  const place = activeKey(nav.places, pathname);
  const tabs = place === "plan" ? nav.plan : place === "explore" ? nav.explore : [];
  const tab = activeKey(tabs, pathname);
  const tabRow = useRef<HTMLUListElement>(null);
  // On a phone the tab row scrolls: keep the current tab in view.
  useEffect(() => {
    tabRow.current?.querySelector<HTMLElement>('[aria-current="page"]')?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [tab]);

  return (
    <header className="sticky top-0 z-20 border-b border-border bg-bg/95 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-5xl items-center gap-1 px-3 sm:gap-2 sm:px-6">
        <Link href={base} aria-label={`Home: ${weddingName}`} aria-current={place === "home" ? "page" : undefined}
          className="mr-1 flex items-center gap-2 rounded-sm p-1.5 hover:bg-primary-soft aria-[current=page]:bg-primary-soft">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/sixpence-symbol.svg" alt="" width={26} height={26} className="size-[26px]" />
          <span className="hidden font-display text-lg text-text sm:inline">Home</span>
        </Link>
        {nav.places.filter((p) => p.key !== "home").map((p) => <PlaceLink key={p.key} link={p} active={place === p.key} />)}
        <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
          {stillFlexible ? (
            <Link href={budgetHref} className="flex flex-col items-end rounded-sm px-2 py-1 leading-tight hover:bg-primary-soft" aria-label={stillFlexible.label}>
              <span className="text-[0.6875rem] text-text-muted">{stillFlexible.over ? "Over plan" : "Still flexible"}</span>
              <span className={`money text-sm font-medium ${stillFlexible.over ? "text-over-plan" : "text-text"}`}>{stillFlexible.amount}</span>
            </Link>
          ) : null}
          {canAdd ? <AddSheet base={base} /> : null}
          <AccountMenu links={nav.account} initial={initial} partnerDot={partnerDot} signedIn={signedIn} />
        </div>
      </div>
      {tabs.length ? (
        <nav aria-label={place === "plan" ? "Plan" : "Explore"} className="mx-auto max-w-5xl">
          <ul ref={tabRow} className="-mb-px flex gap-1 overflow-x-auto px-3 sm:px-6 [scrollbar-width:none]">
            {tabs.map((t) => (
              <li key={t.key} className="shrink-0">
                <Link href={t.href} aria-current={tab === t.key ? "page" : undefined}
                  className="block border-b-2 border-transparent px-2.5 py-2.5 text-sm text-text-muted transition hover:text-text aria-[current=page]:border-primary aria-[current=page]:font-medium aria-[current=page]:text-text">
                  {t.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      ) : null}
    </header>
  );
}

function PlaceLink({ link, active }: { link: NavLink; active: boolean }) {
  return (
    <Link href={link.href} aria-current={active ? "page" : undefined}
      className="rounded-pill px-3 py-1.5 text-[0.95rem] font-medium text-text-muted transition hover:bg-primary-soft hover:text-text aria-[current=page]:bg-text aria-[current=page]:text-bg">
      {link.label}
    </Link>
  );
}

/** One + for everything you might add. A sheet, not a page. */
function AddSheet({ base }: { base: string }) {
  const items = [
    { href: `${base}/plan?add=task`, icon: CalendarPlus, title: "A to-do", sub: "Something to remember" },
    { href: `${base}/guests`, icon: UserPlus, title: "Guests", sub: "Type a household or paste a list" },
    { href: `${base}/vendors`, icon: Store, title: "A vendor", sub: "Someone you're considering" },
    { href: `${base}/budget#coming-up`, icon: CircleDollarSign, title: "Money", sub: "A payment, who's paying, or a category" },
    { href: `${base}/explore/saved`, icon: Heart, title: "An idea", sub: "A link, a note or a photo" },
    { href: `${base}/book`, icon: BookOpen, title: "From our wedding book", sub: "Contracts, receipts, a binder page" },
  ];
  return (
    <Sheet
      title="Add"
      ariaLabel="Add something"
      buttonClass="inline-flex size-9 items-center justify-center rounded-full bg-primary text-on-primary shadow-float transition hover:opacity-90"
      label={
        <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
          <path d="M8 3v10M3 8h10" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      }
    >
      {(close) => (
        <ul className="grid gap-2 sm:grid-cols-2">
          {items.map((i) => (
            <li key={i.title}>
              <Link href={i.href} onClick={close} className="card card-pad card-link flex items-center gap-3">
                <i.icon size={22} className="shrink-0 text-primary" strokeWidth={1.75} aria-hidden />
                <span><span className="block font-medium">{i.title}</span><span className="text-sm text-text-muted">{i.sub}</span></span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Sheet>
  );
}

function AccountMenu({ links, initial, partnerDot, signedIn }: { links: NavLink[]; initial: string; partnerDot: boolean; signedIn: boolean }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const router = useRouter();
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    const onDown = (e: PointerEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onDown);
    return () => { window.removeEventListener("keydown", onKey); window.removeEventListener("pointerdown", onDown); };
  }, [open]);
  return (
    <div ref={ref} className="relative">
      <button type="button" aria-label="Your account" aria-expanded={open} onClick={() => setOpen((o) => !o)}
        className="relative flex size-9 items-center justify-center rounded-full border border-border bg-surface text-sm font-semibold text-text hover:bg-primary-soft">
        {initial}
        {partnerDot ? <span className="absolute -right-0.5 -top-0.5 size-2.5 rounded-full border-2 border-bg bg-accent" aria-label="New from your partner" /> : null}
      </button>
      {open ? (
        <div className="absolute right-0 top-11 w-56 rounded-[var(--radius-md)] border border-border bg-surface p-1.5 shadow-float" role="menu">
          {links.map((l) => (
            <Link key={l.key} href={l.href} role="menuitem" onClick={() => setOpen(false)} className="flex items-center justify-between rounded-sm px-3 py-2 text-sm text-text hover:bg-primary-soft">
              {l.label}
              {l.key === "people" && partnerDot ? <span className="size-2 rounded-full bg-accent" aria-hidden /> : null}
            </Link>
          ))}
          {signedIn ? (
            <button type="button" role="menuitem" className="w-full rounded-sm px-3 py-2 text-left text-sm text-text-muted hover:bg-primary-soft"
              onClick={async () => { await createClient().auth.signOut(); resetAnalytics(); router.replace("/"); router.refresh(); }}>
              Sign out
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
