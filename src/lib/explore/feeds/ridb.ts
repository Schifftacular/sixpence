import "server-only";
import { getJson, plain } from "./http";

// Recreation.gov RIDB: federal outdoor, historic and cultural sites (group sites, pavilions, lodges)
// that some couples book for a ceremony. Credit "Data Source: Recreation.gov". Null without RIDB_API_KEY.
export type ParkSite = { id: string; name: string; type: string; summary: string; reservable: boolean; url: string; lat: number; lng: number };

export async function parkSitesNear(lat: number, lng: number, radiusMiles = 50): Promise<ParkSite[] | null> {
  const key = process.env.RIDB_API_KEY;
  if (!key) return null;
  type R = { RECDATA?: { FacilityID: string; FacilityName: string; FacilityTypeDescription: string; FacilityDescription: string; Reservable: boolean; FacilityLatitude: number; FacilityLongitude: number }[] };
  const json = await getJson<R>(`https://ridb.recreation.gov/api/v1/facilities?latitude=${lat}&longitude=${lng}&radius=${radiusMiles}&limit=50&full=false`, { headers: { apikey: key, Accept: "application/json" }, revalidate: 604800 });
  return (json?.RECDATA ?? [])
    .filter((f) => /pavilion|group|lodge|shelter|historic|visitor|picnic|day use|facility/i.test(`${f.FacilityTypeDescription} ${f.FacilityName}`))
    .slice(0, 20)
    .map((f) => ({
      id: f.FacilityID, name: f.FacilityName, type: f.FacilityTypeDescription, summary: plain(f.FacilityDescription).slice(0, 220), reservable: f.Reservable,
      url: `https://www.recreation.gov/search?q=${encodeURIComponent(f.FacilityName)}`, lat: f.FacilityLatitude, lng: f.FacilityLongitude,
    }));
}
