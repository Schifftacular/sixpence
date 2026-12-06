"use client";
// The way in: four doors, one per fitting room. Each door shows the look saved to the wedding.
import { X } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { costRange, initialRoom, memberLook, moneyRange, type Kind, type Room } from "@/lib/attire/model";
import { readDraft, type AttireDrafts } from "./attire-room";
import { DressGlyph, SuitGlyph } from "./ui/glyphs";
import { sfx } from "./ui/sound";

const DOORS: { kind: Kind; name: string; sub: string; light: string }[] = [
  { kind: "gown", name: "The gown", sub: "A bridal atelier with daylight and a pedestal", light: "#F6EBDD" },
  { kind: "suit", name: "The suit", sub: "A tailor's shop with a wall of cloth", light: "#E6D6BF" },
  { kind: "bridesmaids", name: "Bridesmaids", sub: "Dress the whole party, or one at a time", light: "#EFE0E3" },
  { kind: "groomsmen", name: "Groomsmen", sub: "Match the suit, or let it stand out", light: "#DDE3EA" },
];

function Figures({ room }: { room: Room }) {
  switch (room.kind) {
    case "gown": return <DressGlyph g={room.gown} size={120} />;
    case "suit": return <SuitGlyph s={room.suit} size={120} />;
    case "bridesmaids": return (
      <span className="flex items-end -space-x-5">
        {room.members.slice(0, 3).map((m, i) => <span key={m.id} className={i === 1 ? "z-10" : "translate-y-1 scale-90 opacity-90"}><DressGlyph g={memberLook(room, i)} bridal={false} size={84} /></span>)}
      </span>
    );
    case "groomsmen": return (
      <span className="flex items-end -space-x-5">
        {room.members.slice(0, 3).map((m, i) => <span key={m.id} className={i === 1 ? "z-10" : "translate-y-1 scale-90 opacity-90"}><SuitGlyph s={memberLook(room, i)} size={84} /></span>)}
      </span>
    );
  }
}

export function AttireHub({ weddingId, closeHref, shared }: { weddingId: string; closeHref: string; shared: AttireDrafts }) {
  // Only ever rendered in the browser (see attire-loader), so drafts can be read up front.
  const [rooms] = useState(() => {
    const out = {} as Record<Kind, { room: Room; started: boolean }>;
    for (const d of DOORS) {
      const saved = readDraft(weddingId, d.kind, shared);
      out[d.kind] = { room: saved?.room ?? initialRoom(d.kind), started: !!saved };
    }
    return out;
  });

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-[radial-gradient(ellipse_at_50%_0%,#3a3027_0%,#1f1d1c_45%,#14161B_100%)] text-white">
      <div className="mx-auto flex min-h-full max-w-6xl flex-col px-4 pt-[max(env(safe-area-inset-top),16px)] pb-[max(env(safe-area-inset-bottom),24px)] sm:px-8">
        <div className="flex items-center justify-between">
          <Link href={closeHref} className="grid size-10 place-items-center rounded-full bg-white/10 text-white hover:bg-white/20" aria-label="Back to tools"><X size={20} /></Link>
          <span className="eyebrow text-white/50">Attire studio</span>
          <span className="size-10" />
        </div>

        <header className="mt-6 mb-8 text-center sm:mt-10 sm:mb-12">
          <h1 className="font-display text-[40px] leading-[1.05] font-semibold sm:text-6xl">The fitting rooms</h1>
          <p className="mx-auto mt-3 max-w-md text-[15px] text-white/65">Four rooms, four ways to play. Try on anything, twirl, take a photo. When you love a look, add it to your plan.</p>
        </header>

        <ul className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
          {DOORS.map((d, i) => {
            const r = rooms?.[d.kind];
            return (
              <li key={d.kind} style={{ animationDelay: `${i * 90}ms` }} className="animate-[attire-rise_700ms_cubic-bezier(.2,.9,.3,1)_both] motion-reduce:animate-none">
                <Link href={`/w/${weddingId}/attire/${d.kind}`} onClick={() => sfx.step()}
                  className="group block rounded-t-[999px] rounded-b-[22px] bg-gradient-to-b from-[#C8902E] to-[#7a5a2a] p-[2px] shadow-[0_20px_50px_rgba(0,0,0,0.45)] transition-transform duration-300 ease-[cubic-bezier(.22,1,.36,1)] hover:-translate-y-1.5 focus-visible:-translate-y-1.5">
                  <span className="relative block overflow-hidden rounded-t-[999px] rounded-b-[20px] bg-[#1c1a19]">
                    <span className="relative grid aspect-[3/4] place-items-end justify-center overflow-hidden rounded-t-[999px] pb-4" style={{ background: `radial-gradient(ellipse at 50% 30%, #fffdf8 0%, ${d.light} 45%, #8f7f6e 120%)` }}>
                      <span aria-hidden className="absolute inset-x-[18%] bottom-3 h-4 rounded-[50%] bg-black/15 blur-md" />
                      <span className="relative transition-transform duration-500 group-hover:scale-[1.04]">{r ? <Figures room={r.room} /> : null}</span>
                    </span>
                    <span className="block px-3 pt-3 pb-3.5 sm:px-4">
                      <span className="block font-display text-lg leading-tight font-semibold sm:text-xl">{d.name}</span>
                      <span className="mt-0.5 hidden text-[13px] leading-snug text-white/60 sm:block">{d.sub}</span>
                      <span className="mt-2 flex items-center gap-1.5 text-xs text-white/75">
                        <span className={`size-1.5 rounded-full ${r?.started ? "bg-[var(--color-brass)]" : "bg-white/40"}`} aria-hidden />
                        {r?.started ? `In progress · ${moneyRange(costRange(r.room))}` : "Not started"}
                      </span>
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>

        <p className="mt-auto pt-10 text-center text-xs text-white/45">Looks are saved to your wedding, so you both see the same ones. Nothing changes your plan or budget until you add it.</p>
      </div>
    </div>
  );
}
