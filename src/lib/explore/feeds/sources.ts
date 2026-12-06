// Every outside source Ideas uses, with its license and credit, shown on the Sources page.
// `env` lists the setting that turns a source on; sources with none are always on.
export type SourceInfo = { key: string; name: string; url: string; gives: string; license: string; env?: string; shelf: string };

export const SOURCES: SourceInfo[] = [
  { key: "unsplash", name: "Unsplash", url: "https://unsplash.com/?utm_source=sixpence&utm_medium=referral", gives: "Inspiration photos", license: "Unsplash License; photos hotlinked with photographer credit", env: "UNSPLASH_ACCESS_KEY", shelf: "Photos" },
  { key: "pexels", name: "Pexels", url: "https://www.pexels.com", gives: "Inspiration photos", license: "Pexels License; photographer credit and a link to Pexels", env: "PEXELS_API_KEY", shelf: "Photos" },
  { key: "openverse", name: "Openverse", url: "https://openverse.org", gives: "Openly licensed photos (CC0, public domain, CC BY, CC BY-SA only)", license: "Per-image license shown on each card. This product uses Openverse but is not endorsed or certified by Openverse.", shelf: "Photos" },
  { key: "commons", name: "Wikimedia Commons", url: "https://commons.wikimedia.org", gives: "Traditions, cultural dress, flowers", license: "Per-file free license, credited on each card", shelf: "Photos and Traditions" },
  { key: "met", name: "The Metropolitan Museum of Art", url: "https://www.metmuseum.org/hubs/open-access", gives: "Historic gowns, jewelry, botanical art", license: "Open Access, public domain (CC0)", shelf: "Traditions" },
  { key: "smithsonian", name: "Smithsonian Open Access", url: "https://www.si.edu/openaccess", gives: "Historic wedding objects and photos", license: "CC0", env: "SMITHSONIAN_API_KEY", shelf: "Traditions" },
  { key: "loc", name: "Library of Congress", url: "https://www.loc.gov/free-to-use/weddings/", gives: "Vintage wedding photos and prints", license: "Free to use and reuse (public domain or no known restrictions)", shelf: "Traditions" },
  { key: "blogs", name: "Wedding blogs (RSS)", url: "https://rss.feedspot.com/wedding_rss_feeds/", gives: "Real weddings: headline, blog name and link only", license: "Links only; their photos and text stay on their sites", shelf: "Real weddings" },
  { key: "embeds", name: "Pinterest, Instagram, TikTok, YouTube, Facebook embeds", url: "https://developers.pinterest.com/docs/web-features/widgets/", gives: "Posts you paste, shown by the platform itself", license: "Platform embed terms; we store the link only", shelf: "Boards" },
  { key: "youtube", name: "YouTube Data API", url: "https://www.youtube.com", gives: "Curated video shelves", license: "YouTube API Services Terms; refreshed daily", env: "YOUTUBE_API_KEY", shelf: "Videos" },
  { key: "pinterest-trends", name: "Pinterest Wedding Trends Report 2026", url: "https://newsroom.pinterest.com/news/wedding-trend-report-2026/", gives: "Trend names (facts, cited)", license: "Cited and linked; photos come from our licensed sources", shelf: "Trends" },
  { key: "musicbrainz", name: "MusicBrainz", url: "https://musicbrainz.org", gives: "Song search", license: "Core data CC0", shelf: "Music" },
  { key: "deezer", name: "Deezer", url: "https://www.deezer.com", gives: "30-second song previews", license: "Deezer API terms; previews streamed, never stored", shelf: "Music" },
  { key: "poetrydb", name: "PoetryDB", url: "https://poetrydb.org", gives: "Public-domain poems for readings", license: "Poetry data from PoetryDB, licensed under CC BY 4.0", shelf: "Readings" },
  { key: "cocktaildb", name: "TheCocktailDB", url: "https://www.thecocktaildb.com", gives: "Signature drink recipes", license: "Free test key in development; premium key for production", env: "COCKTAILDB_API_KEY", shelf: "Drinks" },
  { key: "wikivoyage", name: "Wikivoyage", url: "https://en.wikivoyage.org", gives: "Honeymoon destination guides", license: "CC BY-SA 4.0; text credited and linked", shelf: "Honeymoon" },
  { key: "opentripmap", name: "OpenTripMap", url: "https://opentripmap.com", gives: "Sights at a destination", license: "ODbL; data © OpenTripMap, © OpenStreetMap contributors", env: "OPENTRIPMAP_API_KEY", shelf: "Honeymoon" },
  { key: "ridb", name: "Recreation.gov (RIDB)", url: "https://www.recreation.gov", gives: "Park pavilions, lodges and group sites on Venues", license: "Data Source: Recreation.gov", env: "RIDB_API_KEY", shelf: "Venues" },
  { key: "google-fonts", name: "Google Fonts", url: "https://fonts.google.com", gives: "Font pairings for invitations", license: "Open font licenses (mostly SIL OFL)", shelf: "Palettes" },
];

export function sourceOn(s: SourceInfo): boolean {
  if (!s.env) return true;
  if (s.key === "cocktaildb") return true; // dev key works outside production
  if (s.key === "smithsonian") return !!(process.env.SMITHSONIAN_API_KEY || process.env.DATA_GOV_API_KEY);
  return !!process.env[s.env];
}
