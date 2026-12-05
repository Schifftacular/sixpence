// Whole looks (the start screen), lighting recipes, and "Variations" (three neighbours of a design).
import {
  DEFAULT_DESIGN, LINEN_LOOKS, RECIPES, SETTING_LOOKS, SWATCHES, applyLinenLook, defaultCenterpiece, setClothColor, setVenue, venueFor, venueSwatches,
  type Bloom, type CpType, type Design, type Metal, type Palette, type Recipe, type VenueKey,
} from "./design";
import { reflow } from "./items";

/** Light a recipe. It replaces only what a recipe placed: lights set by hand stay as they are. */
export function applyRecipe(d: Design, r: Recipe): Design {
  const k = d.lighting.locked;
  return reflow({
    ...d,
    venue: { ...d.venue, houseLights: k.dimmer ? d.venue.houseLights : r.houseLights },
    lighting: {
      ...d.lighting, recipe: r.key,
      overhead: k.overhead ? d.lighting.overhead : r.overhead,
      ...(k.candles ? {} : { candles: r.candles, candleCount: r.candleCount, flame: r.flame, lightByHand: false }),
    },
  });
}
/** The recipe that suits a venue. */
export const recipeForVenue = (v: VenueKey): Recipe => RECIPES.find((r) => r.venues.includes(v)) ?? RECIPES[0];

export type WholeLook = {
  key: string; name: string; blurb: string; venue: VenueKey; linens: string; cloth?: string; setting: string;
  cpType: CpType | "auto"; bloom: Bloom; palette: Palette; recipe: string;
};
/** The five looks the studio opens on. Each carries its own venue and dimmer level. */
export const WHOLE_LOOKS: WholeLook[] = [
  { key: "candlelit", name: "Candlelit Classic", blurb: "Ivory linen, gold and candlelight", venue: "ballroom", linens: "classic-ivory", setting: "classic-gold", cpType: "auto", bloom: "garden", palette: "match", recipe: "candlelit" },
  { key: "garden-glow", name: "Garden Glow", blurb: "Blush satin under string lights", venue: "garden", linens: "blush-satin", setting: "garden-rattan", cpType: "auto", bloom: "wild", palette: "blush", recipe: "garden-glow" },
  { key: "modern-minimal", name: "Modern Minimal", blurb: "Charcoal, matte black, bud vases", venue: "loft", linens: "classic-ivory", cloth: "#3B3D42", setting: "modern-black", cpType: "bud", bloom: "greens", palette: "white", recipe: "modern-minimal" },
  { key: "grand-romance", name: "Grand Romance", blurb: "Sequins, tall roses, chandeliers", venue: "ballroom", linens: "sequin-glam", setting: "classic-gold", cpType: "tall", bloom: "roses", palette: "blush", recipe: "grand-romance" },
  { key: "rustic-bistro", name: "Rustic Bistro", blurb: "Bare wood, greenery, amber glow", venue: "barn", linens: "bare-gauze", setting: "vintage-brass", cpType: "garland", bloom: "greens", palette: "white", recipe: "rustic-bistro" },
];

/** Restyle everything to a look. Guests and the table's shape and size are kept; one-off changes are cleared. */
export function applyWholeLook(d: Design, look: WholeLook): Design {
  let n: Design = { ...d, overrides: { tables: {}, seats: {} }, lighting: { ...d.lighting, locked: { overhead: false, dimmer: false, candles: false }, holderMetal: null } };
  n = setVenue(n, look.venue);
  n = applyLinenLook(n, LINEN_LOOKS.find((l) => l.key === look.linens)!);
  if (look.cloth) n = setClothColor(n, look.cloth);
  n = { ...n, setting: { ...DEFAULT_DESIGN.setting, ...SETTING_LOOKS.find((s) => s.key === look.setting)!.apply } };
  n = { ...n, centerpiece: { ...n.centerpiece, cpType: look.cpType === "auto" ? defaultCenterpiece(n.table.shape) : look.cpType, cpSecond: "none", bloom: look.bloom, palette: look.palette, fullness: 2, cpHeight: 30, cpByHand: false, items: [] } };
  return applyRecipe(n, RECIPES.find((r) => r.key === look.recipe)!);
}

/** "Surprise me": a look with a twist. Pass a random number source so it can be tested. */
export function surpriseLook(d: Design, rand: () => number = Math.random): Design {
  const pickOf = <T,>(a: T[]) => a[Math.floor(rand() * a.length) % a.length];
  let n = applyWholeLook(d, pickOf(WHOLE_LOOKS));
  if (n.linens.drop !== "bare") n = setClothColor(n, pickOf(venueSwatches(n.venue.key)).hex);
  n = { ...n, centerpiece: { ...n.centerpiece, palette: pickOf<Palette>(["match", "blush", "white", "sunset", "jewel"]), bloom: pickOf<Bloom>(["garden", "roses", "wild", "greens"]) } };
  return reflow(n);
}

export type Variation = { name: string; design: Design };
/** Three neighbours of a design: each changes one family of choices and keeps the rest. */
export function variations(d: Design): Variation[] {
  const sw = venueSwatches(d.venue.key);
  const at = Math.max(0, sw.findIndex((s) => s.hex === d.linens.cloth));
  const nextCloth = sw[(at + 1) % sw.length] ?? SWATCHES[0];
  const metals: Metal[] = ["gold", "silver", "copper", "black"];
  const nextMetal = metals[(metals.indexOf(d.setting.metal) + 1) % metals.length];
  const swapCp: Record<CpType, CpType> = { low: "tall", tall: "low", garland: "bud", bud: "garland", tree: "low", none: "low" };
  const others = RECIPES.filter((r) => r.key !== d.lighting.recipe);
  const mood = others.find((r) => r.venues.includes(d.venue.key)) ?? others[0];
  const unlocked = { ...d, lighting: { ...d.lighting, locked: { overhead: false, dimmer: false, candles: false } } };
  return [
    { name: `${nextCloth.name} linens`, design: reflow(setClothColor(d.linens.drop === "bare" ? { ...d, linens: { ...d.linens, drop: "floor" } } : d, nextCloth.hex)) },
    { name: `${nextMetal[0].toUpperCase()}${nextMetal.slice(1)} metals`, design: { ...d, setting: { ...d.setting, metal: nextMetal, flatwareMetal: null, chargerMetal: null, rimMetal: null, glassMetal: null } } },
    { name: `${mood.name} mood`, design: applyRecipe({ ...unlocked, centerpiece: { ...d.centerpiece, cpType: swapCp[d.centerpiece.cpType], cpByHand: false } }, mood) },
  ];
}
export { venueFor };
