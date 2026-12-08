import { CalendarSearch, Palette, Shirt, Sofa, Wallet } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { Loading, PageTitle } from "@/components/shell/page-bits";
import { loadWedding } from "@/lib/wedding";

// Tools: the play area. Play in Explore, keep in Plan: what you make here feeds your plan when you choose.
export default function ToolsPage({ params }: PageProps<"/w/[weddingId]/explore/tools">) {
  return <Suspense fallback={<Loading />}><Tools params={params} /></Suspense>;
}

async function Tools({ params }: { params: Promise<{ weddingId: string }> }) {
  const { weddingId } = await params;
  const ctx = await loadWedding(weddingId);
  const base = `/w/${weddingId}`;
  const pal = ctx.wedding.palette;
  const tools = [
    { href: `${base}/studio`, icon: Sofa, title: "Table Studio", what: "Design a reception table in 3D: linens, place settings, centerpieces, light. Then see what it would take to rent.", hero: true },
    { href: `${base}/attire`, icon: Shirt, title: "Attire Studio", what: "Four 3D fitting rooms: the gown, the suit, bridesmaids and groomsmen. Twirl, take photos, then add the look to your plan.", hero: true },
    { href: `${base}/explore/tools/palette`, icon: Palette, title: "Palette maker", what: pal ? `Yours: ${pal.name}. Tweak it or start fresh.` : "Pick your colors, or pull them from a photo. Your palette shapes the ideas you see." },
    { href: `${base}/explore/tools/dates`, icon: CalendarSearch, title: "Date finder", what: "Compare Saturdays by typical weather, sunset time and holiday weekends." },
    { href: `${base}/explore/cost`, icon: Wallet, title: "What things cost", what: "What weddings your size usually spend, category by category." },
  ];
  return (
    <div className="page-wide">
      <PageTitle sub="Try things on. Nothing here changes your plan until you say so.">Tools</PageTitle>
      <ul className="grid gap-3 @xl:grid-cols-2 @5xl:grid-cols-6">
        {tools.map((t) => (
          <li key={t.title} className={t.hero ? "@xl:col-span-2 @5xl:col-span-3" : "@5xl:col-span-2"}>
            <Link href={t.href} className={`card card-pad flex h-full items-start gap-3 transition ${t.hero ? "cloth border-transparent hover:brightness-110" : "card-link"}`}>
              <t.icon size={t.hero ? 28 : 22} strokeWidth={1.75} className={`mt-0.5 shrink-0 ${t.hero ? "text-[#F6DC9F]" : "text-primary"}`} aria-hidden />
              <span>
                <span className={`block ${t.hero ? "font-display mb-1 text-2xl" : "font-semibold"}`}>{t.title}</span>
                <span className={`text-sm ${t.hero ? "text-on-cloth-muted" : "text-text-muted"}`}>{t.what}</span>
                {t.title === "Palette maker" && pal ? (
                  <span className="mt-2 flex w-40 overflow-hidden rounded-sm" aria-hidden>{pal.colors.map((c) => <span key={c} className="h-3 flex-1" style={{ background: c }} />)}</span>
                ) : null}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
