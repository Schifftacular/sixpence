---
name: Sixpence
description: A free, couple-first wedding planner, built as one sample book you write in.
colors:
  # Source of truth: src/styles/tokens.css (light theme)
  ink: "#1E2430"
  ink-soft: "#3B4352"
  pewter: "#535A68"
  linen: "#F4EDDF"
  linen-deep: "#EBE2D0"
  card: "#FFFCF5"
  line: "#D9CFBA"
  blue: "#3550C4"
  blue-hover: "#2B44AD"
  blue-soft: "#DCE3FA"
  on-primary: "#FFFFFF"
  stitch: "rgb(53 80 196 / 0.5)"
  cloth: "#24379A"
  cloth-deep: "#1A2A7D"
  on-cloth: "#F4EDDF"
  on-cloth-muted: "rgb(244 237 223 / 0.78)"
  brass: "#C8902E"
  brass-deep: "#8A5F12"
  brass-highlight: "#F6DC9F"
  over-plan-fill: "#D9B36A"
  manila: "#F5E5C3"
  manila-edge: "#B08F53"
  tag-flexible: "#F1D394"
  sage: "#3F6A4D"
  sage-soft: "#DCE8DD"
  blush: "#EBC6B8"
  clay: "#A8452F"
  # The same book by lamplight (only with data-theme="dark"; the app no longer follows the device setting)
  dark-bg: "#171C2A"
  dark-bg-deep: "#121623"
  dark-surface: "#20263A"
  dark-border: "#353D55"
  dark-text: "#F1EADB"
  dark-text-soft: "#D5CFC2"
  dark-text-muted: "#A6ACBA"
  dark-primary: "#9DAEF5"
  dark-primary-hover: "#B4C1F8"
  dark-on-primary: "#121623"
  dark-primary-soft: "#2A3460"
  dark-stitch: "rgb(157 174 245 / 0.5)"
  dark-cloth: "#1A2670"
  dark-cloth-deep: "#131C55"
  dark-accent: "#E2B25A"
  dark-over-plan-fill: "#B88A3A"
  dark-success: "#8DBB99"
  dark-success-soft: "#1F2E25"
  dark-danger: "#E58C74"
typography:
  display:
    fontFamily: "Bricolage Grotesque, system-ui, sans-serif"
    fontSize: "clamp(50px, 6.6vw, 96px)"
    fontWeight: 800
    lineHeight: 0.92
    letterSpacing: "-0.025em"
    fontVariation: "'wdth' 78"
  headline:
    fontFamily: "Bricolage Grotesque, system-ui, sans-serif"
    fontSize: "2.5rem"
    fontWeight: 800
    lineHeight: 1
    letterSpacing: "-0.02em"
    fontVariation: "'wdth' 78"
  title:
    fontFamily: "Bricolage Grotesque, system-ui, sans-serif"
    fontSize: "1.1875rem"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "-0.01em"
    fontVariation: "'wdth' 88"
  body:
    fontFamily: "Bricolage Grotesque, system-ui, -apple-system, 'Segoe UI', sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
  button:
    fontFamily: "Bricolage Grotesque, system-ui, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 600
    lineHeight: 1
  label:
    fontFamily: "Courier Prime, ui-monospace, monospace"
    fontSize: "0.8125rem"
    fontWeight: 400
    lineHeight: 1.5
  caption:
    fontFamily: "Courier Prime, ui-monospace, monospace"
    fontSize: "0.75rem"
    fontWeight: 400
    letterSpacing: "0.08em"
  figure:
    fontFamily: "Courier Prime, ui-monospace, monospace"
    fontSize: "1rem"
    fontWeight: 700
    fontFeature: "'tnum'"
  figure-hero:
    fontFamily: "Courier Prime, ui-monospace, monospace"
    fontSize: "2.5rem"
    fontWeight: 700
    lineHeight: 1.1
    letterSpacing: "-0.02em"
    fontFeature: "'tnum'"
rounded:
  sm: "4px"
  md: "6px"
  stitched: "10px"
  pill: "999px"
spacing:
  "1": "4px"
  "2": "8px"
  "3": "12px"
  "4": "16px"
  "6": "24px"
  "8": "32px"
  "12": "48px"
components:
  button-primary:
    backgroundColor: "{colors.blue}"
    textColor: "{colors.on-primary}"
    typography: "{typography.button}"
    rounded: "{rounded.pill}"
    padding: "0 1.25rem"
    height: "44px"
  button-primary-hover:
    backgroundColor: "{colors.blue-hover}"
  button-secondary:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    typography: "{typography.button}"
    rounded: "{rounded.pill}"
    padding: "0 1.25rem"
    height: "44px"
  button-secondary-hover:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.linen}"
  button-quiet:
    backgroundColor: "transparent"
    textColor: "{colors.blue}"
    typography: "{typography.button}"
    padding: "0"
    height: "36px"
  button-danger:
    backgroundColor: "transparent"
    textColor: "{colors.clay}"
    rounded: "{rounded.pill}"
    height: "44px"
  button-danger-hover:
    backgroundColor: "{colors.clay}"
    textColor: "{colors.on-primary}"
  button-sm:
    padding: "0 0.875rem"
    height: "36px"
  button-icon:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    rounded: "{rounded.pill}"
    size: "40px"
  button-icon-primary:
    backgroundColor: "{colors.blue}"
    textColor: "{colors.on-primary}"
    rounded: "{rounded.pill}"
    size: "40px"
  button-icon-done-hover:
    backgroundColor: "{colors.sage}"
    textColor: "{colors.on-primary}"
  card:
    backgroundColor: "{colors.card}"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    padding: "1rem 1.125rem"
  stitched:
    backgroundColor: "{colors.card}"
    rounded: "{rounded.stitched}"
  input:
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "3px 3px 0 0"
    padding: "0.5rem 0.75rem"
    height: "44px"
  checkbox:
    backgroundColor: "{colors.card}"
    rounded: "{rounded.sm}"
    size: "22px"
  checkbox-checked:
    backgroundColor: "{colors.blue}"
  tag:
    backgroundColor: "{colors.manila}"
    textColor: "{colors.ink}"
    typography: "{typography.label}"
    rounded: "2px 7px 7px 2px"
    padding: "1px 0.625rem 0 1.25rem"
    height: "26px"
  tag-muted:
    backgroundColor: "{colors.linen-deep}"
    textColor: "{colors.ink-soft}"
  tag-success:
    backgroundColor: "{colors.sage-soft}"
    textColor: "{colors.sage}"
  tag-brass:
    backgroundColor: "{colors.tag-flexible}"
    textColor: "{colors.ink}"
  tag-lg:
    backgroundColor: "{colors.manila}"
    textColor: "{colors.ink}"
    rounded: "3px 9px 9px 3px"
    padding: "0.625rem 1rem 0.625rem 1.75rem"
  tag-lg-flexible:
    backgroundColor: "{colors.tag-flexible}"
  toggle-pill:
    backgroundColor: "{colors.card}"
    textColor: "{colors.ink}"
    rounded: "{rounded.pill}"
    padding: "0 0.875rem"
    height: "36px"
  toggle-pill-on:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.linen}"
  name-pill:
    backgroundColor: "{colors.card}"
    textColor: "{colors.ink}"
    rounded: "{rounded.pill}"
    padding: "0.125rem 0.625rem"
  name-pill-on:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.linen}"
  cloth-band:
    backgroundColor: "{colors.cloth}"
    textColor: "{colors.on-cloth}"
    height: "56px"
  nav-place:
    textColor: "{colors.on-cloth-muted}"
    rounded: "{rounded.pill}"
    padding: "6px 12px"
  nav-place-current:
    backgroundColor: "{colors.on-cloth}"
    textColor: "{colors.ink}"
  ribbon-track:
    height: "14px"
  ribbon-fill:
    backgroundColor: "{colors.blue}"
  ribbon-fill-over:
    backgroundColor: "{colors.over-plan-fill}"
  ribbon-fill-paid:
    backgroundColor: "{colors.sage}"
---

# Design System: Sixpence

## Overview

**Creative North Star: "The Sample Book"**

Sixpence is one object: a bridal-shop sample book bound in "something blue" bookcloth. The landing page opens the book and lets a couple flip through it; the signed-in app is the same book in working use, the one they write in. A woven blue cloth band binds the top of every screen and carries the navigation in linen type. Below it lies a woven linen page. Sheets of cream paper lie on the page with nearly square corners and a short ink shadow, some held by a brass pin. Anything the couple fills in is edged with a blue running stitch. Every count, date and money figure is typed in Courier Prime, and the figures that matter most are manila tags with a punched hole.

There is one system for the landing and the app. The landing (classes prefixed `lp-`, `src/components/landing/landing.css`) adds the showpieces that only a persuading page needs: the two-page spread, pinked fabric swatches, tags on string, the care label. The app kit (`src/app/globals.css`) is the same materials at working size. Both draw the same cloth, linen, stitch, brass and manila from `src/styles/tokens.css`, and the dark theme is the same book by lamplight: indigo cloth, dusk pages, and tags that stay manila because they are objects.

The system refuses the wedding-app default of white rounded cards floating on cream under a serif title. It is bold and tactile without being loud about money: heavy condensed headings, plain ink text, calm figures, and no alarm colour anywhere near a price.

Two surfaces stand outside this world on purpose. The couple's public wedding website keeps its own themes. Table Studio and Attire Studio keep their own dark 3D stages; only their controls borrow from the kit.

**Key Characteristics:**
- One book: cloth band, linen page, paper sheets, on every screen from landing to settings.
- Woven texture on cloth and linen, made from two 1px repeating gradients, never an image.
- Blue running stitch (2px dashed) marks what the couple fills in.
- Courier Prime for every count, date and amount; Bricolage Grotesque for everything else.
- Manila punched tags for money and status; plain pills for names, filters and anything that acts.
- Brass is hardware, sage is done, clay is destructive, money is never red.
- Repeated words (date, place, guests, back, add, done) are Lucide symbols at 1.75 stroke, each with a spoken name.

## Colors

A printed-matter palette: one deep blue in three weights (cloth, action, stitch), warm linen and paper neutrals, and four small materials (brass, manila, sage, clay) that each do exactly one job.

### Primary
- **Something Blue** (`blue`): the action colour. Primary buttons, quiet links, checked boxes, the current tab's underline, the committed ribbon, text selection, caret. Hover deepens to `blue-hover`.
- **Bookcloth Blue** (`cloth`, `cloth-deep`): the cover. The band across the top of every screen, the ground the page lies on from 1024px up, the landing frame, the browser theme colour. Text on it is `on-cloth` linen; resting nav items use `on-cloth-muted`.
- **Running Stitch** (`stitch`): Something Blue at 50%, only ever as a 2px dashed line.
- **Blue Wash** (`blue-soft`): hover fill for menu rows and quiet icon buttons, and the ground of an inline notice.

### Secondary
- **Brass** (`brass`, `brass-deep`, `brass-highlight`): hardware. Pins (a radial gradient from `brass-highlight` through `brass` to a dark edge), the 3px focus ring, the new-from-partner dot, the 2px underline under a hovered quiet link. `brass-deep` is the text colour for over-plan figures. `over-plan-fill` is the brass-check cloth of an over-plan ribbon.
- **Manila** (`manila`, `manila-edge`, `tag-flexible`): tag stock. `manila-edge` rings the punched hole. `tag-flexible` is the warmer stock reserved for "still flexible" and estimates.

### Tertiary
- **Sage** (`sage`, `sage-soft`): done and paid. The paid ribbon, a completed check, the success tag, the done ring on hover.
- **Clay** (`clay`): destructive actions and real errors only. Never for money.
- **Blush** (`blush`): a swatch colour on the landing and in illustrations. Not a UI role.

### Neutral
- **Ink** (`ink`): text, the 1.5px outline of secondary buttons, the bottom rule of an input, the fill of a selected pill.
- **Ink Soft** (`ink-soft`): ledes, field labels, secondary text.
- **Pewter** (`pewter`): muted text, typed captions, resting symbols.
- **Linen** (`linen`, `linen-deep`): the page, and the slightly deeper strip behind the tab row and muted tags.
- **Paper** (`card`): sheets, stitched panels, pills, inputs' tint base.
- **Line** (`line`): 1px sheet edges and row dividers.

### By lamplight
The dark theme re-points the semantic tokens and leaves the materials alone: dusk pages (`dark-bg`, `dark-surface`), indigo cloth (`dark-cloth`), a pale periwinkle action colour (`dark-primary`) with dark text on it (`dark-on-primary`), brass lifted to `dark-accent`, sage to `dark-success`, clay to `dark-danger`. Tags stay `manila` with `ink` text. It no longer follows the system setting (Dec 8, 2026: on a Mac in dark mode it lost the linen and read as the old look); the app is always the daylight book unless `data-theme="dark"` is set, kept for a future setting.

### Named Rules
**The Hardware Rule.** Brass is metal, not paint. It appears as a pin, a focus ring, a notification dot, a link's hover underline, and the over-plan state. It is never a button fill, a surface, or body text.

**The Never Red Rule.** Money is never shown in red. Over plan is brass: `brass-deep` text and a brass-check ribbon. Clay belongs to deleting things and to errors that are actually errors.

**The Tags Stay Manila Rule.** In the dark theme the page changes and the objects on it do not. A manila tag is manila with ink type in both themes.

## Typography

**Display Font:** Bricolage Grotesque, variable, with the width axis (fallback system-ui, sans-serif)
**Body Font:** Bricolage Grotesque at normal width (fallback system-ui, -apple-system, "Segoe UI", sans-serif)
**Label/Mono Font:** Courier Prime 400 and 700 (fallback ui-monospace, monospace)

**Character:** One grotesque in two voices, squeezed and heavy for headings and relaxed for reading, set against a typewriter that handles every fact. The contrast is poster against ledger.

### Hierarchy
- **Display** (800, width 78, clamp(50px, 6.6vw, 96px), line-height 0.92, -0.025em): landing headlines only. The second landing size is clamp(42px, 5.2vw, 76px). One or two words may be set in Something Blue.
- **Headline** (800, width 78, 2.5rem, line-height 1, -0.02em, balanced wrap): the one page title on every app screen.
- **Title** (700, width 88, 1.1875rem, line-height 1.2, -0.01em): section headings and sheet titles.
- **Body** (400, 1rem, line-height 1.5): UI text and prose; ledes in `ink-soft`, capped near 60ch. Landing prose runs 17px at 1.55, capped at 46ch. Emphasis is weight 500 to 650, never italics.
- **Button** (600, 0.9375rem; 0.875rem for small): sentence case, never uppercase.
- **Label** (Courier Prime 400, 0.8125rem, sentence case, `ink-soft`): names a field, directly above it.
- **Caption** (Courier Prime 400, 0.75rem, 0.08em, uppercase, `pewter`): the typed line on a tag above its figure, a column label above a figure, a date group in a list, the name typed on a sheet.
- **Figure** (Courier Prime 700, tabular numerals): amounts, counts, dates. The hero figure is 2.5rem at 1.1.

### Named Rules
**The Typewriter Rule.** If it is a count, a date or an amount, it is Courier Prime with tabular numerals. If it is a sentence, it is not.

**The No Kicker Rule.** Nothing sits above a heading. The uppercase caption labels a figure, a field, a tag or a group of rows; it is never a small line over a page title or section title.

**The One Display Voice Rule.** Headings are weight 800 at width 78, or 700 at width 88 for section titles. No serif, no italic, no third face.

## Layout

On phones and tablets (under 1024px) a sticky cloth band 56px tall carries, left to right, the hexafoil charm (Home), Plan, Explore, then on the right the still-flexible money tag, a round add button and the account button. Under Plan or Explore a row of tabs sits on a `linen-deep` strip and scrolls sideways on a phone with a fade at the right edge. From 1024px the band turns into the book's spine: a 240px cloth column down the left edge, full height, with the wordmark, the still-flexible tag, Home, every Plan and Explore section listed under its own heading, and Add and the account at the foot; a running stitch follows its right edge. There is no hamburger menu at any width.

Content runs in one column capped at 768px with 16px side padding on phones and 24px from 640px. From 1024px the screen becomes the book: the ground turns to cloth and the content sits on a linen leaf beside the spine (filling the width beside the spine inside a wedding, max 944px on the small public screens; 6px corners, a stitched border inset 12px, the deep book shadow). A screen keeps the 768px reading measure unless its root is `.page-wide`; then it may use up to 112rem and open into columns with container queries on `.app-content`: `@split` (52rem, about a 1280px laptop) splits main content from a 21 to 24rem rail (Home, Budget, Guests, The Day, Wedding book, category and vendor pages), and `@5xl` (64rem) lays To-do's Now, Next and Later side by side. On a phone the reading order never changes: rails come after the main column, or are placed with grid columns so their markup order stays the phone order. Forms and reading pages (settings, people, a household, a guide) stay at the reading measure. Small public screens (start, help, invite) use the same band with just the wordmark; pages a guest sees (RSVP, address collection) carry a 12px strip of cloth along the top instead.

The landing is the book opened flat: spreads up to 1440px wide on a cloth frame, one page on phones and two facing pages from 900px, with an inner shadow at the gutter and the stitch running around the outside of each page.

Spacing follows a 4px scale (4, 8, 12, 16, 24, 32, 48). Rhythm is by grouping: 8px between sheets in a list, 24px under a page title, wider gaps between sections. Rows inside a sheet are separated by a 1px `line` rule rather than by separate cards. Touch targets are 44px for buttons and fields, 40px for round symbol buttons, 36px for small buttons and pills.

## Elevation & Depth

Depth is physical and shallow: things lie on other things. Paper lies on linen with a short ink shadow, a tag lies on paper, the leaf lies on the cover. Shadows are ink-tinted (`rgb(30 36 48)`), tight, and never blurred into a glow, with one exception: the primary action carries a soft blue cast so it reads as the one raised thing on the page. Texture does as much work as shadow; cloth and linen are distinguished by weave, not by lift.

### Shadow Vocabulary
- **Paper** (`0 1px 2px rgb(30 36 48 / 0.14), 0 4px 10px rgb(30 36 48 / 0.07)`): every sheet on the page.
- **Float** (`0 6px 14px rgb(30 36 48 / 0.18), 0 1px 2px rgb(30 36 48 / 0.22)`): menus, and landing swatches and prints.
- **Tag** (`0 1px 2px rgb(30 36 48 / 0.18)` small, `0 4px 10px rgb(30 36 48 / 0.18)` large): manila tags.
- **Band** (`0 2px 6px rgb(30 36 48 / 0.22)`): under the cloth band.
- **Book** (`0 24px 60px rgb(0 0 0 / 0.35)`): the leaf on the cover, landing spreads, and dialogs.
- **Primary** (`0 8px 20px rgb(53 80 196 / 0.28)`): under the primary button and the primary round button only.
- **Pin** (`0 3px 4px rgb(0 0 0 / 0.3)`): under a brass pin.

### Named Rules
**The Lying Flat Rule.** Nothing hovers. A shadow says what an object is resting on; it does not change on hover. Hover changes colour, press moves the button down 1px.

**The Stitched Is Flat Rule.** A stitched panel has no shadow. It is part of the page, waiting to be written on, not a sheet laid on top.

## Shapes

Two families, kept apart by what they mean. Paper is nearly square: sheets at 6px, checkboxes and small marks at 4px, inputs square at the bottom with 3px top corners over a heavier ink rule. Anything you press is fully round: buttons, toggles, name pills and symbol buttons are pills or circles. A stitched panel is the one soft rectangle at 10px, because thread does not turn a sharp corner.

Tags have their own silhouette: square on the punched side and rounded on the far side (2px 7px 7px 2px small, 3px 9px 9px 3px large), with a round hole filled with the page colour and ringed in `manila-edge`. Ribbons are square-ended bars that finish in a fishtail notch (a 6px V cut by clip-path; 9px on the landing). Landing swatches have pinked zigzag top and bottom edges.

Lines carry meaning: 1px solid `line` is a paper edge or a row divider, 1.5px solid ink is something pressable or writable, 2px dashed blue is a stitch.

### Named Rules
**The Stitch Rule.** Anything the couple fills in or adds to is edged with the blue running stitch: forms, empty states that invite an entry, the header of a dialog, the border of the page itself.

**The Ring And Box Rule.** An action still to do rests as an empty ring and shows its check on hover, focus or press, turning sage. A task is a square box you tick. The two are never swapped.

**The Pills Act, Tags Label Rule.** A punched manila tag carries money or a status and is never a button in the body of a page. Names, filters and toggles are plain pills.

## Components

### Buttons
Round, confident, and few per screen.
- **Shape:** full pill (999px), 44px tall, 20px side padding; small is 36px with 14px padding.
- **Primary:** Something Blue with white text and the blue cast shadow; hover `blue-hover`; press moves down 1px. One per view.
- **Secondary:** transparent with a 1.5px ink outline; hover inverts to ink with page-coloured text.
- **Quiet:** blue text with no box, 36px tall; hover adds an underline 2px thick in brass.
- **Danger:** transparent with a 1.5px clay outline; hover fills clay with white text.
- **Symbol buttons:** 40px circles (32px small) with the same outline-and-invert behaviour; a quiet variant with no outline and a Blue Wash hover; a primary variant in blue. Each has an accessible name and a title.
- **Done ring:** a symbol button whose check is invisible at rest. Hover, focus or press shows the check and fills sage. The primary version (the next thing to do) shows its check from the start.
- **Disabled:** 55% opacity, no shadow.
- **Focus:** a 3px brass outline offset 2px on everything; on cloth the ring lightens to `brass-highlight`.

### Tags
Typed labels on manila stock.
- **Style:** `manila` ground, ink Courier Prime at 0.8125rem, 26px tall, punched hole on the left, small tag shadow.
- **Variants:** muted (`linen-deep`, for neutral states), success (`sage-soft` with sage text), brass (`tag-flexible`, for estimates and "still flexible").
- **Big tag:** a headline figure with its caption typed above; the still-flexible tag in the band and on Home uses the `tag-flexible` stock and tilts 2 degrees on hover. It is the one tag that links, and it links to the budget.

### Pills
- **Toggle pill:** 36px, paper ground, 1.5px `line` border, Bricolage 500. Hover darkens the border to ink. Selected (pressed or current) fills ink with page-coloured text.
- **Name pill:** a person's name you can pick up: 1px `line` border, paper ground, 0.875rem; selected fills ink.

### Cards / Containers
- **Sheet:** `card` ground, 1px `line` edge, 6px corners, Paper shadow, 16px by 18px padding. A sheet that links tints toward Blue Wash on hover.
- **Rows:** lists live inside one sheet, divided by 1px rules.
- **Pinned slip:** a sheet with a 14px brass pin overlapping its top edge, 18px from the left. Used for the next things to do.
- **Stitched panel:** paper ground, 2px dashed stitch, 10px corners, no shadow.
- **Dialog:** a sheet rising from the bottom on phones and centred from 640px, 10px corners, Book shadow, a stitched rule under its title, over a `cloth-deep` scrim at 55%.

### Inputs / Fields
- **Style:** a ruled line to write on. 44px tall, 1px `line` border with a 1.5px ink bottom rule, 3px top corners, a ground halfway between page and paper. On the landing the field is the bare ink rule alone.
- **Label:** Courier Prime above the field, sentence case.
- **Focus:** the bottom rule turns blue and doubles (a 2px blue line beneath); no brass ring on fields.
- **Checkbox:** a 22px box with a 1.5px ink outline and 4px corners; checked fills blue with a pen-drawn tick that scales in.
- **Select:** the same field with a drawn chevron.
- **Error:** a line of clay text under the field.

### Navigation
- **Cloth band:** woven `cloth`, 56px, with a 2px dashed linen stitch 3px above its lower edge. Places are 0.95rem weight 600 in `on-cloth-muted`; hover adds a 10% white wash; the current place is a linen pill with ink text.
- **Add:** a 36px linen circle with a blue plus, opening a sheet of things to add.
- **Account:** a 36px outlined circle with an initial; its menu is a 240px sheet with the Float shadow and Blue Wash row hovers.
- **Tabs:** 0.875rem weight 500 in `pewter` with a 16px symbol; the current tab is ink, weight 600, with a 3px blue underline and a blue symbol.
- **Back:** a quiet button with a left arrow and the name of where it goes.

### Ribbons (signature)
Budget and progress bars are cut ribbon laid against a faint rule. The track is 14px, square, `line` at 55%. The committed ribbon is blue twill (diagonal 2px stripes) ending in a fishtail. Paid is sage with a dot weave. Over plan is brass check. A pale blue band marks the typical range and a dashed ink mark shows the plan.

### Symbols
Lucide icons at stroke 1.75, 14px beside a value, 16px in tabs and menus, up to 22px in pick lists. A symbol replaces a repeated word (calendar for date, pin for place, people for guests, arrow for back or go) and always keeps a spoken name through screen-reader text or an aria-label. Resting symbols are `pewter`.

### Landing showpieces
Pinked fabric swatches (blue twill, blush ribbon, sage dot, brass check, ticking, linen) pinned at slight angles; manila tags on string that swing once (700ms) when their price changes; prints with a typed caption; a tape measure; a sewn care label. Swatches settle onto their pins once on load (900ms). These belong to the landing and are not app components.

### Motion
State changes take 150ms on `cubic-bezier(0.2, 0.7, 0.2, 1)`; 250ms is available for larger moves. Reduced motion removes every animation and transition.

## Do's and Don'ts

### Do:
- **Do** put the cloth on every screen (the band on phones and tablets, the spine from 1024px) and let the page be linen; on screens 1024px and wider, lay the page on the cover as a stitched leaf and give working screens columns instead of a stretched phone column.
- **Do** set every count, date and amount in Courier Prime with tabular numerals.
- **Do** edge anything the couple fills in with the 2px dashed blue stitch.
- **Do** use a punched manila tag for a money figure or a status, and a plain pill for a name, a filter or a toggle.
- **Do** show over plan in brass (`brass-deep` text, brass-check ribbon).
- **Do** rest an action still to do as an empty ring, and draw a task as a square box.
- **Do** use Lucide symbols at stroke 1.75 and give every one a spoken name.
- **Do** take colour, type, radius and shadow from the tokens, and the brand name from `src/lib/brand.ts`.
- **Do** keep one primary button per view, with the blue cast shadow reserved for it.
- **Do** keep tags manila in the dark theme.

### Don't:
- **Don't** show money in red, in either theme. Clay is for destructive actions and real errors.
- **Don't** use brass as a button fill, a surface or body text. It is pins, the focus ring, a dot, an underline, and over plan.
- **Don't** put a kicker or small uppercase line above a page title or section title.
- **Don't** make a tag pressable in the body of a page, or dress a name or filter as a punched tag.
- **Don't** round a sheet beyond 6px or float it on a blurred shadow; paper is nearly square and lies flat.
- **Don't** add a serif, an italic, or a third typeface.
- **Don't** set buttons or headings in uppercase; uppercase belongs to the typed caption alone.
- **Don't** restyle the couple's public wedding website with this system; it keeps its own themes.
- **Don't** replace the dark 3D stages of Table Studio and Attire Studio with linen; only their controls follow the kit.
- **Don't** retype the wordmark; it is supplied artwork.
