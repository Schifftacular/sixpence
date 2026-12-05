import Link from "next/link";
import { Suspense } from "react";
import { SaveToBoard } from "@/components/boards/board-forms";
import { Credit, IdeasHeader } from "@/components/ideas/idea-bits";
import { Loading } from "@/components/shell/page-bits";
import { TREND_SOURCE, TRENDS } from "@/lib/explore/feeds/trends";
import { loadWedding } from "@/lib/wedding";

export default function TrendsPage({ params }: PageProps<"/w/[weddingId]/explore/ideas/trends">) {
  return <Suspense fallback={<Loading />}><Trends params={params} /></Suspense>;
}

async function Trends({ params }: { params: Promise<{ weddingId: string }> }) {
  const { weddingId } = await params;
  const ctx = await loadWedding(weddingId);
  const base = `/w/${weddingId}/explore/ideas`;
  return (
    <>
      <IdeasHeader weddingId={weddingId} shelf="trends" title="Trends" sub="What couples are choosing this year, with a money tip for each. Tap one to see photos." />
      <ul className="grid gap-3 sm:grid-cols-2">
        {TRENDS.map((t) => (
          <li key={t.key} className="card card-pad flex flex-col gap-2">
            <Link href={`${base}?q=${encodeURIComponent(t.query)}&label=${encodeURIComponent(t.name)}`} className="font-medium hover:underline">{t.name}</Link>
            <p className="text-sm text-text-muted">{t.ours}</p>
            <p className="mt-auto flex items-center justify-between gap-2 text-xs">
              <span className="text-success">{t.tip}</span>
              {!ctx.readOnly && <SaveToBoard weddingId={weddingId} compact item={{ kind: "note", title: t.name, note: `${t.ours}\n${t.tip}` }} />}
            </p>
          </li>
        ))}
      </ul>
      <Credit>Trend names from the <a className="underline" href={TREND_SOURCE.url} target="_blank" rel="noopener noreferrer">{TREND_SOURCE.name}</a> ({TREND_SOURCE.date}). Descriptions and tips are ours; photos come from licensed sources.</Credit>
    </>
  );
}
