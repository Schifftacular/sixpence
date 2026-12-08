"use client";
import { BookOpen, CalendarHeart, CalendarPlus, CircleDollarSign, Globe, Heart, House, Lightbulb, LifeBuoy, ListChecks, LogOut, MapPin, Plus, Ruler, Settings, Sparkles, Store, UserPlus, Users, type LucideIcon } from "lucide-react";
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

// The header on phones and tablets: Home (the logo), Plan and Explore as words, the money line, + and your avatar.
// Under Plan or Explore, a row of tabs. No hamburger: three places fit across the top.
// From 1024px the same cloth turns into the book's spine down the left side (AppSpine) and this header hides.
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
    <header className="sticky top-0 z-20 lg:hidden">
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
const PLACE_ICONS: Record<string, LucideIcon> = { home: House, budget: CircleDollarSign, contribution: Heart };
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
function AddSheet({ base, buttonClass, label }: { base: string; buttonClass?: string; label?: React.ReactNode }) {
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
      buttonClass={buttonClass ?? "inline-grid size-9 place-items-center rounded-full bg-on-cloth text-[#24379A] shadow-[0_2px_5px_rgb(0_0_0/0.3)] transition hover:bg-white active:translate-y-px"}
      label={label ?? <Plus size={18} strokeWidth={2.5} aria-hidden />}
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

function AccountMenu({ links, initial, partnerDot, signedIn, spine = false, name }: { links: NavLink[]; initial: string; partnerDot: boolean; signedIn: boolean; spine?: boolean; name?: string }) {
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
        className={spine
          ? "flex w-full items-center gap-2.5 rounded-pill p-1 pr-3 text-left text-[0.9375rem] font-semibold text-on-cloth-muted transition hover:bg-white/10 hover:text-on-cloth aria-expanded:bg-white/10"
          : "relative flex size-9 items-center justify-center rounded-full border-[1.5px] border-on-cloth text-sm font-bold text-on-cloth transition hover:bg-white/15"}>
        {spine ? (
          <>
            <span className="relative flex size-8 shrink-0 items-center justify-center rounded-full border-[1.5px] border-on-cloth text-sm font-bold text-on-cloth">
              {initial}
              {partnerDot ? <span className="absolute -right-0.5 -top-0.5 size-2.5 rounded-full border-2 border-cloth bg-accent" aria-label="New from your partner" /> : null}
            </span>
            <span className="min-w-0 flex-1 truncate">{name ?? "You"}</span>
          </>
        ) : (
          <>
            {initial}
            {partnerDot ? <span className="absolute -right-0.5 -top-0.5 size-2.5 rounded-full border-2 border-cloth bg-accent" aria-label="New from your partner" /> : null}
          </>
        )}
      </button>
      {open ? (
        <div className={`absolute w-60 rounded-md border border-border bg-surface p-1.5 text-text shadow-float ${spine ? "bottom-12 left-0" : "right-0 top-11"}`} role="menu">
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

type SpineProps = Props & { accountName: string };

/**
 * From 1024px: the cloth band becomes the spine of the book, down the left edge. Everything the band and its tab row
 * carried is here at once (Home, every Plan and Explore section, the money tag, + and you), so a wide screen
 * never needs a second row of tabs. A running stitch follows the spine's edge, as it follows the band's.
 */
export function AppSpine({ nav, base, weddingName, initial, stillFlexible, budgetHref, canAdd, partnerDot, signedIn, accountName }: SpineProps) {
  const pathname = usePathname();
  const place = activeKey(nav.places, pathname);
  const planTab = place === "plan" ? activeKey(nav.plan, pathname) : undefined;
  const exploreTab = place === "explore" ? activeKey(nav.explore, pathname) : undefined;
  const home = nav.places.find((p) => p.key === "home");
  return (
    <aside aria-label="Sixpence" className="cloth sticky top-0 z-20 hidden h-dvh w-60 shrink-0 flex-col shadow-[2px_0_6px_rgb(30_36_48/0.22)] lg:flex">
      <div className="flex items-center gap-2 px-5 pb-4 pt-5">
        <Link href={base} aria-label={`Home: ${weddingName}`} className="block rounded-sm leading-none">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/sixpence-horizontal-reversed.svg" alt="" className="h-8 w-auto" />
        </Link>
      </div>
      {stillFlexible ? (
        <div className="px-5 pb-4">
          <Link href={budgetHref} aria-label={stillFlexible.label}
            className={`tag-lg ${stillFlexible.over ? "" : "tag-flexible"} -rotate-1 leading-tight transition hover:rotate-0`}>
            <span className="block text-[0.625rem] uppercase tracking-[0.08em]">{stillFlexible.over ? "Over plan" : "Still flexible"}</span>
            <span className="block text-lg font-bold">{stillFlexible.amount}</span>
          </Link>
        </div>
      ) : null}
      <nav aria-label="Main" className="min-h-0 flex-1 overflow-y-auto px-3 pb-4 [scrollbar-width:thin] [scrollbar-color:rgb(244_237_223/0.3)_transparent]">
        <ul className="flex flex-col gap-0.5">
          {home ? <SpineLink link={{ ...home, label: "Home" }} icon={House} active={place === "home"} /> : null}
          {nav.places.filter((p) => p.key !== "home" && p.key !== "plan" && p.key !== "explore").map((p) => (
            <SpineLink key={p.key} link={p} icon={PLACE_ICONS[p.key]} active={place === p.key} />
          ))}
        </ul>
        {nav.plan.length ? <SpineGroup title="Plan" links={nav.plan} icons={PLAN_ICONS} active={planTab} /> : null}
        {nav.explore.length ? <SpineGroup title="Explore" links={nav.explore} icons={EXPLORE_ICONS} active={exploreTab} /> : null}
      </nav>
      <div className="relative flex flex-col gap-2 px-3 pb-4 pt-3">
        <span aria-hidden className="pointer-events-none absolute inset-x-3 top-0 border-t-2 border-dashed border-[rgb(244_237_223/0.3)]" />
        {canAdd ? (
          <AddSheet base={base}
            buttonClass="flex w-full items-center gap-2.5 rounded-pill bg-on-cloth p-1 pr-3 text-[0.9375rem] font-semibold text-[#24379A] shadow-[0_2px_5px_rgb(0_0_0/0.3)] transition hover:bg-white active:translate-y-px"
            label={<><span className="grid size-8 place-items-center"><Plus size={18} strokeWidth={2.5} aria-hidden /></span>Add</>} />
        ) : null}
        <AccountMenu links={nav.account} initial={initial} partnerDot={partnerDot} signedIn={signedIn} spine name={accountName} />
      </div>
      {/* the running stitch along the spine's edge */}
      <span aria-hidden className="pointer-events-none absolute inset-y-0 right-[3px] border-r-2 border-dashed border-[rgb(244_237_223/0.4)]" />
    </aside>
  );
}

function SpineGroup({ title, links, icons, active }: { title: string; links: NavLink[]; icons: Record<string, LucideIcon>; active?: string }) {
  return (
    <section className="mt-5">
      <h2 className="h-section px-3 pb-1.5 text-on-cloth">{title}</h2>
      <ul className="flex flex-col gap-0.5">
        {links.map((l) => <SpineLink key={l.key} link={l} icon={icons[l.key]} active={active === l.key} />)}
      </ul>
    </section>
  );
}

function SpineLink({ link, icon: Icon, active }: { link: NavLink; icon?: LucideIcon; active: boolean }) {
  return (
    <li>
      <Link href={link.href} aria-current={active ? "page" : undefined}
        className="group flex items-center gap-2.5 rounded-pill px-3 py-[0.4375rem] text-[0.9375rem] font-medium text-on-cloth-muted transition hover:bg-white/10 hover:text-on-cloth aria-[current=page]:bg-on-cloth aria-[current=page]:font-semibold aria-[current=page]:text-[#1E2430]">
        {Icon ? <Icon size={17} strokeWidth={1.75} aria-hidden className="shrink-0 opacity-90 group-aria-[current=page]:text-primary group-aria-[current=page]:opacity-100" /> : null}
        <span className="truncate">{link.label}</span>
      </Link>
    </li>
  );
}
