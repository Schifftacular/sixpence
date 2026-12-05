// Our own palettes and font pairings. Palettes seed the style pick and photo searches.
export type Palette = { key: string; name: string; season: "spring" | "summer" | "fall" | "winter" | "any"; colors: string[]; query: string };

export const PALETTES: Palette[] = [
  { key: "sage-ivory", name: "Sage and ivory", season: "spring", colors: ["#B7C4A8", "#E8E4D6", "#F7F3EA", "#8A9A7B", "#C9B79C"], query: "sage green ivory wedding" },
  { key: "blush-champagne", name: "Blush and champagne", season: "spring", colors: ["#F2D4CF", "#E9D8C4", "#FBF5EF", "#C9A88F", "#9C7B6B"], query: "blush champagne wedding" },
  { key: "dusty-blue", name: "Dusty blue and silver", season: "summer", colors: ["#8DA4BE", "#C7D3DF", "#F2F4F6", "#5E7389", "#B9BEC4"], query: "dusty blue wedding" },
  { key: "citrus", name: "Citrus garden", season: "summer", colors: ["#F3B33D", "#F28C38", "#F6E7C1", "#6E8B3D", "#FFFFFF"], query: "citrus lemon wedding decor" },
  { key: "terracotta", name: "Terracotta and rust", season: "fall", colors: ["#C0643F", "#A1462A", "#E6C3A5", "#7A5C3E", "#EFE6DA"], query: "terracotta wedding" },
  { key: "burgundy-gold", name: "Burgundy and gold", season: "fall", colors: ["#6B1E2E", "#9E3B4C", "#C9A45C", "#E9DCC4", "#2F2A26"], query: "burgundy gold wedding" },
  { key: "emerald", name: "Emerald and candlelight", season: "winter", colors: ["#1F5A44", "#2E7D5B", "#E8D9B5", "#B08D57", "#1B1B1B"], query: "emerald green wedding candles" },
  { key: "black-white", name: "Black tie", season: "any", colors: ["#111111", "#3A3A3A", "#FFFFFF", "#D9D9D9", "#B79B6C"], query: "black and white wedding" },
  { key: "lavender", name: "Lavender fields", season: "summer", colors: ["#B9A7D3", "#8E7BB5", "#EDE7F3", "#9AAE8C", "#FFFFFF"], query: "lavender wedding" },
  { key: "jewel", name: "Jewel tones", season: "winter", colors: ["#3C2A6B", "#0F5257", "#8C1C3A", "#D4A72C", "#F4EDE1"], query: "jewel tone wedding" },
];

export type FontPair = { heading: string; body: string; mood: string };
export const FONT_PAIRS: FontPair[] = [
  { heading: "Playfair Display", body: "Lato", mood: "Classic and elegant" },
  { heading: "Cormorant Garamond", body: "Montserrat", mood: "Romantic and airy" },
  { heading: "Great Vibes", body: "Lora", mood: "Script, traditional" },
  { heading: "Josefin Sans", body: "Libre Baskerville", mood: "Modern with a vintage touch" },
  { heading: "DM Serif Display", body: "DM Sans", mood: "Bold and modern" },
  { heading: "Parisienne", body: "EB Garamond", mood: "Garden party" },
];

export function googleFontsHref(families: string[]): string {
  return `https://fonts.googleapis.com/css2?${[...new Set(families)].map((f) => `family=${f.replace(/ /g, "+")}`).join("&")}&display=swap`;
}
