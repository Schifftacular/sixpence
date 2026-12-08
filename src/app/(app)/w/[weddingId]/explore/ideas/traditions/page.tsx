import Link from "next/link";
import { Suspense } from "react";
import { Credit, IdeasHeader, PhotoGrid, Unavailable } from "@/components/ideas/idea-bits";
import { Loading } from "@/components/shell/page-bits";
import { met, locWeddings, smithsonian } from "@/lib/explore/feeds/museums";
import { commons } from "@/lib/explore/feeds/open";
import { loadWedding } from "@/lib/wedding";

// Traditions and history: public-domain museum collections and Commons.
export default function TraditionsPage({ params, searchParams }: PageProps<"/w/[weddingId]/explore/ideas/traditions">) {
  return <Suspense fallback={<Loading />}><Traditions params={params} searchParams={searchParams} /></Suspense>;
}

const TOPICS = [
  { key: "gowns", name: "Wedding gowns", met: "wedding dress", si: "wedding dress", commons: "historic wedding dress" },
  { key: "rings", name: "Rings and jewelry", met: "wedding ring", si: "wedding ring", commons: "antique wedding ring" },
  { key: "flowers", name: "Flowers in art", met: "bouquet flowers", si: "botanical flowers", commons: "botanical illustration flowers" },
  { key: "ceremonies", name: "Ceremonies around the world", met: "wedding", si: "wedding ceremony", commons: "traditional wedding ceremony" },
];

async function Traditions({ params, searchParams }: { params: Promise<{ weddingId: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { weddingId } = await params;
  const sp = await searchParams;
  const ctx = await loadWedding(weddingId);
  const topic = TOPICS.find((t) => t.key === sp.topic) ?? TOPICS[0];
  const base = `/w/${weddingId}/explore/ideas/traditions`;
  return (
    <>
      <IdeasHeader weddingId={weddingId} shelf="traditions" title="Traditions" sub="Timeless ideas from museum collections: gowns, rings, flowers and ceremonies through history." />
      <nav aria-label="Topic" className="-mx-4 mb-4 flex gap-2 overflow-x-auto px-4 pb-1 @split:mx-0 @split:flex-wrap @split:overflow-visible @split:px-0">
        {TOPICS.map((t) => <Link key={t.key} href={`${base}?topic=${t.key}`} className={`chip chip-toggle shrink-0 ${t.key === topic.key ? "chip-success" : ""}`}>{t.name}</Link>)}
      </nav>
      <Suspense fallback={<p className="text-sm text-text-muted">Opening the archives…</p>}>
        <Museums topic={topic} weddingId={weddingId} readOnly={ctx.readOnly} />
      </Suspense>
      <section className="mt-8">
        <h2 className="h-section mb-1">Vintage weddings</h2>
        <p className="mb-2 text-sm text-text-muted">Photos, sheet music and prints from the Library of Congress.</p>
        <Suspense fallback={<p className="text-sm text-text-muted">Loading…</p>}>
          <Loc weddingId={weddingId} readOnly={ctx.readOnly} />
        </Suspense>
      </section>
      <Credit>From The Metropolitan Museum of Art (Open Access, CC0), Smithsonian Open Access (CC0), Wikimedia Commons (each file&apos;s license) and the Library of Congress (free to use and reuse).</Credit>
    </>
  );
}

async function Museums({ topic, weddingId, readOnly }: { topic: (typeof TOPICS)[number]; weddingId: string; readOnly: boolean }) {
  const [m, s, c] = await Promise.all([met(topic.met, 9), smithsonian(topic.si, 6), commons(topic.commons, 6)]);
  const photos = [...m, ...(s ?? []), ...c];
  if (!photos.length) return <Unavailable>The museum collections didn&apos;t answer just now. Try again in a bit.</Unavailable>;
  return <PhotoGrid photos={photos} weddingId={weddingId} readOnly={readOnly} />;
}

async function Loc({ weddingId, readOnly }: { weddingId: string; readOnly: boolean }) {
  const photos = (await locWeddings()).slice(0, 18);
  if (!photos.length) return <p className="text-sm text-text-muted">The Library of Congress didn&apos;t answer just now.</p>;
  return <PhotoGrid photos={photos} weddingId={weddingId} readOnly={readOnly} />;
}
