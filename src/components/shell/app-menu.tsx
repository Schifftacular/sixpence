"use client";
import { BookOpen, CalendarHeart, CalendarPlus, CircleDollarSign, Globe, Heart, Lightbulb, LifeBuoy, ListChecks, LogOut, MapPin, Plus, Ruler, Settings, Sparkles, Store, UserPlus, Users, type LucideIcon } from "lucide-react";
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

  const icons = place === "plan" ? PLAN_ICONS : EXPLORE_ICONS;

  return (
    <header className="sticky top-0 z-20">
      {/* The cloth band: Home (the charm), Plan, Explore, the money tag, + and you. */}
      <div className="cloth relative shadow-[0_2px_6px_rgb(30_36_48/0.22)]">
        <div className="mx-auto flex h-14 max-w-5xl items-center gap-1 px-3 sm:gap-2 sm:px-6">
          <Link href={base} aria-label={`Home: ${weddingName}`} aria-current={place === "home" ? "page" : undefined}
            className="mr-1 flex items-center gap-2 rounded-pill p-1.5 pr-2 transition hover:bg-white/10 aria-[current=page]:bg-white/15 sm:pr-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand/sixpence-symbol-reversed.svg" alt="" width={28} height={28} className="size-7" />
            <span className="hidden text-[0.95rem] font-semibold sm:inline">Home</span>
          </Link>
          {nav.places.filter((p) => p.key !== "home").map((p) => <PlaceLink key={p.key} link={p} active={place === p.key} />)}
          <div className="ml-auto flex items-center gap-2">
            {stillFlexible ? (
              <Link href={budgetHref} aria-label={stillFlexible.label} title={stillFlexible.label}
                className={`tag-lg ${stillFlexible.over ? "" : "tag-flexible"} !py-1 !pl-6 !pr-2.5 text-right leading-tight transition hover:-rotate-2`}>
                <span className="block text-[0.625rem] uppercase tracking-[0.06em]">{stillFlexible.over ? "Over plan" : "Flexible"}</span>
                <span className="block text-sm font-bold">{stillFlexible.amount}</span>
              </Link>
            ) : null}
            {canAdd ? <AddSheet base={base} /> : null}
            <AccountMenu links={nav.account} initial={initial} partnerDot={partnerDot} signedIn={signedIn} />
          </div>
        </div>
        {/* a running stitch along the band's lower edge */}
        <span aria-hidden className="pointer-events-none absolute inset-x-0 bottom-[3px] border-b-2 border-dashed border-[rgb(244_237_223/0.4)]" />
      </div>
      {tabs.length ? (
        <nav aria-label={place === "plan" ? "Plan" : "Explore"} className="relative border-b border-border bg-bg-deep/95 backdrop-blur after:pointer-events-none after:absolute after:inset-y-0 after:right-0 after:w-10 after:bg-gradient-to-l after:from-[var(--bg-deep)] after:to-transparent sm:after:hidden">
          <ul ref={tabRow} className="mx-auto flex max-w-5xl gap-1 overflow-x-auto px-2 pr-8 sm:px-5 [scrollbar-width:none]">
            {tabs.map((t) => {
              const Icon = icons[t.key];
              return (
                <li key={t.key} className="shrink-0">
                  <Link href={t.href} aria-current={tab === t.key ? "page" : undefined}
                    className="group flex items-center gap-1.5 border-b-[3px] border-transparent px-2.5 pb-2 pt-2.5 text-sm font-medium text-text-muted transition hover:text-text aria-[current=page]:border-primary aria-[current=page]:font-semibold aria-[current=page]:text-text">
                    {Icon ? <Icon size={16} strokeWidth={1.75} aria-hidden className="group-aria-[current=page]:text-primary" /> : null}
                    {t.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      ) : null}
    </header>
  );
}

const PLAN_ICONS: Record<string, LucideIcon> = { todo: ListChecks, budget: CircleDollarSign, guests: Users, vendors: Store, day: CalendarHeart, book: BookOpen, website: Globe };
const EXPLORE_ICONS: Record<string, LucideIcon> = { "for-you": Sparkles, ideas: Lightbulb, vendors: MapPin, tools: Ruler, saved: Heart };
const ACCOUNT_ICONS: Record<string, LucideIcon> = { people: Users, settings: Settings, help: LifeBuoy };

function PlaceLink({ link, active }: { link: NavLink; active: boolean }) {
  return (
    <Link href={link.href} aria-current={active ? "page" : undefined}
      className="rounded-pill px-3 py-1.5 text-[0.95rem] font-semibold text-on-cloth-muted transition hover:bg-white/10 hover:text-on-cloth aria-[current=page]:bg-on-cloth aria-[current=page]:text-[#1E2430]">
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
      buttonClass="inline-grid size-9 place-items-center rounded-full bg-on-cloth text-[#24379A] shadow-[0_2px_5px_rgb(0_0_0/0.3)] transition hover:bg-white active:translate-y-px"
      label={<Plus size={18} strokeWidth={2.5} aria-hidden />}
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
        className="relative flex size-9 items-center justify-center rounded-full border-[1.5px] border-on-cloth text-sm font-bold text-on-cloth transition hover:bg-white/15">
        {initial}
        {partnerDot ? <span className="absolute -right-0.5 -top-0.5 size-2.5 rounded-full border-2 border-cloth bg-accent" aria-label="New from your partner" /> : null}
      </button>
      {open ? (
        <div className="absolute right-0 top-11 w-60 rounded-md border border-border bg-surface p-1.5 text-text shadow-float" role="menu">
          {links.map((l) => (
            <Link key={l.key} href={l.href} role="menuitem" onClick={() => setOpen(false)} className="flex items-center gap-2.5 rounded-sm px-3 py-2 text-sm text-text hover:bg-primary-soft">
              <MenuIcon k={l.key} />
              <span className="flex-1">{l.label}</span>
              {l.key === "people" && partnerDot ? <span className="size-2 rounded-full bg-accent" aria-hidden /> : null}
            </Link>
          ))}
          {signedIn ? (
            <button type="button" role="menuitem" className="flex w-full items-center gap-2.5 rounded-sm px-3 py-2 text-left text-sm text-text-muted hover:bg-primary-soft"
              onClick={async () => { await createClient().auth.signOut(); resetAnalytics(); router.replace("/"); router.refresh(); }}>
              <LogOut size={16} strokeWidth={1.75} aria-hidden />
              Sign out
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function MenuIcon({ k }: { k: string }) {
  const Icon = ACCOUNT_ICONS[k];
  return Icon ? <Icon size={16} strokeWidth={1.75} aria-hidden className="text-text-muted" /> : null;
}
