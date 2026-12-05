import Link from "next/link";
import { Suspense } from "react";
import { PaletteMaker } from "@/components/explore/palette-maker";
import { Loading } from "@/components/shell/page-bits";
import { PALETTES } from "@/lib/explore/feeds/palettes";
import { seasonOf } from "@/lib/explore/feeds/season";
import { loadWedding } from "@/lib/wedding";

export default function PalettePage({ params }: PageProps<"/w/[weddingId]/explore/tools/palette">) {
  return <Suspense fallback={<Loading />}><Palette params={params} /></Suspense>;
}

async function Palette({ params }: { params: Promise<{ weddingId: string }> }) {
  const { weddingId } = await params;
  const ctx = await loadWedding(weddingId);
  const season = seasonOf(ctx.wedding.date);
  const starters = [...PALETTES].sort((a, b) => Number(b.season === season) - Number(a.season === season)).map((p) => ({ key: p.key, name: p.name, colors: p.colors }));
  return (
    <>
      <Link href={`/w/${weddingId}/explore/tools`} className="btn btn-quiet -ml-2 mb-2">← Tools</Link>
      <h1 className="h-page mb-1">Palette maker</h1>
      <p className="mb-5 text-text-muted">Play with colors on a little table. {season ? `${season[0].toUpperCase()}${season.slice(1)} palettes come first.` : ""}</p>
      <PaletteMaker weddingId={weddingId} readOnly={ctx.readOnly} starters={starters} current={ctx.wedding.palette} />
    </>
  );
}
