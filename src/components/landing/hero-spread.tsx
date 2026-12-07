"use client";
import { useDeferredValue, useState, type CSSProperties, type ReactNode } from "react";
import { formatMoney } from "@/lib/money";
import { categoryBenchmark } from "@/lib/plan/benchmarks";
import { costRange } from "@/lib/plan/cost";
import { DEFAULT_GUESTS } from "@/lib/plan/generate-plan";
import s from "./classes";
import { Chips, Swatch, Tag } from "./parts";
import { StartForm } from "./start-form";

/** First spread. The guest count typed on the left page re-prices the tags on the right page. */
export function HeroSpread({ nav, navRight }: { nav: ReactNode; navRight: ReactNode }) {
  const [guestsText, setGuestsText] = useState("");
  const typed = Number(guestsText);
  const guests = useDeferredValue(typed >= 10 && typed <= 1000 ? typed : DEFAULT_GUESTS);
  const total = costRange(guests);
  const flowers = categoryBenchmark("flowers", guests);
  const food = categoryBenchmark("catering", guests);

  return (
    <section className={s.spread} aria-labelledby="hero-title">
      <div className={`${s.page} ${s.left}`}>
        {nav}
        <h1 id="hero-title" className={`${s.display} ${s.h1}`}>
          Plan the whole wedding. <em>Pay nothing</em> for the planner.
        </h1>
        <p className={s.lede}>
          Budget, guests, vendors and every idea you two fall for, in one shared plan. Free for good. Nobody sells you
          anything.
        </p>
        <StartForm guests={guestsText} onGuests={setGuestsText} />
        <p className={`${s.small} ${s.formNote}`}>No card. No trial. Save it with Google when you&apos;re ready.</p>
      </div>

      <div className={`${s.page} ${s.right}`}>
        {navRight}
        <p className={`${s.caption} ${s.boardCaption}`}>Sample card · priced for {guests} guests</p>
        <div className={s.board} style={{ "--board-h": "630px" } as CSSProperties}>
          <Swatch
            fabric="twill" x={0} y={14} w={230} h={170} hs={110} r={-3} px={46} d={60}
            tx={24} ty={150} tr={4}
            tag={<Tag><b>Table Studio</b>Linen: cornflower twill<br />Design your tables in 3D</Tag>}
          />
          <Chips
            colors={["#3550C4", "#EBC6B8", "#C8902E", "#6E957A", "#F4EDDF"]}
            x={300} y={0} w={270} h={80} hs={64} r={2.5} px={48} d={140}
            tx={14} ty={108} tr={-3}
            tag={<Tag><b>Your palette</b>Tints every idea you see</Tag>}
          />
          <Swatch
            fabric="check" x={330} y={200} w={220} h={150} hs={110} r={-5} px={46} d={220}
            tx={-14} ty={122} tr={3}
            tag={
              <Tag swingKey={guests} live>
                <b>Weddings your size</b>
                <span className={s.amount}>{formatMoney(total.low)} – {formatMoney(total.high)}</span>
                <small>National, The Knot 2026 study</small>
              </Tag>
            }
          />
          <Swatch
            fabric="ribbon" x={0} y={290} w={270} h={130} hs={96} r={2} px={48} d={300}
            tx={100} ty={100} tr={-4}
            tag={
              flowers ? (
                <Tag swingKey={guests}>
                  <b>Florists</b>
                  <span className={s.amount}>{formatMoney(flowers.low)} – {formatMoney(flowers.high)}</span>
                  <small>National range, your size</small>
                </Tag>
              ) : null
            }
          />
          <Swatch
            fabric="dot" x={10} y={490} w={200} h={100} hs={84} r={-2} px={46} d={380}
            tx={110} ty={40} tr={3}
            tag={<Tag><b>You both loved it</b>Barn venue, string lights</Tag>}
          />
          <Swatch
            fabric="ticking" x={400} y={450} w={170} h={110} hs={84} r={4} px={50} d={440}
            tx={-20} ty={86} tr={-3}
            tag={
              food ? (
                <Tag swingKey={guests}>
                  <b>Food &amp; drink</b>
                  <span className={s.amount}>{formatMoney(food.typical)}</span>
                  <small>typical, {formatMoney(Math.round(food.typical / guests))} a guest</small>
                </Tag>
              ) : null
            }
          />
        </div>
        <p className={`${s.small} ${s.heroSample}`}>
          Change the guest count in the form to re-price this card. Or <a className={s.textLink} href="/sample">open the sample wedding</a>.
        </p>
      </div>
    </section>
  );
}
