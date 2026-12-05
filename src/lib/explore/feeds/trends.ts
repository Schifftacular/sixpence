// Trend collections. Trend names are facts from Pinterest's annual report (cited and linked);
// descriptions are ours, and photos come from the licensed photo sources, not from Pinterest.
export const TREND_SOURCE = { name: "Pinterest Wedding Trends Report 2026", url: "https://newsroom.pinterest.com/news/wedding-trend-report-2026/", date: "April 28, 2026" };

export type Trend = { key: string; name: string; ours: string; query: string; tip: string };

export const TRENDS: Trend[] = [
  { key: "rooted-romance", name: "Rooted Romance & Ethereal Shimmer", ours: "Earthy greenery and natural textures with a little sparkle: moss, candles, sheer fabric, soft metallics.", query: "ethereal greenery candlelit wedding", tip: "Candles and greenery cost less than big floral installs." },
  { key: "unexpected-venues", name: "Unexpected Venues", ours: "Libraries, greenhouses, museums, restaurants and backyards instead of a classic ballroom.", query: "greenhouse wedding", tip: "Non-wedding venues can be cheaper, but check what rentals you'll need to bring in." },
  { key: "sensory", name: "Messy Coquette Decor and Sensory Styling", ours: "Bows, ribbons, layered linens, scent and music planned as carefully as the flowers.", query: "bows ribbons wedding decor", tip: "Ribbon and bows are an inexpensive way to dress chairs and bouquets." },
  { key: "quirky-cakes", name: "Quirky Cakes", ours: "Vintage piped cakes, bold colors, cakes with personality instead of tall white tiers.", query: "vintage piped wedding cake", tip: "A small showpiece cake plus a sheet cake in the kitchen keeps cost down." },
  { key: "analog", name: "Analog Activities & Keepsakes", ours: "Film cameras, audio guestbooks, typewriter notes and live painters.", query: "film camera wedding guests", tip: "Disposable cameras on tables are cheaper than a photo booth." },
  { key: "nostalgic-tech", name: "Nostalgic Tech Touches", ours: "Camcorder footage, flip phones and retro photo effects alongside the pro photographer.", query: "retro camcorder wedding", tip: "Ask a friend to film on a camcorder for a fun second angle." },
  { key: "alt-bouquets", name: "Alt Bouquets", ours: "Single stems, fruit, ribbons, dried flowers or no bouquet at all.", query: "single stem bridal bouquet", tip: "Single stems and dried flowers cut flower costs a lot." },
  { key: "alt-bride", name: "Alt-Bride Styling Touches", ours: "Colored dresses, separates, capes and bold accessories.", query: "colorful wedding dress", tip: "Separates can be re-worn, which makes them better value." },
  { key: "accessories", name: "Bridal Accessories Edit", ours: "Statement veils, gloves, hair bows and jewelry doing the work.", query: "bridal veil gloves accessories", tip: "A simple dress with bold accessories often costs less than an ornate dress." },
  { key: "mens-jewelry", name: "A Moment for Men's Jewelry + Silver Steps In", ours: "Pearls, chains and silver for grooms and the wedding party.", query: "groom silver jewelry wedding", tip: "Silver is far cheaper than gold for gifts and accents." },
  { key: "convertible", name: "Convertible Ceremony Styles", ours: "One outfit for the ceremony that changes for the party: detachable skirts, sleeves, overlays.", query: "convertible wedding dress", tip: "One convertible look can replace buying a second dress." },
  { key: "iridescent", name: "Iridescent Tailoring", ours: "Suits with sheen and pearlescent fabrics.", query: "iridescent suit wedding", tip: "Renting a statement suit is a fraction of buying one." },
  { key: "soft-drama", name: "Soft-Drama Hair and Full-Glam Makeup", ours: "Polished, soft hair with fuller makeup that photographs well.", query: "bridal hair soft glam", tip: "Book a trial so you know what you're paying for." },
  { key: "before-i-do", name: "Before I Do", ours: "More attention to the moments before the ceremony: getting ready, first looks, letters.", query: "wedding first look", tip: "A first look can free up time for photos without adding cost." },
];
