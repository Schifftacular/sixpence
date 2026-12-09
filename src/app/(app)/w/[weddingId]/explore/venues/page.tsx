import { Suspense } from "react";
import { Directory } from "@/components/explore/directory/directory";
import { Loading } from "@/components/shell/page-bits";
import { parkSitesNear } from "@/lib/explore/feeds/ridb";
import { loadWedding } from "@/lib/wedding";

export default function VenuesPage({ params, searchParams }: PageProps<"/w/[weddingId]/explore/venues">) {
  return (
    <Suspense fallback={<Loading />}>
      <Venues params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Venues({ params, searchParams }: { params: Promise<{ weddingId: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { weddingId } = await params;
  const sp = await searchParams;
  const ctx = await loadWedding(weddingId);
  const { lat, lng } = ctx.wedding;
  const miles = Number(sp.mi) || 25;
  return (
    <Directory ctx={ctx} categoryKey="venue" sp={sp} path={`/w/${weddingId}/explore/venues`} keep={{}}
      extra={lat != null && lng != null ? <Suspense fallback={null}><ParkSites lat={lat} lng={lng} miles={miles} /></Suspense> : null} />
  );
}

// Federal parks' pavilions, lodges and group sites from Recreation.gov. Shown only with an RIDB key.
async function ParkSites({ lat, lng, miles }: { lat: number; lng: number; miles: number }) {
  const sites = await parkSitesNear(lat, lng, miles);
  if (!sites?.length) return null;
  return (
    <section className="mt-8">
      <h2 className="h-section mb-1">Outdoor and park venues</h2>
      <p className="mb-2 text-sm text-text-muted">Pavilions, lodges and group sites on public land. Most need a permit or reservation for an event.</p>
      <ul className="flex flex-col gap-2">
        {sites.map((s) => (
          <li key={s.id} className="card card-pad">
            <a href={s.url} target="_blank" rel="noopener noreferrer" className="font-medium hover:underline">{s.name}</a>
            <p className="text-xs text-text-muted">{s.type}{s.reservable ? " · Reservable" : ""}</p>
            {s.summary && <p className="mt-1 text-sm text-text-muted">{s.summary}</p>}
          </li>
        ))}
      </ul>
      <p className="mt-2 text-xs text-text-muted">Data Source: Recreation.gov</p>
    </section>
  );
}
