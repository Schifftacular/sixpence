---
name: Sixpence
description: A free, couple-first wedding planner. Calm about money, playful where it's play.
colors:
  # Base system (the app): src/styles/tokens.css
  ink: "#1E2430"
  linen: "#FAF6EF"
  card: "#FFFFFF"
  line: "#E6DFD3"
  pewter: "#6B7079"
  blue: "#3550C4"
  blue-soft: "#DCE3FA"
  brass: "#C8902E"
  brass-deep: "#8A5F12"
  sage: "#4F7A5C"
  sage-soft: "#E2EDE4"
  blush: "#F3D9CF"
  clay: "#B5523B"
  # Landing surface extension ("the sample book"): src/components/landing/landing.css, scoped to .lp-root
  landing-cloth: "#24379A"
  landing-cloth-deep: "#1A2A7D"
  landing-linen: "#F4EDDF"
  landing-linen-deep: "#EBE2D0"
  landing-ink-soft: "#3B4352"
  landing-muted: "#535A68"
  landing-blue-hover: "#2B44AD"
  landing-blush: "#EBC6B8"
  landing-sage: "#6E957A"
  landing-check: "#D9B36A"
  landing-manila: "#F5E5C3"
  landing-manila-edge: "#B08F53"
  landing-tag-flexible: "#F1D394"
typography:
  display:
    fontFamily: "Fraunces, Georgia, serif"
    fontSize: "3.25rem"
    fontWeight: 600
    lineHeight: 1.15
  body:
    fontFamily: "Inter, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "Inter, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 500
    lineHeight: 1.5
  landing-display:
    fontFamily: "Bricolage Grotesque, system-ui, sans-serif"
    fontSize: "clamp(50px, 6.6vw, 96px)"
    fontWeight: 800
    lineHeight: 0.92
    letterSpacing: "-0.025em"
    fontVariation: "'wdth' 78"
  landing-headline:
    fontFamily: "Bricolage Grotesque, system-ui, sans-serif"
    fontSize: "clamp(42px, 5.2vw, 76px)"
    fontWeight: 800
    lineHeight: 0.92
    letterSpacing: "-0.025em"
    fontVariation: "'wdth' 78"
  landing-lede:
    fontFamily: "Bricolage Grotesque, system-ui, sans-serif"
    fontSize: "clamp(18px, 1.5vw, 21px)"
    fontWeight: 400
    lineHeight: 1.45
  landing-body:
    fontFamily: "Bricolage Grotesque, system-ui, sans-serif"
    fontSize: "17px"
    fontWeight: 400
    lineHeight: 1.55
  landing-tag:
    fontFamily: "Courier Prime, ui-monospace, monospace"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.35
    fontFeature: "'tnum'"
  landing-label:
    fontFamily: "Courier Prime, ui-monospace, monospace"
    fontSize: "12px"
    fontWeight: 400
    letterSpacing: "0.08em"
rounded:
  sm: "10px"
  md: "16px"
  pill: "999px"
  landing-page: "6px"
  landing-form: "14px"
spacing:
  "1": "4px"
  "2": "8px"
  "3": "12px"
  "4": "16px"
  "6": "24px"
  "8": "32px"
  "12": "48px"
components:
  landing-button-primary:
    backgroundColor: "{colors.blue}"
    textColor: "{colors.card}"
    rounded: "{rounded.pill}"
    height: "54px"
  landing-button-primary-hover:
    backgroundColor: "{colors.landing-blue-hover}"
  landing-button-outline:
    textColor: "{colors.ink}"
    rounded: "{rounded.pill}"
    padding: "0 16px"
    height: "40px"
  landing-button-outline-hover:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.landing-linen}"
  landing-tag:
    backgroundColor: "{colors.landing-manila}"
    textColor: "{colors.ink}"
    typography: "{typography.landing-tag}"
    padding: "11px 16px 12px 28px"
  landing-tag-flexible:
    backgroundColor: "{colors.landing-tag-flexible}"
    textColor: "{colors.ink}"
  landing-start-form:
    backgroundColor: "{colors.card}"
    rounded: "{rounded.landing-form}"
    padding: "18px"
  landing-field:
    textColor: "{colors.ink}"
    height: "40px"
---

# Design System: Sixpence

## Overview

**Creative North Star: "The Sample Book"**

Sixpence has one base system and one surface extension. The **base system** is the app's: warm linen ground, ink text, "something blue" (#3550C4) as the one action color, brass for "over plan" and accents, Fraunces display over Inter UI, soft rounded cards (10 to 16px) with a single float shadow. Every app screen uses only these tokens (`src/styles/tokens.css`). Money is never shown in red.

The **marketing landing page** (`/`, `src/app/page.tsx`, `src/components/landing/`) extends that base into a bridal-shop sample book: deep blue bookcloth frames open linen pages edged with a blue running stitch; real tools and real prices appear as pinked fabric swatches held by brass dressmaker pins, each carrying a manila tag on a string set in a typewriter face. Its tokens live only on `.lp-root` and must not leak into the app. It shares the logo (supplied outlines, never retyped), ink, blue and brass with the base. New app surfaces inherit the base system, not the sample book; a new marketing surface may adopt the sample book.

The mood is bold and playful but honest: every swatch is a real tool or a real figure with its source on the tag.

**Key Characteristics:**
- Base: linen, ink, one blue action color, brass for over-plan, Fraunces + Inter.
- Landing: bookcloth frame, woven linen pages, running-stitch borders, pinned swatches, manila tags.
- Every number on the landing sits in Courier Prime with tabular figures.
- Heavy, condensed Bricolage Grotesque headlines; blue picks out the key phrase.

## Colors

A warm paper-and-ink palette with one saturated blue; the landing deepens the blue into cloth and adds fabric tones.

### Primary
- **Something Blue** (blue): the only action color in both systems: primary buttons, text links, the emphasized words in landing headlines, the twill swatch, the input caret and focus underline.
- **Bookcloth Blue** (landing-cloth, landing-cloth-deep): landing only. The page background behind the book, woven with a 3px crosshatch; also the care label's sewn ends.

### Secondary
- **Charm Brass** (brass, brass-deep): from the hexafoil's brass petal. App: over-plan amounts and accents (brass-deep for text). Landing: the pins, the "still flexible" tag (landing-tag-flexible), over-plan text, the focus outline and nav hover underline.

### Tertiary (landing fabrics)
- **Blush Ribbon** (landing-blush), **Garden Sage** (landing-sage), **Brass Check** (landing-check): swatch grounds, each with its own woven overlay. App equivalents are blush, sage and sage-soft.

### Neutral
- **Ink** (ink): all primary text in both systems.
- **Linen** (linen, app) / **Page Linen** (landing-linen, landing-linen-deep): page grounds. The landing's is warmer and woven.
- **Card White** (card): app cards, landing start form, photo prints.
- **Pewter** (pewter, app) / **Thread Grey** (landing-muted), **Soft Ink** (landing-ink-soft): secondary text. Landing body copy is landing-ink-soft; captions and field labels landing-muted.
- **Manila** (landing-manila, landing-manila-edge): tag stock and the ring of the punched hole.
- **Clay** (clay): app destructive actions and real errors only.

### Named Rules
**The No Red Money Rule.** Over-plan is brass, in every system. Clay never touches an amount.
**The One Blue Rule.** Blue is the only interactive color. Cloth is a frame, never a button.
**The Brass Is Hardware Rule.** On the landing, brass appears as metal (pins), the "still flexible" tag, and focus/hover marks; never as a large fill or body text color.

## Typography

**Base Display Font:** Fraunces (Georgia fallback), 500/600
**Base UI Font:** Inter (system-ui fallback), 400/500/600
**Landing Display/Body Font:** Bricolage Grotesque (variable `wdth`, `opsz`)
**Landing Number Font:** Courier Prime, 400/700

**Character:** The app is a soft serif over a quiet sans. The landing swaps in a heavy, squeezed grotesque that shouts like a shop sign, and a typewriter face that reads like a price tag.

### Hierarchy
- **Base scale** (0.75 to 3.25rem, `--fs-xs` to `--fs-5xl`; line-height 1.15 tight, 1.5 body): all app screens.
- **Landing Display** (800, `wdth` 78, clamp(50px, 6.6vw, 96px), 0.92, -0.025em, balanced): the one hero headline.
- **Landing Headline** (same voice, clamp(42px, 5.2vw, 76px)): one per spread.
- **Landing Lede** (400, clamp(18px, 1.5vw, 21px), 1.45, max 34ch) and **Body** (17px, 1.55, max 46ch).
- **Tag** (Courier Prime 13px phone / 14px desktop, 1.35, tabular): tag title bold 17px, amount bold 16 to 18px, source note 12px muted.
- **Label** (Courier Prime 12 to 12.5px, 0.08em, uppercase): form field labels and captions that name a card.

### Named Rules
**The Typewriter Numbers Rule.** On the landing, every price, range and count is Courier Prime with tabular figures, and every range carries its source on the tag.
**The Blue Phrase Rule.** A landing headline may set one phrase in blue (upright, never italic); the rest is ink.

## Layout

The landing is a stack of two-page spreads (max 1440px, centered on the cloth with 36px desktop / 14px phone margins). At 900px and up each spread is two equal columns with a gutter shadow down the fold; below 900px the pages stack and the fold becomes a top-edge shadow. Pages pad clamp(32px, 4vw, 60px) on desktop, 24px on phone. Swatch boards are absolutely pinned at authored coordinates on desktop and fall to an alternating left/right single column on phone, with tags flipping sides to match. Spreads are 22 to 30px apart. App screens use the base 4px spacing scale (4, 8, 12, 16, 24, 32, 48).

## Elevation & Depth

The app is near flat: one ambient float shadow for raised cards. The landing is physical: objects cast small, tight shadows as if lying on paper, and the book itself floats on the cloth.

### Shadow Vocabulary
- **Float** (`0 8px 24px rgba(30,36,48,.10)`): app raised cards and popovers.
- **Book** (`0 24px 60px rgb(0 0 0 / .35)`): landing spreads on the cloth.
- **Gutter** (`inset ±30px 0 40px -30px rgb(30 36 48 / .35)`): the fold between pages.
- **Swatch** (`0 6px 14px rgb(30 36 48 / .18), 0 1px 2px rgb(30 36 48 / .22)`): swatches, chip cards, prints.
- **Tag** (`0 4px 10px rgb(30 36 48 / .18)`): manila tags.
- **Pin** (`0 3px 4px rgb(0 0 0 / .3)`): brass pin heads.
- **Primary lift** (`0 8px 20px rgb(53 80 196 / .28)`): the landing's main call to action only.

### Named Rules
**The Lying-On-Paper Rule.** Landing shadows are short and ink-tinted; nothing hovers more than the book itself.

## Shapes

App: gently rounded (10px small, 16px medium, pills for buttons and chips). Landing: pages at 6px with a 2px dashed running stitch inset 10 to 14px; the start form a 14px dashed-stitch card; pill buttons; fabric swatches with pinked (zigzag, 14px period) top and bottom edges; tags with a 3px left and 9px right corner, a punched hole, and a string to the pin; budget bars cut with a 9px fishtail end. Items rest at small authored rotations.

## Components

### Buttons
- **Shape:** full pill (999px).
- **Landing Primary:** Something Blue with white Bricolage 650 18px, 54px tall, primary lift shadow; hover darkens to landing-blue-hover; active nudges down 1px. 150ms ease-out.
- **Landing Outline (sign in):** 1.5px ink border, transparent, 40px tall; hover fills ink with linen text.
- **Focus:** 3px brass outline, 3px offset, on every landing control.

### Inputs / Fields
- **Style:** underline only (1.5px ink bottom border, no box), Bricolage 500 17px, tabular figures, blue caret; labels in the uppercase typewriter label style.
- **Focus:** underline turns blue and thickens with a 2px blue shadow.

### Navigation
- Logo left at 30px, text links in Bricolage 500 15px ink; hover shows a 2px brass underline. Secondary links hide below 640px; the right-page nav and sign-in appear at 900px.

### Swatch, Pin and Tag (signature)
A fabric swatch (twill, ribbon, dot, check, ticking or linen weave, all CSS) with pinked edges, held by a 16px brass pin with a radial highlight, carrying a manila tag on a string. The tag holds a bold title, a typewriter amount, and a muted source line. Chip cards (palette strips on white) and photo prints (white border, typewriter caption) are pinned the same way. On load, items settle onto their pins once (900ms, fade + 14px drop, staggered); when a guest count changes, the affected tags swing (700ms). Reduced motion turns both off.

### Budget Ribbons
Rows of ribbon cut to length against a manila tape measure; a dashed ink line marks the plan; over-plan notes are brass-deep typewriter text.

### Care Label
A woven off-white label, rotated -1.5deg, with cloth-blue sewn ends, the logo, and an uppercase typewriter list: the page's closing promise.

## Do's and Don'ts

### Do:
- **Do** build app screens from `src/styles/tokens.css` only; the sample book is a landing-surface extension scoped to `.lp-root`.
- **Do** keep blue the only action color and brass the only over-plan color, everywhere.
- **Do** set every landing number in Courier Prime with tabular figures and cite its source on the tag.
- **Do** render fabrics, pins and tags in CSS; record provenance for any shipped raster in `docs/landing-assets.md`.
- **Do** use the supplied logo outlines; never retype the wordmark.

### Don't:
- **Don't** import landing tokens (cloth, manila, Bricolage, Courier Prime) into the app.
- **Don't** show money in red or clay.
- **Don't** use the uppercase typewriter label as a kicker above a headline; it labels a field or the card it sits on.
- **Don't** put testimonials, ratings, user counts or invented figures on a tag; every tag is a real tool or a sourced number.
- **Don't** use brass as a large fill or text color on the landing.
