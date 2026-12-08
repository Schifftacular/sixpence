import Link from "next/link";
import { Suspense } from "react";
import { paletteKey } from "@/lib/hearts";
import { SaveToBoard } from "@/components/boards/board-forms";
import { Credit, IdeasHeader } from "@/components/ideas/idea-bits";
import { Loading } from "@/components/shell/page-bits";
import { FONT_PAIRS, googleFontsHref, PALETTES } from "@/lib/explore/feeds/palettes";
import { seasonOf } from "@/lib/explore/feeds/season";
import { loadWedding } from "@/lib/wedding";

export default function PalettesPage({ params }: PageProps<"/w/[weddingId]/explore/ideas/palettes">) {
  return <Suspense fallback={<Loading />}><Palettes params={params} /></Suspense>;
}

async function Palettes({ params }: { params: Promise<{ weddingId: string }> }) {
  const { weddingId } = await params;
  const ctx = await loadWedding(weddingId);
  const season = seasonOf(ctx.wedding.date);
  const base = `/w/${weddingId}/explore/ideas`;
  const list = [...PALETTES].sort((a, b) => Number(b.season === season) - Number(a.season === season));
  const fonts = googleFontsHref(FONT_PAIRS.flatMap((f) => [f.heading, f.body]));
  return (
    <div className="page-wide">
      <IdeasHeader weddingId={weddingId} shelf="palettes" title="Colors and fonts" sub={`Palettes to start from${season ? `, ${season} first` : ""}. Tap one to see photos in those colors. You can also pull colors from any photo on your board.`} />
      <ul className="mb-8 grid gap-3 @xl:grid-cols-2 @5xl:grid-cols-3 @7xl:grid-cols-4">
        {list.map((p) => (
          <li key={p.key} className="card card-pad flex flex-col gap-2">
            <div className="flex overflow-hidden rounded-[var(--radius-md)]" aria-hidden>
              {p.colors.map((c) => <span key={c} className="h-12 flex-1" style={{ background: c }} />)}
            </div>
            <div className="flex items-center justify-between gap-2">
              <Link href={`${base}?q=${encodeURIComponent(p.query)}&label=${encodeURIComponent(p.name)}`} className="font-medium hover:underline">{p.name}</Link>
              <span className="flex items-center gap-2">
                <span className="text-xs text-text-muted capitalize">{p.season === "any" ? "Any season" : p.season}</span>
                {!ctx.readOnly && <SaveToBoard weddingId={weddingId} compact item={{ kind: "note", title: `Palette: ${p.name}`, note: p.colors.join("  "), payload: { type: "palette", colors: p.colors }, matchKey: paletteKey(p.colors) }} />}
              </span>
            </div>
            <p className="text-xs text-text-muted">{p.colors.join(" · ")}</p>
          </li>
        ))}
      </ul>
      <h2 className="h-section mb-2">Font pairings for invitations and your website</h2>
      {/* Google Fonts loaded only on this page. eslint-disable-next-line @next/next/no-page-custom-font */}
      <link rel="stylesheet" href={fonts} />
      <ul className="grid gap-3 @xl:grid-cols-2 @5xl:grid-cols-3 @7xl:grid-cols-4">
        {FONT_PAIRS.map((f) => (
          <li key={f.heading} className="card card-pad">
            <p className="text-2xl" style={{ fontFamily: `'${f.heading}', serif` }}>Together with their families</p>
            <p className="mt-1 text-sm" style={{ fontFamily: `'${f.body}', sans-serif` }}>Request the pleasure of your company. Saturday, the twelfth of June.</p>
            <p className="mt-2 text-xs text-text-muted">{f.heading} + {f.body} · {f.mood}</p>
          </li>
        ))}
      </ul>
      <Credit>Palettes are ours. Fonts from <a className="underline" href="https://fonts.google.com" target="_blank" rel="noopener noreferrer">Google Fonts</a>, free to use under open font licenses.</Credit>
    </div>
  );
}
