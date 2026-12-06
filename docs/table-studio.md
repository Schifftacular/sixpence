# Reception Table Studio: UX overhaul proposal

> **Build notes (Dec 5, 2026).** This is the spec for `/w/[id]/studio`. Decisions taken on the four open questions at the end:
> - **Overrides:** built in from phase 1 as a mode switch, *Every table* or *Just this one* (tap a table or a chair). It is part of the design model (`overrides.tables`, `overrides.seats`), not a later add-on.
> - **Photo export:** works, because the studio runs in Sixpence rather than an artifact viewer ("Picture" saves a JPEG of the current view). Video is not built.
> - **Haptics:** a short vibration where the browser allows it (Android). iPhone browsers don't, so feedback there is visual.
> - **Tableware, chairs and flowers:** generated in code, like everything else in the scene, so nothing needs an account or licence. Poly Haven is not used.

Dec 4, 2026

## The concept: the table is the menu

The studio drops its tab panels and makes the 3D table the interface: you tap the thing you want to change, and only that thing's choices appear. Today the studio shows about 120 controls across nine tabs; the proposal shows 3 to 6 at any moment.

Five rules carry the whole design:

1. **Tap the thing itself.** Hotspot dots sit on the cloth, a place setting, the centerpiece, a candle, a chair and the room. Tapping one flies the camera to it and opens only its choices.
2. **One decision at a time, in a fixed first-run order.** A seven-dot step rail runs Venue, Table, Linens, Place setting, Centerpieces, Lighting, Reveal. Big choices come first because they constrain small ones. Every step is skippable, and after the first run any hotspot can be tapped in any order.
3. **Curated first, fine-tune second.** Each step opens a thumb-reach tray of 3 to 6 large options with live preview. Sliders, custom colors and the full catalog sit behind "Fine-tune" and "See all". Material comes before color.
4. **Never blank, never stuck.** Every step starts from a styled default. Changes apply to every seat and table unless you say otherwise. Undo is always on screen, and nothing commits until you choose to save.
5. **A finale worth sharing.** The last step dims the house lights, lights the candles and orbits the table, then offers a guest's-eye photo, saved variants to compare, and the shopping list.

The interface chrome fades while you orbit, and feedback stays proportionate: a small settle when linen changes, the big flourish only at the reveal.

## What the research found

Five agents each studied one family of games and reported the interface patterns worth taking and the complaints worth avoiding. The patterns below are the ones the concept is built on.

| Pattern | Seen in | What we take |
| --- | --- | --- |
| Hotspots on the scene open a small tray for that slot | [Design Home](https://ea.com/games/design-home/faq/design-challenges), [Redecor](https://naavik.co/deep-dives/redecor-playtika-reverse-midas-touch/) | The table is the menu; unfilled dots double as progress |
| A fixed order from broad to fine | [Elden Ring](https://eldenring.wiki.fextralife.com/Character+Creation), [Dragon's Dogma 2](https://www.videogamer.com/guides/dragons-dogma-2-character-creation-settings) | The seven-step rail |
| Presets first, sliders behind "Adjust" | Elden Ring, [Forza](https://support.forza.net/hc/en-us/articles/360005306774-FH3-Painting-Designs-and-Vinyls), [Baldur's Gate 3](https://80.lv/articles/larian-explained-why-there-are-no-face-sliders-in-baldur-s-gate-3) | 3 to 6 curated options, then Fine-tune |
| Finish is its own category, chosen before color | Forza, [Need for Speed Heat](https://ea.com/games/need-for-speed/need-for-speed-heat/news/nfs-tips-and-tricks-design-your-car-like-a-pro) | Fabric, metal and glaze chips before swatches |
| Start from a finished room, then edit | [The Sims 4 styled rooms](https://gameranx.com/updates/id/23829/article/the-sims-4-livestream-details-build-mode-styled-rooms-and-more) | Styled tables; never a blank start |
| One mechanic introduced at a time | [Zelda: Breath of the Wild](https://gamedeveloper.com/design/breath-of-the-wild-s-montessori-method), [Portal](https://gamedeveloper.com/design/analysis-of-game-concepts-and-player-learning-in-portal) | Each step shows only its own controls |
| An action bar only on the selected object; duplicate keeps stamping | [Planet Coaster](https://planetcoaster.com/player-guides/building-your-park) | Tap-to-stamp placement with a five-button bar |
| Line and circle modes with a count stepper and ghost preview | [Cities: Skylines 2 Line Tool](https://github.com/phillycheeze/LineTool-CS2) | Row and Ring replace the repeat toggles |
| Mirror shown as a visible plane | [Dreams](https://docs.indreams.me/en/create/resources/edit-mode-guide/sculpt/guides) | A glowing axis line whenever mirror is on |
| Two verbs plus undo | [Townscaper](https://www.gamedeveloper.com/game-platforms/how-townscaper-works-a-story-four-games-in-the-making) | Tap to place, undo always visible |
| Photo mode with mood presets and a camera path | [Ghost of Tsushima](https://blog.playstation.com/2020/07/16/ghost-of-tsushima-photo-mode-gallery-and-tips-guide/) | The Reveal step |
| Before and after shown back to back | [Project Makeover](https://naavik.co/deep-dives/project-makeover-fall-from-grace/) | A before/after wipe at the reveal |

The complaints to design against were consistent across games:

- Menus inside menus and separate build and edit modes ([Planet Coaster 2 forum](https://forums.frontier.co.uk/threads/ui-ux-planet-coaster-and-zoo-1-vs-2.629417)).
- Long cluttered catalogs and a junk "Misc" bin ([Sims 4 forum](https://forums.ea.com/discussions/the-sims-4-feedback-en/hoarders-the-problem-with-buildbuy/12516479)).
- Colors bundled per item so one tone dictates the scheme ([Sims 4 forum](https://forums.ea.com/discussions/the-sims-4-feedback-en/split-swatches-for-the-build-buy-catalog/12590463)).
- Creator lighting that does not match the final scene ([Cyberpunk 2077 review](https://kotaku.com/cyberpunk-2077-s-character-creator-the-kotaku-review-1845882374)).
- Hidden move and rotate gestures with no undo ([IKEA Kreativ critique](https://ixd.prattsi.org/2024/02/design-critique-ikea-kreativ-ios-app/)).
- Automation with no manual override ([Tiny Glade review](https://www.pcgamer.com/uk/games/city-builder/tiny-glade-review/)).

The agents could not find usable sources for Dorfromantik, Journey, Alto's Odyssey, Genshin Impact or Forza's photo mode, so nothing here rests on those.

## The journey for each area

Each journey below was designed by its own agent against the shared concept. Every option in today's studio stays reachable; what changes is when it appears.

### Start and venue

- **First 5 seconds.** No splash or sign-up. The studio opens on a fully dressed Candlelit Classic table in a slow orbit, with six cards in the tray: the five looks and "Surprise me".
- **Pick a look.** Tapping a card restyles the whole table in a half-second crossfade. Each look carries its own venue and dimmer level. The button reads "Start with this".
- **Venue.** The camera pulls back to a wide shot. The tray shows five thumbnails (four photographed venues and Studio) and one "House lights" slider. Studio adds floor and uplight colors under Fine-tune.

### Table and seating

- **Entry.** High three-quarter view of one table, with a pinned chip such as "120 guests · 15 tables · 24 in each".
- **Sequence.** Guests (50, 80, 120, 150, 200 or a stepper), then shape as four silhouette cards, then size and seats as paired presets ("60 in · 8", "8 ft · 8"), then chair, frame finish and cushion.
- **Fine-tune.** Exact diameter, length, width, seats per table and a typed guest count.
- **On the table.** Drag an edge handle to resize, snapping to rental sizes. Drag along the seat ring to add or remove chairs. Tap a long table's end to seat it.
- **Automatic.** Resizing adjusts seats to hold about 24 in per guest. The remainder is stated plainly ("14 tables of 8, 1 of 6"). The comfort readout warns but never blocks.
- **Rule.** Guests, size and seats are coupled, so they never appear as three independent sliders.

### Linens

- **Entry.** Low three-quarter view showing the full drop. Three sub-hotspots: hem (cloth), table centre (second layer), napkin.
- **Sequence.** A one-tap look (Classic Ivory Linen, Blush Satin, Moody Velvet, Bare Wood + Gauze Runner, Sequin Glam Overlay). Then cloth: drop, fabric, six venue-matched swatches. Then layer: none, runner, overlay. Then napkin fold and color.
- **Fine-tune.** Custom colors, all 14 swatches, sequin and gauze, runner width.
- **On the table.** Drag the hem up or down to snap between floor, lap and bare. Pinch the runner to set its width. Swipe the napkin to cycle folds. Touching a fabric chip pushes the camera in so the weave is readable.
- **Automatic.** Changing the cloth color re-suggests runner and napkin colors. Any color picked by hand is locked and is never overwritten.

### Place setting

- **Entry.** The camera flies to one hero seat, with neighbours in soft focus so "applies to all" is visible. Four sub-hotspots: flatware, plate stack, glasses, paper.
- **Sequence.** A whole-setting look (Classic Gold, Modern Black, Garden Rattan, Vintage Brass, Minimal Steel). Then metal. Then flatware style with a 2/3/5 piece count. Then charger and glaze. Then glasses. Then menu and place cards.
- **Fine-tune.** Handle accent, placement, dessert pair, plate rim, glass tint and rim, custom glaze.
- **On the table.** Drag flatware onto the plate to bundle it. Tap ghost outlines to add a glass or the dessert pair.
- **Automatic.** One metal is linked across flatware, charger, plate rim and glass rim; a link icon breaks it per slot. The default glaze contrasts with the linen.

### Centerpieces

- **Entry.** A seated-guest view of one centerpiece and two place settings, so scale and sightline read at once.
- **Sequence.** Type (low floral, tall floral, garland, bud vases, blossom tree, then "See all"). Then form for that type. Then bloom style. Then palette, with "Matches your linens" first. Then fullness. Then "Mix in a second type" or Done.
- **Fine-tune.** Individual bloom colors, foliage, scale, vessel finish, heights, garland width, and the trailing, crystal and votive toggles.
- **On the table.** Drag a tall piece's top to set its height while an eye-line ghost shows. Pinch to scale.
- **Automatic.** One centerpiece for every four guests. Garland by default on long tables, low floral on round. Tall pieces between 14 and 24 in at the bloom line get a "blocks conversation" chip with a one-tap fix. A second type inherits blooms, palette and fullness, so nothing is asked twice.

### Lighting

- **Entry.** The room fades to evening, about 25% brightness, and the default recipe is already lit.
- **Sequence.** A mood recipe (Candlelit Classic, Garden Glow, Modern Minimal, Grand Romance, Rustic Bistro). Then overhead, with the camera tilting up. Then lights on the table, which hands off to the placement tool. Then glow: flame color, flicker or steady, dimmer.
- **Fine-tune.** Taper height, mixed holder heights, custom wax color, custom finishes.
- **Automatic.** The recipe is pre-picked from the venue. Holder finish inherits the flatware metal. A recipe replaces only what a recipe placed, never lights set by hand. The dimmer has a floor so linens and controls stay readable.

### Placing centerpieces and lights

- **Default.** The table opens already dressed. One strip holds the 13 items. Tap an item to arm it, then tap the table; it stays armed, so each further tap places another.
- **Selected item.** A floating bar with five buttons: Rotate, Duplicate, Repeat, Mirror, Delete. Moving is not a button; you drag the item.
- **Repeat.** Row or Ring with a "− 5 +" stepper. Copies appear as translucent ghosts, evenly spaced, and turn solid on Done. Row is the default on long and oval tables, Ring on round and square.
- **Mirror.** A glowing axis line appears on the table while mirror is on. Tap again for the second axis.
- **Orbit or drag.** A touch that starts on an item moves it. A touch on cloth or empty space orbits. Two fingers always orbit and zoom.
- **Guides.** Centre line and equal-spacing ticks appear only during a drag.
- **Linked copies.** A chain badge marks them. Long-press one copy to unlink it and move it alone. Auto-arrange is a single undoable step and never re-runs by itself.

### Reveal, photo and shopping list

- **Reveal.** The controls fade and cinema bars slide in. A six-second camera path runs wide, sweeps the table and ends at a guest's-eye view from a seat. A before/after wipe against the starting look follows.
- **Then three buttons.** Photo, Save, Get list. "Keep editing" is always present; the reveal is never a submit.
- **Photo.** Shot chips (guest seat, overhead, hero, detail) and the same mood presets as the Lighting step, so the photo matches the design.
- **Saved designs.** Autosave is always on. Save creates a named variant. "Variations" generates three neighbours of the current design. Compare shows two variants from the same camera.
- **Shopping list.** A sheet over the dimmed scene, grouped by Linens, Place setting, Centerpieces and Lighting, with quantities multiplied by the table count. Tapping a row flies the camera to that item.
- **Returning.** The studio opens on the last design with hotspots on everything, and the step rail collapses to a small chip.

## Build order and open decisions

The recommended build is four phases, each published and usable by itself, so the direction can be corrected before the next one starts.

1. **The shell, Table and Linens.** Full-screen scene, step rail, bottom tray, camera fly-to and hotspots, with the first two journeys moved onto it. This proves the concept on a phone.
2. **Place setting, Centerpieces and Lighting.** Whole-setting looks, the linked metal, centerpiece types and lighting recipes.
3. **The placement tool.** The five-button bar, Row and Ring ghosts, the mirror axis line and unlinking.
4. **Start, Reveal and the shopping list.** Look picker, the reveal camera path, photo shots, saved variants and compare.

Four things in the journeys do not exist in the studio today and need a decision:

- [ ] **Per-item and per-table overrides.** Today every taper, plate and table shares one style. The journeys assume "this one only" exists. Include it, or defer it?
- [ ] **Photo and video export.** The page runs inside Claude's artifact viewer, which blocks downloads and the share sheet. Photo mode can frame the shot for a phone screenshot; saving an image or video file needs the studio hosted elsewhere or installed as an app.
- [ ] **Haptics.** Snap ticks and material haptics were recommended, but iPhone browsers do not expose vibration to web pages. They would be visual and audio only.
- [ ] **Tableware, chairs and flowers.** The venues, fabrics, woods, chandelier, candelabra, lanterns and vases are now scanned assets from Poly Haven. Plates, flatware, glassware, Chiavari chairs and flowers are still generated shapes, because Poly Haven has none. Fab (Quixel Megascans) and Sketchfab have them but need an account and a licence check before they can ship on a public page.

## Build notes (December 5, 2026)

All four phases are built at `/w/[id]/studio`.

- **Overrides:** included as a core mode ("Every table / Just this one") on linens, chairs, place setting, centerpieces and lighting.
- **Photo:** saved as a JPEG download in four shots (guest seat, overhead, hero, detail). No video.
- **Haptics:** Android only; iPhone gets the visual snap.
- **Models:** every plate, glass, flower and candle is generated in code. Nothing is downloaded.
- **Simplified:** pieces are rotated, duplicated, repeated and mirrored with the floating bar, not pinch gestures. The step rail stays open on return visits.
- **Saved versions:** up to 24 per wedding, with side-by-side compare and three variations of the current design.
