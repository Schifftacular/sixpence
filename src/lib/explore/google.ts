import "server-only";
import { cache } from "react";

// Google Maps ratings, reviews and photos, fetched live for the couple and never stored (Google's terms allow
// storing the place id only). Everything Google says is shown with Google Maps attribution and its authors'
// credit. Without GOOGLE_PLACES_API_KEY every function returns null and the pages simply leave it out.
// Free monthly caps (Dec 2026): Text Search Enterprise 1,000, Place Details Enterprise + Atmosphere 1,000,
// Place Photos 1,000; the IDs-only Text Search is unlimited.

const KEY = process.env.GOOGLE_PLACES_API_KEY ?? "";
export const googleConfigured = Boolean(KEY);
const API = "https://places.googleapis.com/v1";

export type GPhoto = { name: string; widthPx: number; heightPx: number; authorAttributions?: { displayName: string; uri: string; photoUri?: string }[]; googleMapsUri?: string };
export type GMoney = { currencyCode?: string; units?: string };
export type GPriceRange = { startPrice?: GMoney; endPrice?: GMoney };
export type GSummary = {
  id: string; name: string; lat: number; lng: number; rating: number | null; count: number; mapsUri: string | null;
  priceLevel: string | null; priceRange: GPriceRange | null; photo: GPhoto | null; status: string | null;
  address: string | null; website: string | null; phone: string | null; type: string | null;
};
export type GReview = {
  name: string; rating: number; relativePublishTimeDescription?: string; publishTime?: string;
  text?: { text: string; languageCode?: string }; originalText?: { text: string; languageCode?: string };
  authorAttribution?: { displayName: string; uri: string; photoUri?: string }; googleMapsUri?: string;
};
export type GDetails = GSummary & {
  reviews: GReview[]; photos: GPhoto[]; hours: string[] | null; openNow: boolean | null; editorial: string | null;
  types: string[]; intlPhone: string | null; directionsUri: string | null; reviewsUri: string | null; photosUri: string | null;
  amenities: { label: string; value: boolean }[]; payment: string[]; parking: string[]; accessibility: string[];
};

type Raw = Record<string, unknown> & {
  id: string; displayName?: { text: string }; location?: { latitude: number; longitude: number }; rating?: number; userRatingCount?: number;
  googleMapsUri?: string; priceLevel?: string; priceRange?: GPriceRange; photos?: GPhoto[]; businessStatus?: string; formattedAddress?: string;
  websiteUri?: string; nationalPhoneNumber?: string; internationalPhoneNumber?: string; primaryTypeDisplayName?: { text: string };
  reviews?: GReview[]; regularOpeningHours?: { weekdayDescriptions?: string[] }; currentOpeningHours?: { openNow?: boolean };
  editorialSummary?: { text: string }; types?: string[]; googleMapsLinks?: { directionsUri?: string; reviewsUri?: string; photosUri?: string };
  accessibilityOptions?: Record<string, boolean>; parkingOptions?: Record<string, boolean>; paymentOptions?: Record<string, boolean>;
};

const LIST_FIELDS = ["id", "displayName", "location", "rating", "userRatingCount", "googleMapsUri", "priceLevel", "priceRange", "photos", "businessStatus", "formattedAddress", "websiteUri", "nationalPhoneNumber", "primaryTypeDisplayName"];
const DETAIL_FIELDS = [...LIST_FIELDS, "reviews", "regularOpeningHours", "currentOpeningHours", "editorialSummary", "types", "internationalPhoneNumber", "googleMapsLinks",
  "accessibilityOptions", "parkingOptions", "paymentOptions", "goodForGroups", "goodForChildren", "outdoorSeating", "restroom", "allowsDogs", "reservable", "servesVegetarianFood", "liveMusic"];

async function call(path: string, fields: string[], body?: unknown): Promise<Raw | null> {
  if (!KEY) return null;
  try {
    const res = await fetch(`${API}/${path}`, {
      method: body ? "POST" : "GET",
      headers: { "X-Goog-Api-Key": KEY, "X-Goog-FieldMask": fields.join(","), ...(body ? { "Content-Type": "application/json" } : {}) },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(6000),
      cache: "no-store",
    });
    if (!res.ok) return null;
    return (await res.json()) as Raw;
  } catch {
    return null;
  }
}

function summary(p: Raw): GSummary {
  return {
    id: p.id, name: p.displayName?.text ?? "", lat: p.location?.latitude ?? 0, lng: p.location?.longitude ?? 0,
    rating: p.rating ?? null, count: p.userRatingCount ?? 0, mapsUri: p.googleMapsUri ?? null,
    priceLevel: p.priceLevel && p.priceLevel !== "PRICE_LEVEL_UNSPECIFIED" ? p.priceLevel : null, priceRange: p.priceRange ?? null,
    photo: p.photos?.[0] ?? null, status: p.businessStatus ?? null, address: p.formattedAddress ?? null, website: p.websiteUri ?? null,
    phone: p.nationalPhoneNumber ?? null, type: p.primaryTypeDisplayName?.text ?? null,
  };
}

/** Up to 60 Google Maps results for a search around a point: rating, review count, price and a cover photo. */
export const googleSearch = cache(async (textQuery: string, lat: number, lng: number, radiusKm: number): Promise<GSummary[] | null> => {
  if (!KEY) return null;
  const out: GSummary[] = [];
  let pageToken: string | undefined;
  for (let page = 0; page < 3; page++) {
    const r = await call("places:searchText", LIST_FIELDS.map((f) => `places.${f}`).concat("nextPageToken"), {
      textQuery, pageSize: 20, pageToken,
      locationBias: { circle: { center: { latitude: lat, longitude: lng }, radius: Math.min(50000, radiusKm * 1000) } },
    });
    if (!r) return page === 0 ? null : out;
    out.push(...((r.places as Raw[] | undefined) ?? []).map(summary));
    pageToken = r.nextPageToken as string | undefined;
    if (!pageToken) break;
  }
  return out;
});

/** Google's id for a business we already know, by name and town (the free IDs-only search). */
export const googleIdFor = cache(async (name: string, town: string | null, lat: number, lng: number): Promise<string | null> => {
  const r = await call("places:searchText", ["places.id", "places.displayName"], {
    textQuery: [name, town].filter(Boolean).join(", "), pageSize: 1,
    locationBias: { circle: { center: { latitude: lat, longitude: lng }, radius: 1500 } },
  });
  const hit = (r?.places as Raw[] | undefined)?.[0];
  return hit?.id ?? null;
});

const AMENITIES: [string, string][] = [
  ["goodForGroups", "Good for groups"], ["goodForChildren", "Good for kids"], ["outdoorSeating", "Outdoor seating"], ["restroom", "Restroom"],
  ["allowsDogs", "Dogs allowed"], ["reservable", "Takes reservations"], ["servesVegetarianFood", "Vegetarian food"], ["liveMusic", "Live music"],
];
const words = (k: string) => k.replace(/([A-Z])/g, " $1").toLowerCase().replace(/^./, (c) => c.toUpperCase());
const trueKeys = (o?: Record<string, boolean>) => Object.entries(o ?? {}).filter(([, v]) => v).map(([k]) => words(k));

/** Everything Google Maps has on one business: up to 5 reviews, up to 10 photos, hours, amenities. */
export const googleDetails = cache(async (id: string): Promise<GDetails | null> => {
  const p = await call(`places/${encodeURIComponent(id)}`, DETAIL_FIELDS);
  if (!p) return null;
  return {
    ...summary(p),
    reviews: p.reviews ?? [], photos: p.photos ?? [], hours: p.regularOpeningHours?.weekdayDescriptions ?? null,
    openNow: p.currentOpeningHours?.openNow ?? null, editorial: p.editorialSummary?.text ?? null, types: p.types ?? [],
    intlPhone: p.internationalPhoneNumber ?? null, directionsUri: p.googleMapsLinks?.directionsUri ?? null,
    reviewsUri: p.googleMapsLinks?.reviewsUri ?? null, photosUri: p.googleMapsLinks?.photosUri ?? null,
    amenities: AMENITIES.filter(([k]) => typeof p[k] === "boolean").map(([k, label]) => ({ label, value: p[k] as boolean })),
    payment: trueKeys(p.paymentOptions), parking: trueKeys(p.parkingOptions), accessibility: trueKeys(p.accessibilityOptions),
  };
});

/** The photo bytes come through our own route so the key stays on the server. */
export function photoSrc(photo: Pick<GPhoto, "name">, width = 800): string {
  return `/api/place-photo?n=${encodeURIComponent(photo.name)}&w=${width}`;
}

export async function photoUri(name: string, width: number): Promise<string | null> {
  if (!KEY || !/^places\/[\w-]+\/photos\/[\w-]+$/.test(name)) return null;
  try {
    const res = await fetch(`${API}/${name}/media?maxWidthPx=${Math.min(1600, Math.max(200, width))}&skipHttpRedirect=true`, {
      headers: { "X-Goog-Api-Key": KEY }, signal: AbortSignal.timeout(6000), cache: "no-store",
    });
    if (!res.ok) return null;
    return ((await res.json()) as { photoUri?: string }).photoUri ?? null;
  } catch {
    return null;
  }
}

/** "$$" style label from Google's price level. */
export function priceLevelText(level: string | null): string | null {
  const n = { PRICE_LEVEL_FREE: 0, PRICE_LEVEL_INEXPENSIVE: 1, PRICE_LEVEL_MODERATE: 2, PRICE_LEVEL_EXPENSIVE: 3, PRICE_LEVEL_VERY_EXPENSIVE: 4 }[level ?? ""];
  return n == null ? null : n === 0 ? "Free" : "$".repeat(n);
}
