import Link from "next/link";
import { Suspense } from "react";
import { AnalyticsIdentify } from "@/components/analytics/identify";
import { HeartsProvider } from "@/components/hearts/hearts";
import { AppMenu, AppSpine } from "@/components/shell/app-menu";
import { loadHearts, type HeartsData } from "@/lib/hearts-server";
import { formatMoney } from "@/lib/money";
import { navFor } from "@/lib/nav";
import { todayIso } from "@/lib/today";
import { loadWedding } from "@/lib/wedding";

// The app shell for one wedding. Phones and tablets: Home, Plan and Explore across the top band, the "Still flexible"
// tag, + and the avatar menu, with a tab row under Plan or Explore. From 1024px: the band becomes a spine down the left
// edge carrying every section at once, and the page beside it widens so screens can lay out in columns.
// Everything personal sits inside Suspense so the route keeps a static shell (cacheComponents).
export default function WeddingLayout({ children, params }: LayoutProps<"/w/[weddingId]">) {
  return (
    <div className="book-ground flex min-h-dvh flex-1 flex-col">
      <Suspense fallback={<ShellFallback />}>
        <Shell params={params}>{children}</Shell>
      </Suspense>
    </div>
  );
}

function ShellFallback() {
  return (
    <div className="flex flex-1 items-center justify-center text-sm text-text-muted" aria-busy="true">
      Opening your plan…
    </div>
  );
}

async function Shell({ params, children }: { params: Promise<{ weddingId: string }>; children: React.ReactNode }) {
  const { weddingId } = await params;
  const ctx = await loadWedding(weddingId);
  const base = `/w/${weddingId}`;
  const nav = navFor({ weddingId, role: ctx.role, weddingDate: ctx.wedding.date, today: todayIso() });
  const flex = ctx.money
    ? ctx.money.stillFlexible >= 0
      ? { label: `Still flexible ${formatMoney(ctx.money.stillFlexible)}`, amount: formatMoney(ctx.money.stillFlexible), over: false }
      : { label: `${formatMoney(-ctx.money.stillFlexible)} over plan`, amount: formatMoney(-ctx.money.stillFlexible), over: true }
    : null;
  const hearts: HeartsData = ctx.readOnly || !ctx.userId ? { me: null, partners: [], items: [] } : await loadHearts(weddingId, ctx.userId);
  const initial = (ctx.displayName ?? ctx.wedding.name ?? "S").trim().charAt(0).toUpperCase() || "S";

  const menu = {
    nav,
    base,
    weddingName: ctx.wedding.name,
    initial,
    stillFlexible: flex,
    budgetHref: `${base}/budget`,
    canAdd: !ctx.readOnly,
    partnerDot: ctx.partnerDot,
    signedIn: !!ctx.userId,
  };

  return (
    <HeartsProvider weddingId={weddingId} data={hearts}>
      <AnalyticsIdentify userId={ctx.userId} weddingId={weddingId} role={ctx.role} isSample={ctx.wedding.is_sample} />
      <div className="flex min-h-dvh flex-1 flex-col lg:flex-row">
        <AppSpine {...menu} accountName={ctx.displayName ?? (ctx.userId ? "You" : "Visitor")} />
        <div className="flex min-w-0 flex-1 flex-col">
          <AppMenu {...menu} />
          <main className="book-page book-page-app flex min-w-0 flex-1 flex-col px-4 pb-16 pt-6 sm:px-6 lg:px-10 xl:px-14">
            {/* Screens read at a phone's measure until they opt into columns: a page whose root is .page-wide gets the room. */}
            <div className="app-content @container mx-auto w-full max-w-3xl has-[>.page-wide]:max-w-[112rem]">
              {ctx.wedding.is_sample ? (
                <div className="mb-6 flex w-full flex-wrap items-center justify-between gap-2 rounded-md bg-primary-soft px-4 py-3 text-sm">
                  <span>This is a sample wedding, so you can look around but not change anything.</span>
                  <Link href="/start" className="font-medium text-primary underline-offset-4 hover:underline">
                    Start yours
                  </Link>
                </div>
              ) : null}
              {children}
            </div>
          </main>
        </div>
      </div>
    </HeartsProvider>
  );
}
