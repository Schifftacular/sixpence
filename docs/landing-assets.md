# Landing page assets (provenance)

Rasters in `public/landing/`, used by the marketing page at `/` (`src/app/page.tsx`).

| File | Source | Notes |
|---|---|---|
| `table-studio.jpg` | Screenshot of the app's Reception Table Studio (place-setting step), taken Dec 2026 from the prototype running on fictional demo data; cropped to the 3D view with ffmpeg. Original in the project's `prototype-screens/table-studio/a-setting.png`. | No names or real wedding data visible. Recapture when the Studio changes. |
| `attire-gown.jpg` | Screenshot of the app's Attire Studio (gown, silhouette step), phone size, Dec 2026, from the prototype; top 400px cropped. Original: `prototype-screens/attire-studio/gown-phone.png`. | No names or real wedding data visible. |

Fabric swatches, pins and tags are CSS (`src/components/landing/landing.css`), not images. All money figures on the page are either the fictional sample wedding (`supabase/seed.sql`) or computed from The Knot 2026 Real Weddings Study (`src/lib/plan/cost.ts`).
