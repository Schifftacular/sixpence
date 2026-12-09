---
version: 1
slug: "src-app-app-w-weddingid-explore-vendors-page-tsx"
primary_target: "src/app/(app)/w/[weddingId]/explore/vendors/page.tsx"
related_targets: ["src/components/explore/directory/directory.tsx","src/components/explore/directory/rows.tsx","src/components/explore/directory/toolbar.tsx","src/components/explore/directory/map-view.tsx","src/app/(app)/w/[weddingId]/explore/venues/page.tsx","src/app/(app)/w/[weddingId]/explore/place/[placeId]/page.tsx","src/components/explore/place-bits.tsx"]
---

# Explore > Vendors & venues

Scope: the vendor and venue directory in Explore (hub, category pages, place page). Mode: Operate (couples browsing, often on a phone, in spare moments). Mike asked (Dec 9, 2026) for all standard filtering and sorting; list, cards or map; name, price, rating/reviews and distance as columns sortable both ways; and a vendor page with far more data: every review source and as many photos as possible. Constraints: listings are public business data (Overture) merged live with Google Places (ratings, reviews, photos, price level; never stored, credited to Google Maps and each author; Google-only results never pinned on the OpenFreeMap map); the couple picks the order, never paid; Explore content is sourced, never hand-written; saving never contacts anyone; "Play in Explore, keep in Plan".

## Direction contract
THESIS: A real directory, operated like a spreadsheet the couple controls: search, filters and a sortable table (name, rating, reviews, price, distance; click a header to sort, again to flip), switchable to cards or a map. Each vendor opens into an exhaustive profile: every photo Google has with credits, written reviews, every place they can be reviewed elsewhere, hours, contact, map and the facts.
OWN-WORLD: The Swatch book kit unchanged: linen page, paper sheets with rows, Courier Prime figures (distances, counts, prices), manila tags only for money, sage for done, brass only for pins and focus. Signature move: the map's numbered pins share numbers with the list beside it; hover a row and its pin lifts in ink, hover a pin and its row lights.
STORY: Pick a category, narrow by distance, rating, kind and toggles (weddings, price listed, has reviews, has a website), sort by what matters, compare rows, open a profile to read reviews and photos, then call, visit or save.
FIRST VIEWPORT: Title with plan and typical range, a single scroll row of categories, the toolbar (search, within, rating, kind, sort + direction, toggles, List/Cards/Map), the result count, then the table. Phone: search, Filters button, sort, view switch, then stacked rows.
FORM: Sortable directory table with cards and map views, plus a profile page with gallery, reviews, elsewhere links and a facts rail.
FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
