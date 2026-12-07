import type { Metadata } from "next";
import { Bricolage_Grotesque, Courier_Prime } from "next/font/google";
import Link from "next/link";
import { redirect } from "next/navigation";
import { cache, Suspense, type CSSProperties, type ReactNode } from "react";
import { GoogleSignIn } from "@/components/google-sign-in";
import { HeroSpread } from "@/components/landing/hero-spread";
import s from "@/components/landing/classes";
import "@/components/landing/landing.css";
import { Print, Swatch, Tag, type Fabric } from "@/components/landing/parts";
import { StartForm } from "@/components/landing/start-form";
import { SignOut } from "@/components/sign-out";
import { brand } from "@/lib/brand";
import { supabaseConfigured } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";

const bricolage = Bricolage_Grotesque({ subsets: ["latin"], axes: ["opsz", "wdth"], variable: "--font-bricolage" });
const courier = Courier_Prime({ subsets: ["latin"], weight: ["400", "700"], variable: "--font-courier" });

export const metadata: Metadata = {
  title: { absolute: `${brand.name}: the free wedding planner that's on your side` },
  description:
    "Plan the whole wedding in one shared plan: budget, guests, vendors, ideas and 3D tools. Free for good, no ads, and nobody sells you anything.",
};

/** Who is looking at the page. Cached so both navs share one check. */
const account = cache(async () => {
  if (!supabaseConfigured) return { signedIn: false as const };
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub as string | undefined;
  if (!userId) return { signedIn: false as const };
  const { data: member } = await supabase
    .from("wedding_member")
    .select("wedding_id")
    .eq("user_id", userId)
    .eq("status", "active")
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle<{ wedding_id: string }>();
  return { signedIn: true as const, weddingId: member?.wedding_id ?? null };
});

/** Signed-in people with a wedding go straight to it; everyone else gets a sign-in button. */
async function Account() {
  const a = await account();
  if (a.signedIn && a.weddingId) redirect(`/w/${a.weddingId}`);
  if (a.signedIn) {
    return (
      <span className={s.signedIn}>
        Signed in <SignOut />
      </span>
    );
  }
  return <GoogleSignIn label="Sign in" className={s.signIn} disabled={!supabaseConfigured} />;
}

function AccountSlot() {
  return (
    <Suspense fallback={<button type="button" className={s.signIn} disabled>Sign in</button>}>
      <Account />
    </Suspense>
  );
}

/** A line in the sample book's index, keyed by a small pinked fabric chip. */
function Feature({ fabric, title, children }: { fabric: Fabric; title: string; children: ReactNode }) {
  return (
    <li>
      <span className={`${s.chip} ${s.pinked} ${s[fabric]}`} aria-hidden />
      <span>
        <strong>{title}.</strong> {children}
      </span>
    </li>
  );
}


// The sample wedding's numbers (fictional couple, Laurel Ridge Farm, Asheville). Same as /sample.
const SAMPLE = { total: 32_000, committed: 23_880, paid: 6_800, flexible: 8_120 };
const RIBBONS = [
  { name: "Venue", spent: 8_800, plan: 9_000, fabric: "twill" },
  { name: "Food & drink", spent: 7_480, plan: 7_500, fabric: "ribbon" },
  { name: "Photography", spent: 3_400, plan: 3_200, fabric: "check" },
  { name: "Flowers & decor", spent: 2_450, plan: 2_600, fabric: "dot" },
  { name: "Music & DJ", spent: 1_350, plan: 1_400, fabric: "twill" },
] as const;
const TAPE_MAX = 10_000;
const usd = (n: number) => `$${n.toLocaleString("en-US")}`;

export default function Home() {
  return (
    <div className={`${bricolage.variable} ${courier.variable} ${s.root}`}>
      <main>
        <HeroSpread
          nav={
            <nav className={s.nav} aria-label="Main">
              <Link href="/" className={s.logo} aria-label={`${brand.name} home`}>
                {/* eslint-disable-next-line @next/next/no-img-element -- brand SVG */}
                <img src="/brand/sixpence-horizontal.svg" alt="" width={150} height={30} />
              </Link>
              <a className={`${s.navLink} ${s.navHideSm}`} href="#dream">How it works</a>
              <a className={`${s.navLink} ${s.navHideSm}`} href="#free">Why it&apos;s free</a>
              <span className={s.navSignInSm}>
                <AccountSlot />
              </span>
            </nav>
          }
          navRight={
            <nav className={`${s.nav} ${s.navRight}`} aria-label="Account">
              <Link className={s.navLink} href="/sample">Explore a sample wedding</Link>
              <AccountSlot />
            </nav>
          }
        />

        {/* Explore: dream and play */}
        <section id="dream" className={s.spread} aria-labelledby="dream-title">
          <div className={`${s.page} ${s.left}`}>
            <h2 id="dream-title" className={`${s.display} ${s.h2} ${s.sectionTop}`}>
              Try it all on <em>before</em> you pay for any of it.
            </h2>
            <p className={s.lede}>
              Explore is the fun half. Play with the look of the day, then keep only what you two both love.
            </p>
            <ul className={s.featureList}>
              <Feature fabric="ribbon" title="Ideas">Photos, real weddings and traditions, tinted by your colors.</Feature>
              <Feature fabric="check" title="Palette maker">Pull colors from a photo. They follow you into every tool.</Feature>
              <Feature fabric="twill" title="Table Studio">Set a reception table in 3D, down to one chair.</Feature>
              <Feature fabric="dot" title="Attire Studio">Shape a gown or a suit and give it a twirl.</Feature>
              <Feature fabric="ticking" title="Date finder">Compare Saturdays by weather, sunset and holidays.</Feature>
              <Feature fabric="ribbon" title="Vendors and venues">Sorted by fit and price. Nobody pays to be on top.</Feature>
            </ul>
          </div>
          <div className={`${s.page} ${s.right}`}>
            <div className={s.board} style={{ "--board-h": "640px" } as CSSProperties}>
              <Print
                src="/landing/table-studio.jpg" alt="Table Studio: a 3D reception table with gold chargers and candles"
                caption="Table Studio" x={0} y={30} w={340} r={-2} px={50}
                tx={0} ty={300} tr={3}
                tag={<Tag><b>Every table, or just one chair</b>Linens, settings, flowers, light</Tag>}
              />
              <Print
                src="/landing/attire-gown.jpg" alt="Attire Studio: a 3D A-line gown on a fitting platform"
                caption="Attire Studio" x={380} y={50} w={200} r={3} px={50}
                tx={14} ty={262} tr={-3}
                tag={<Tag><b>Twirl it first</b>Price range on every look</Tag>}
              />
              <Swatch
                fabric="ribbon" x={0} y={440} w={260} h={120} hs={90} r={2} px={44}
                tx={30} ty={100} tr={-2}
                tag={<Tag><b>Date finder</b>Sept or June? Sunset, rain,<br />long weekends, side by side</Tag>}
              />
              <Swatch
                fabric="dot" x={360} y={420} w={220} h={130} hs={90} r={-4} px={50}
                tx={20} ty={112} tr={3}
                tag={<Tag><b>Saved</b>Everything you heart,<br />in one place</Tag>}
              />
            </div>
          </div>
        </section>

        {/* Plan: keep it */}
        <section className={s.spread} aria-labelledby="money-title">
          <div className={`${s.page} ${s.left}`}>
            <h2 id="money-title" className={`${s.display} ${s.h2} ${s.sectionTop}`}>
              Keep the money <em>calm.</em>
            </h2>
            <p className={s.lede}>
              The budget is the heart of the plan, not a side tab. Four numbers, always in the same order, and no red ink.
            </p>
            <div className={s.fourNumbers}>
              <div className={`${s.tag} ${s.numTag}`}><b>Total</b><span className={s.amount}>{usd(SAMPLE.total)}</span></div>
              <div className={`${s.tag} ${s.numTag}`}><b>Committed</b><span className={s.amount}>{usd(SAMPLE.committed)}</span></div>
              <div className={`${s.tag} ${s.numTag}`}><b>Paid</b><span className={s.amount}>{usd(SAMPLE.paid)}</span></div>
              <div className={`${s.tag} ${s.numTag} ${s.flexTag}`}><b>Still flexible</b><span className={s.amount}>{usd(SAMPLE.flexible)}</span></div>
            </div>
            <ul className={s.featureList}>
              <Feature fabric="twill" title="Guests">Change the count and watch catering, rentals and paper move with it.</Feature>
              <Feature fabric="dot" title="Vendors">Quotes side by side, with deposits and due dates in one list.</Feature>
              <Feature fabric="check" title="Wedding book">Drop in contracts. We read out the dates and amounts for you to check.</Feature>
            </ul>
          </div>
          <div className={`${s.page} ${s.right}`}>
            <p className={`${s.caption} ${s.boardCaption}`}>The sample wedding, cut to length</p>
            <div className={s.tape} aria-hidden>
              {[0, 2, 4, 6, 8].map((k) => (
                <span key={k} style={{ left: `${k * 10}%` }}>${k}k</span>
              ))}
            </div>
            <ul className={s.ribbons}>
              {RIBBONS.map((r) => (
                <li key={r.name} className={s.ribbonRow}>
                  <span className={s.ribbonLabel}>
                    {r.name}
                    <span>
                      {usd(r.spent)} of {usd(r.plan)}
                      {r.spent > r.plan ? <span className={s.over}> · {usd(r.spent - r.plan)} over plan</span> : null}
                    </span>
                  </span>
                  <span className={s.ribbonTrack} aria-hidden>
                    <span className={`${s.ribbonCut} ${s[r.fabric]}`} style={{ width: `${(r.spent / TAPE_MAX) * 100}%` }} />
                    <span className={s.ribbonPlan} style={{ left: `${(r.plan / TAPE_MAX) * 100}%` }} />
                  </span>
                </li>
              ))}
            </ul>
            <p className={`${s.small} ${s.sectionTop}`}>
              Ribbon is what&apos;s committed. The chalk line is the plan. Over plan shows in brass, never red.
            </p>
            <p className={`${s.small}`} style={{ marginTop: 10 }}>
              <a className={s.textLink} href="/sample">Walk around the sample wedding</a>
            </p>
          </div>
        </section>

        {/* Why it's free + the closing start */}
        <section id="free" className={s.spread} aria-labelledby="free-title">
          <div className={`${s.page} ${s.left}`}>
            <h2 id="free-title" className={`${s.display} ${s.h2} ${s.sectionTop}`}>
              Free. Not free-trial free. <em>Just free.</em>
            </h2>
            <p className={`${s.body} ${s.sectionTop}`}>
              The big wedding sites are free because you&apos;re what they sell: your inquiry goes to vendors as a lead. We
              don&apos;t sell anything to anyone, so there&apos;s nothing to upsell you and no reason to share your list.
            </p>
            <p className={s.body}>
              It stays cheap to run because it&apos;s built on free public data. There&apos;s one plan, and it&apos;s the whole thing.
            </p>
            <StartForm cta="Start our plan, free" />
          </div>
          <div className={`${s.page} ${s.right}`}>
            <div className={s.careWrap}>
              <div className={s.care}>
                <p className={s.careName}>
                  {/* eslint-disable-next-line @next/next/no-img-element -- brand SVG */}
                  <img src="/brand/sixpence-horizontal.svg" alt={brand.name} width={170} height={34} />
                </p>
                <p className={s.careBig}>100% free for couples</p>
                <ul className={s.careList}>
                  <li>No ads</li>
                  <li>No premium tier</li>
                  <li>Vendors can&apos;t pay to rank</li>
                  <li>Your guest list is never sold</li>
                  <li>Plan together, any tradition</li>
                </ul>
                <p className={`${s.caption} ${s.careFoot}`}>Care: share freely, never sold</p>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className={s.foot}>
        {/* eslint-disable-next-line @next/next/no-img-element -- brand SVG */}
        <img src="/brand/sixpence-horizontal-reversed.svg" alt={brand.name} width={130} height={26} />
        <span>{brand.tagline}</span>
        <span>
          <a href="/help">Help</a> · <a href="/sample">Sample wedding</a>
        </span>
      </footer>
    </div>
  );
}
