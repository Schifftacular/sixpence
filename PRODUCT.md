# Product

<!-- impeccable:product-schema 1 -->

<!-- Written 2026-12-07 from Mike's recorded decisions (project notes, brand guide, app-structure proposal). Facts marked (inferred) were not confirmed in words. -->

## Platform

web

## Users
Couples planning their own wedding, any size, gender or tradition, plus the family and friends helping them. They plan for 12 to 15 months, juggle about 13 vendors and ~117 guests, and carry real money anxiety. Often on their phones, in spare moments. Both partners use one shared plan.

## Product Purpose
Sixpence is a free-forever wedding planner for couples: budget, guests, vendors, to-dos, the day itself, plus discovery (ideas, vendors and venues, playful tools such as a 3D Table Studio, palette maker, date finder, attire studio). Success: a couple plans the whole wedding in one calm place and never feels sold to.

## Positioning
The planner that is on the couple's side. The big apps are free because couples are the product (leads sold to vendors). Sixpence sells nothing to anyone: no ads, no premium tier, no paid ranking, guest data never shared. Money is the heart of the app, with honest local cost ranges.

## Operating Context
Two moods: dreaming (Explore: play, discover, try) and doing (Plan: anything with a cost, a date or a decision). Rule: "Play in Explore, keep in Plan." Home answers "are we okay, and what's next?" Couples can import their documents and photos and have details filled in for them. Sign-in is Google only.

## Capabilities and Constraints
- Built: Home / Plan (To-do, Budget, Guests, Vendors, The Day, Wedding book) / Explore (Ideas, Vendors & venues, Tools, Saved); Table Studio (3D), Attire Studio (3D), palette maker, date finder, partner hearts ("You both loved it"), a sample wedding anyone can explore.
- Stack: Next.js 16 + Supabase, self-hosted on a VPS (not Vercel). Live at sixpence.schifftacular.com (preview).
- Monetization (a later "agent planner" for professionals) is out of scope and must not appear to couples.

## Brand Commitments
- Name: Sixpence (from "something old, something new, something borrowed, something blue, and a silver sixpence in her shoe").
- Logo: Hexafoil charm, a six-petal luck charm in a coin, one brass petal pointing up. Kit in /mnt/project-files/branding/logo/. Wordmark is supplied outlines; never retype it.
- Core colors tied to the mark: ink #1E2430, "something blue" #3550C4, brass #C8902E. No alarm red for money.
- Voice: the level-headed best friend. Calm, honest about money, warm and a bit witty, inclusive ("partner", "couple", never bride/groom defaults), on your side. Sentence case. Never "premium", "upgrade", "sponsored", "dream wedding", urgency or guilt.
- Mike wants bold, playful, creative work rather than safe, calm-SaaS work.

## Evidence on Hand
- The working app and its screens (/mnt/project-files/prototype-screens/), the sample wedding, the logo kit.
- No users, testimonials, press, ratings or usage numbers exist. Do not invent any.
- Cost benchmarks come from public sources (e.g. The Knot 2026 Real Weddings Study: ~$34K average, 13 vendors, ~117 guests); cite them when used.

## Product Principles
1. Free means free: nothing on any surface reads as a funnel, a trial or a lock.
2. Money calm over money alarm.
3. Show, don't claim: the product's real screens and tools are the proof.
4. Couple-first and inclusive in every word.
5. Playful where it's play, steady where it's money.
