import { Clock, ExternalLink, Globe, MapPin, Navigation, Phone, Star } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { SaveToBoard } from "@/components/boards/board-forms";
import { DirectoryMap } from "@/components/explore/directory/map-view";
import { GoogleMaps, placeHref, Price, Rating } from "@/components/explore/directory/rows";
import { HeartButton } from "@/components/hearts/hearts";
import { Loading } from "@/components/shell/page-bits";
import { Back, CategoryIcon, STROKE } from "@/components/ui/symbols";
import { SaveFromPlace } from "@/components/vendors/vendor-forms";
import { haversineKm, mergeRows, type Row } from "@/lib/explore/directory";
import { elsewhere } from "@/lib/explore/elsewhere";
import { googleConfigured, googleDetails, googleIdFor, photoSrc, priceLevelText, type GDetails, type GReview } from "@/lib/explore/google";
import { placesNear, savedPlaces } from "@/lib/explore/load";
import { distanceText, mapsLink, SUBTYPE_LABEL } from "@/lib/explore/places";
import { formatMoney } from "@/lib/money";
import { categoryName } from "@/lib/plan/templates";
import { createClient } from "@/lib/supabase/server";
import { loadWedding } from "@/lib/wedding";

export default function PlacePage({ params }: PageProps<"/w/[weddingId]/explore/place/[placeId]">) {
  return (
    <Suspense fallback={<Loading />}>
      <PlaceDetail params={params} />
    </Suspense>
  );
}

type Base = {
  id: string; googleOnly: boolean; kind: "venue" | "vendor"; categoryKey: string; name: string; type: string | null; lat: number; lng: number;
  address: string | null; town: string | null; website: string | null; phone: string | null;
  weddings: boolean | null; capacity: number | null; priceFrom: number | null; checkedAt: string | null; fetchedAt: string | null;
};

async function PlaceDetail({ params }: { params: Promise<{ weddingId: string; placeId: string }> }) {
  const { weddingId, placeId: raw } = await params;
  const placeId = decodeURIComponent(raw);
  const ctx = await loadWedding(weddingId);
  const base = `/w/${weddingId}`;
  const supabase = await createClient();

  // Our listing, or a business only Google Maps knows ("g:<google id>").
  let p: Base;
  let gid: string | null = null;
  if (placeId.startsWith("g:")) {
    gid = placeId.slice(2);
    const g = await googleDetails(gid);
    if (!g) notFound();
    p = { id: placeId, googleOnly: true, kind: "vendor", categoryKey: "other", name: g.name, type: g.type, lat: g.lat, lng: g.lng, address: g.address, town: null, website: g.website, phone: g.phone, weddings: null, capacity: null, priceFrom: null, checkedAt: null, fetchedAt: null };
  } else {
    const { data: r } = await supabase.from("place").select("id,kind,category_key,subtype,name,lat,lng,address,locality,region,postcode,website,phone,fetched_at,site_mentions_weddings,site_capacity,site_price_from,site_checked_at").eq("id", placeId).maybeSingle();
    if (!r) notFound();
    const addr = [r.address, r.locality, r.region?.replace(/^US-/, ""), r.postcode].filter(Boolean).join(", ");
    p = {
      id: r.id, googleOnly: false, kind: r.kind, categoryKey: r.category_key, name: r.name, type: SUBTYPE_LABEL[r.subtype ?? ""] ?? r.subtype, lat: r.lat, lng: r.lng,
      address: addr || null, town: r.locality, website: r.website, phone: r.phone, weddings: r.site_mentions_weddings, capacity: r.site_capacity,
      priceFrom: r.site_price_from != null ? Number(r.site_price_from) : null, checkedAt: r.site_checked_at, fetchedAt: r.fetched_at,
    };
    gid = await googleIdFor(r.name, r.locality, r.lat, r.lng);
  }

  const [g, saved, others, plan] = await Promise.all([
    gid ? googleDetails(gid) : Promise.resolve(null),
    savedPlaces(weddingId),
    elsewhere(p.name, p.town, p.website),
    ctx.money ? supabase.from("budget_category").select("target_amount").eq("wedding_id", weddingId).eq("key", p.categoryKey).maybeSingle().then(({ data }) => Number(data?.target_amount ?? 0)) : Promise.resolve(0),
  ]);
  const website = p.website ?? g?.website ?? null;
  const phone = p.phone ?? g?.phone ?? null;
  const address = p.address ?? g?.address ?? null;
  const home = ctx.wedding.lat != null && ctx.wedding.lng != null ? { lat: ctx.wedding.lat, lng: ctx.wedding.lng } : null;
  const fromWedding = home ? haversineKm(home, p) : null;
  const where = ctx.wedding.location_text ?? "your wedding";
  const catLabel = p.kind === "venue" ? "Venues" : categoryName(p.categoryKey);
  const back = p.googleOnly ? `${base}/explore/vendors` : p.kind === "venue" ? `${base}/explore/venues` : `${base}/explore/vendors?cat=${p.categoryKey}`;
  const row: Row = {
    id: p.id, name: p.name, type: p.type, subtype: null, town: p.town, lat: p.lat, lng: p.lng, distanceKm: fromWedding ?? 0, website, phone, categoryKey: p.categoryKey,
    weddings: p.weddings, capacity: p.capacity, priceFrom: p.priceFrom, rating: g?.rating ?? null, reviews: g?.count ?? 0, priceLevel: g?.priceLevel ?? null,
    priceRange: g?.priceRange ?? null, photo: g?.photo ?? null, mapsUri: g?.mapsUri ?? null, closed: g?.status === "CLOSED_PERMANENTLY", googleOnly: p.googleOnly, fromGoogle: !!g,
  };

  return (
    <div className="page-wide">
      <Back href={back} label={p.googleOnly ? "Vendors & venues" : catLabel} />

      {/* Who they are, how far, and what people say: the first screen answers "worth a call?" */}
      <header className="mb-5 flex flex-col gap-3">
        <div>
          <h1 className="h-page">{p.name}</h1>
          <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-text-soft">
            <span className="inline-flex items-center gap-1.5"><CategoryIcon k={p.categoryKey} size={16} className="text-text-muted" />{p.type ?? catLabel}</span>
            {fromWedding != null && <span className="meta"><MapPin size={14} strokeWidth={STROKE} aria-hidden /><span className="num">{distanceText(fromWedding)}</span>&nbsp;from {where}</span>}
            {g?.openNow != null && <span className={g.openNow ? "text-success" : "text-text-muted"}>{g.openNow ? "Open now" : "Closed now"}</span>}
            {row.closed && <span className="chip chip-muted">Permanently closed on Google Maps</span>}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          {g?.rating != null && (
            <a href={g.reviewsUri ?? g.mapsUri ?? "#reviews"} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 hover:underline">
              <Rating r={row} size="lg" /><span className="text-sm text-text-muted">on <GoogleMaps /></span>
            </a>
          )}
          <Price r={row} plan={plan} />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {!p.googleOnly && !ctx.readOnly && <HeartButton item={{ kind: "place", title: p.name, placeId: p.id, categoryKey: p.categoryKey }} />}
          {!p.googleOnly && <SaveFromPlace weddingId={weddingId} placeId={p.id} categoryKey={p.categoryKey} saved={saved.has(p.id)} vendorId={saved.get(p.id)} readOnly={ctx.readOnly} />}
          {!p.googleOnly && !ctx.readOnly && <SaveToBoard weddingId={weddingId} item={{ kind: "place", title: p.name, placeId: p.id, categoryKey: p.categoryKey }} />}
          {phone && <a className="btn btn-secondary btn-sm" href={`tel:${phone.replace(/[^\d+]/g, "")}`}><Phone size={15} strokeWidth={STROKE} aria-hidden />Call</a>}
          {website && <a className="btn btn-secondary btn-sm" href={website} target="_blank" rel="noopener noreferrer"><Globe size={15} strokeWidth={STROKE} aria-hidden />Website</a>}
          <a className="btn btn-secondary btn-sm" href={g?.directionsUri ?? `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent([p.name, address].filter(Boolean).join(" "))}`} target="_blank" rel="noopener noreferrer"><Navigation size={15} strokeWidth={STROKE} aria-hidden />Directions</a>
        </div>
      </header>

      {g && g.photos.length > 0 && <Gallery g={g} name={p.name} />}

      <div className="grid gap-x-10 gap-y-8 @split:grid-cols-[minmax(0,1fr)_minmax(20rem,24rem)]">
        <div className="flex min-w-0 flex-col gap-8">
          {g?.editorial && (
            <section>
              <h2 className="h-section mb-2">About</h2>
              <p className="max-w-[65ch] text-text-soft">{g.editorial}</p>
              <p className="mt-1 text-xs text-text-muted">Summary from <GoogleMaps /></p>
            </section>
          )}

          <Reviews g={g} name={p.name} />

          <section>
            <h2 className="h-section mb-1">Reviews and work elsewhere</h2>
            <p className="mb-3 text-sm text-text-muted">We don&apos;t copy these. &ldquo;Their page&rdquo; means their own website links to it; the rest search that site for them.</p>
            <ul className="grid grid-cols-2 gap-2 @5xl:grid-cols-3">
              {others.map((o) => (
                <li key={o.key}>
                  <a href={o.href} target="_blank" rel="noopener noreferrer" className="card card-link flex h-full items-center justify-between gap-3 px-4 py-3">
                    <span className="min-w-0">
                      <span className="block font-semibold">{o.name}</span>
                      <span className={`block text-xs ${o.direct ? "text-success" : "text-text-muted"}`}>{o.direct ? "Their page" : "Search for them"} · {o.kind === "reviews" ? "reviews" : "their work"}</span>
                    </span>
                    <ExternalLink size={16} strokeWidth={STROKE} aria-hidden className="shrink-0 text-text-muted" />
                  </a>
                </li>
              ))}
              {g?.mapsUri && (
                <li>
                  <a href={g.mapsUri} target="_blank" rel="noopener noreferrer" className="card card-link flex h-full items-center justify-between gap-3 px-4 py-3">
                    <span><span className="block font-semibold"><GoogleMaps className="!text-[15px] !font-semibold !text-[var(--text)]" /></span><span className="block text-xs text-success">Their page · reviews and photos</span></span>
                    <ExternalLink size={16} strokeWidth={STROKE} aria-hidden className="shrink-0 text-text-muted" />
                  </a>
                </li>
              )}
              {!g && (
                <li>
                  <a href={mapsLink(p.name, address)} target="_blank" rel="noopener noreferrer" className="card card-link flex h-full items-center justify-between gap-3 px-4 py-3">
                    <span><span className="block font-semibold">Google Maps</span><span className="block text-xs text-text-muted">Search for them · reviews and photos</span></span>
                    <ExternalLink size={16} strokeWidth={STROKE} aria-hidden className="shrink-0 text-text-muted" />
                  </a>
                </li>
              )}
            </ul>
          </section>

          {!p.googleOnly && home && (
            <Suspense fallback={null}>
              <Similar p={p} home={home} weddingId={weddingId} />
            </Suspense>
          )}
        </div>

        {/* The rail: every fact we have, each with where it came from. */}
        <aside className="flex min-w-0 flex-col gap-5">
          <section className="card divide-rows text-sm">
            <h2 className="sr-only">Contact and location</h2>
            {address && <Fact icon={MapPin} label="Address">{address}</Fact>}
            {phone && <Fact icon={Phone} label="Phone"><a className="underline" href={`tel:${phone.replace(/[^\d+]/g, "")}`}>{phone}</a></Fact>}
            {website && <Fact icon={Globe} label="Website"><a className="break-all underline" href={website} target="_blank" rel="noopener noreferrer">{website.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "")}</a></Fact>}
            {g?.hours && (
              <Fact icon={Clock} label="Hours">
                <ul className="num text-[0.8125rem] leading-relaxed">{g.hours.map((h) => <li key={h}>{h}</li>)}</ul>
                <span className="mt-1 block text-xs text-text-muted">from <GoogleMaps /></span>
              </Fact>
            )}
          </section>

          {home && (
            <section>
              <h2 className="sr-only">Map</h2>
              <DirectoryMap small listId="none" home={home} homeLabel={`Your wedding: ${where}`} points={[{ id: p.id, n: 1, name: p.name, lat: p.lat, lng: p.lng, dist: fromWedding != null ? distanceText(fromWedding) : "", href: "#" }]} />
              <p className="mt-1.5 text-xs text-text-muted">The brass pin is {where}. Map © OpenStreetMap contributors, OpenFreeMap.</p>
            </section>
          )}

          <section className="card card-pad text-sm">
            <h2 className="h-section mb-2">The facts</h2>
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2">
              <Dt>Kind</Dt><dd>{[p.type, g?.type && g.type !== p.type ? g.type : null].filter(Boolean).join(" · ") || catLabel}</dd>
              {fromWedding != null && <><Dt>Distance</Dt><dd><span className="num">{distanceText(fromWedding)}</span> from {where} (straight line)</dd></>}
              {g?.rating != null && <><Dt>Rating</Dt><dd><span className="num">{g.rating.toFixed(1)}</span> from <span className="num">{g.count.toLocaleString("en-US")}</span> reviews on <GoogleMaps /></dd></>}
              {priceLevelText(g?.priceLevel ?? null) && <><Dt>Price level</Dt><dd><span className="money">{priceLevelText(g!.priceLevel)}</span> on <GoogleMaps /></dd></>}
              {g?.priceRange?.startPrice?.units && <><Dt>Price range</Dt><dd className="money">{formatMoney(Number(g.priceRange.startPrice.units))}{g.priceRange.endPrice?.units ? `–${formatMoney(Number(g.priceRange.endPrice.units))}` : "+"}</dd></>}
              {p.priceFrom != null && <><Dt>Starting price</Dt><dd><span className="money">{formatMoney(p.priceFrom)}</span>, on their website</dd></>}
              {plan > 0 && <><Dt>Your plan</Dt><dd><Link className="money text-primary hover:underline" href={`${base}/c/${p.categoryKey}`}>{formatMoney(plan)}</Link> for {catLabel.toLowerCase()}</dd></>}
              {p.capacity != null && <><Dt>Capacity</Dt><dd>Up to <span className="num">{p.capacity}</span> guests, on their website</dd></>}
              {p.weddings != null && <><Dt>Weddings</Dt><dd>{p.weddings ? "Their website mentions weddings" : "Their website doesn't mention weddings"}</dd></>}
              {g && g.amenities.length > 0 && <><Dt>Amenities</Dt><dd>{g.amenities.map((a) => `${a.label}${a.value ? "" : ": no"}`).join(" · ")}</dd></>}
              {g && g.accessibility.length > 0 && <><Dt>Accessibility</Dt><dd>{g.accessibility.join(" · ")}</dd></>}
              {g && g.parking.length > 0 && <><Dt>Parking</Dt><dd>{g.parking.join(" · ")}</dd></>}
              {g && g.payment.length > 0 && <><Dt>Payment</Dt><dd>{g.payment.join(" · ")}</dd></>}
            </dl>
          </section>

          <section className="text-xs text-text-muted">
            <h2 className="mb-1 font-semibold text-text-soft">Where this comes from</h2>
            <ul className="flex flex-col gap-1">
              {!p.googleOnly && <li>Listing: Overture Maps public business data{p.fetchedAt ? <>, loaded <span className="num">{new Date(p.fetchedAt).toLocaleDateString("en-US", { month: "short", year: "numeric" })}</span></> : null}.</li>}
              {(p.weddings != null || p.priceFrom != null || p.capacity != null) && <li>Prices, capacity and &ldquo;mentions weddings&rdquo;: read from their own website{p.checkedAt ? <> on <span className="num">{new Date(p.checkedAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}</span></> : null}.</li>}
              {g ? <li>Rating, reviews, photos, hours and amenities: <GoogleMaps />, shown live and not stored.</li> : googleConfigured ? <li>Not found on Google Maps.</li> : <li>Ratings, reviews and photos appear once Google Maps reviews are connected.</li>}
              <li>Nobody pays to be listed here. Saving never contacts anyone.</li>
            </ul>
          </section>
        </aside>
      </div>
    </div>
  );
}

function Fact({ icon: Icon, label, children }: { icon: typeof MapPin; label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-3 px-4 py-3">
      <Icon size={16} strokeWidth={STROKE} aria-hidden className="mt-0.5 shrink-0 text-text-muted" />
      <span className="sr-only">{label}: </span>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
const Dt = ({ children }: { children: React.ReactNode }) => <dt className="label pt-0.5">{children}</dt>;

/** Every photo Google has (up to 10), each credited to whoever took it. */
function Gallery({ g, name }: { g: GDetails; name: string }) {
  return (
    <section className="mb-8" aria-label={`Photos of ${name}`}>
      <ul className="place-gallery">
        {g.photos.map((ph, i) => {
          const who = ph.authorAttributions?.[0];
          return (
            <li key={ph.name} className={i === 0 ? "place-gallery-lead" : ""}>
              <a href={ph.googleMapsUri ?? g.photosUri ?? g.mapsUri ?? "#"} target="_blank" rel="noopener noreferrer" className="block h-full">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={photoSrc(ph, i === 0 ? 1200 : 640)} alt={`${name}, photo ${i + 1} of ${g.photos.length}`} loading={i < 3 ? "eager" : "lazy"} decoding="async" />
              </a>
              {who && <a href={who.uri} target="_blank" rel="noopener noreferrer" className="place-credit">Photo: {who.displayName}</a>}
            </li>
          );
        })}
      </ul>
      <p className="mt-2 text-xs text-text-muted">Photos from <GoogleMaps />. {g.photosUri && <a className="underline" href={g.photosUri} target="_blank" rel="noopener noreferrer">See every photo</a>}</p>
    </section>
  );
}

function Reviews({ g, name }: { g: GDetails | null; name: string }) {
  if (!g) return null;
  return (
    <section id="reviews">
      <div className="mb-1 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="h-section">Reviews</h2>
        {g.reviewsUri && <a href={g.reviewsUri} target="_blank" rel="noopener noreferrer" className="text-sm text-primary hover:underline">All <span className="num">{g.count.toLocaleString("en-US")}</span> on Google Maps</a>}
      </div>
      <p className="mb-3 text-sm text-text-muted">The {g.reviews.length} Google Maps shows first for {name}, in its &ldquo;most relevant&rdquo; order.</p>
      {g.reviews.length === 0 ? <p className="text-sm text-text-muted">No written reviews yet.</p> : (
        <ul className="card divide-rows">
          {g.reviews.map((r) => <ReviewItem key={r.name} r={r} />)}
        </ul>
      )}
      <p className="mt-2 text-xs text-text-muted">Reviews from <GoogleMaps /></p>
    </section>
  );
}

function ReviewItem({ r }: { r: GReview }) {
  const who = r.authorAttribution;
  const text = r.text?.text ?? r.originalText?.text ?? "";
  const translated = r.originalText && r.text && r.originalText.languageCode !== r.text.languageCode;
  return (
    <li className="px-4 py-4">
      <div className="mb-2 flex items-center gap-3">
        {who?.photoUri
          // eslint-disable-next-line @next/next/no-img-element
          ? <img src={who.photoUri} alt="" width={32} height={32} className="size-8 rounded-full" referrerPolicy="no-referrer" />
          : <span className="grid size-8 place-items-center rounded-full bg-[var(--bg-deep)] text-sm font-semibold" aria-hidden>{who?.displayName?.[0] ?? "?"}</span>}
        <span className="min-w-0">
          {who ? <a href={who.uri} target="_blank" rel="noopener noreferrer" className="block truncate font-semibold hover:underline">{who.displayName}</a> : <span className="block font-semibold">A Google user</span>}
          <span className="flex items-center gap-2 text-xs text-text-muted">
            <span className="inline-flex" aria-label={`${r.rating} out of 5 stars`}>
              {[1, 2, 3, 4, 5].map((n) => <Star key={n} size={12} strokeWidth={STROKE} fill={n <= r.rating ? "currentColor" : "none"} aria-hidden className={n <= r.rating ? "text-primary" : "text-text-muted"} />)}
            </span>
            {r.relativePublishTimeDescription}
          </span>
        </span>
      </div>
      {text && (
        text.length > 420 ? (
          <details className="review-text">
            <summary className="cursor-pointer list-none text-text-soft"><span className="line-clamp-4 whitespace-pre-line">{text}</span><span className="mt-1 inline-block text-sm text-primary">Read it all</span></summary>
            <p className="whitespace-pre-line text-text-soft">{text}</p>
          </details>
        ) : <p className="whitespace-pre-line text-text-soft">{text}</p>
      )}
      {translated && <p className="mt-1 text-xs text-text-muted">Translated by Google. <details className="inline"><summary className="inline cursor-pointer text-primary">See the original</summary><span className="mt-1 block whitespace-pre-line">{r.originalText!.text}</span></details></p>}
      {r.googleMapsUri && <a href={r.googleMapsUri} target="_blank" rel="noopener noreferrer" className="mt-2 inline-block text-xs text-text-muted underline">On Google Maps</a>}
    </li>
  );
}

/** Others nearby in the same category, best rated first when ratings are on. */
async function Similar({ p, home, weddingId }: { p: Base; home: { lat: number; lng: number }; weddingId: string }) {
  const near = await placesNear({ lat: p.lat, lng: p.lng, category: p.categoryKey, kind: p.kind, radiusKm: 25, limit: 12 });
  const rows = mergeRows(near, null, home, p.categoryKey, SUBTYPE_LABEL).filter((r) => r.id !== p.id).map((r) => ({ ...r, distanceKm: haversineKm(home, r) })).sort((a, b) => a.distanceKm - b.distanceKm).slice(0, 6);
  if (!rows.length) return null;
  return (
    <section>
      <h2 className="h-section mb-2">Others nearby</h2>
      <ul className="card divide-rows">
        {rows.map((r) => (
          <li key={r.id}>
            <Link href={placeHref(weddingId, r.id)} className="card-link flex items-center justify-between gap-3 px-4 py-3">
              <span className="min-w-0"><span className="block truncate font-medium">{r.name}</span><span className="block truncate text-sm text-text-muted">{[r.type, r.town].filter(Boolean).join(" · ")}</span></span>
              <span className="num shrink-0 text-sm">{distanceText(r.distanceKm)}</span>
            </Link>
          </li>
        ))}
      </ul>
      <p className="mt-1.5 text-xs text-text-muted">Distances from your wedding.</p>
    </section>
  );
}
