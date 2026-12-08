// Trend names are facts from Pinterest's annual report, cited and linked. We add no descriptions or
// tips of our own: each trend opens a photo search on the licensed sources, and trend stories come
// from wedding blogs' RSS feeds.
export const TREND_SOURCE = { name: "Pinterest Wedding Trends Report 2026", url: "https://newsroom.pinterest.com/news/wedding-trend-report-2026/", date: "April 28, 2026" };

export type Trend = { key: string; name: string; query: string };

export const TRENDS: Trend[] = [
  { key: "rooted-romance", name: "Rooted Romance & Ethereal Shimmer", query: "ethereal greenery candlelit wedding" },
  { key: "unexpected-venues", name: "Unexpected Venues", query: "greenhouse wedding" },
  { key: "sensory", name: "Messy Coquette Decor and Sensory Styling", query: "bows ribbons wedding decor" },
  { key: "quirky-cakes", name: "Quirky Cakes", query: "vintage piped wedding cake" },
  { key: "analog", name: "Analog Activities & Keepsakes", query: "film camera wedding guests" },
  { key: "nostalgic-tech", name: "Nostalgic Tech Touches", query: "retro camcorder wedding" },
  { key: "alt-bouquets", name: "Alt Bouquets", query: "single stem bridal bouquet" },
  { key: "alt-bride", name: "Alt-Bride Styling Touches", query: "colorful wedding dress" },
  { key: "accessories", name: "Bridal Accessories Edit", query: "bridal veil gloves accessories" },
  { key: "mens-jewelry", name: "A Moment for Men's Jewelry + Silver Steps In", query: "groom silver jewelry wedding" },
  { key: "convertible", name: "Convertible Ceremony Styles", query: "convertible wedding dress" },
  { key: "iridescent", name: "Iridescent Tailoring", query: "iridescent suit wedding" },
  { key: "soft-drama", name: "Soft-Drama Hair and Full-Glam Makeup", query: "bridal hair soft glam" },
  { key: "before-i-do", name: "Before I Do", query: "wedding first look" },
];
