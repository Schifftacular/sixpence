"use client";
// The journey through each fitting room. Each room has its own steps, its own order and its own
// signature tool; they share the controls and the engine underneath.
import { Dices, Sparkles } from "lucide-react";
import {
  ACCENT_COLORS, BACKS, BLOOM_PALETTES, BOLD_BRIDAL, BOUQUETS, BOUTS, BREAKS, BRIDAL_WHITES, BUTTONS, GOWN_DEFAULT, GOWN_FABRICS,
  GROOMSMAN_DEFAULT, HAIR_COLORS, HAIR_PIECES, HAIR_STYLES, LAPELS, LENGTHS, LIP_COLORS, MAX_PARTY, NECKLINES, NECKWEAR, OVERLAYS, PARTY_COLORS,
  PATTERNS, SHIRT_COLORS, SHOES, SILHOUETTES, SKINS, SLEEVES, SOCK_COLORS, SQUARES, SUIT_COLORS, SUIT_DEFAULT, SUIT_FABRICS, SUIT_STYLES,
  VEILS, VESTS, costRange, moneyRange, setPartySize, suitStyle, surpriseGown, surpriseSuit, tidyGown,
  type Buy, type ColorMode, type Formation, type Gown, type Kind, type Person, type Room, type Suit,
  type BridesmaidsRoom, type GroomsmenRoom,
} from "@/lib/attire/model";
import type { Focus } from "./engine/stage";
import { Cards, Pills, Section, Slider, Stepper, Swatches, Toggle } from "./ui/controls";
import { DressGlyph, Portrait, SuitGlyph } from "./ui/glyphs";
import { sfx } from "./ui/sound";

export type Api = {
  kind: Kind;
  room: Room;
  change: (next: Room, coalesce?: string) => void;
  /** The look on show: the single look, the party's shared look, or the selected person's look. */
  gown: Gown;
  suit: Suit;
  setGown: (patch: Partial<Gown>, coalesce?: string) => void;
  setSuit: (patch: Partial<Suit>, coalesce?: string) => void;
  person: Person;
  setPerson: (patch: Partial<Person>, coalesce?: string) => void;
  sel: number;
  select: (i: number) => void;
  focus: (f: Focus) => void;
  /** Read another room's saved draft (the wedding's, or this device's if newer) (for "match the groom" and "match the bride's flowers"). */
  peek: (k: Kind) => Room | null;
};

export type Step = { key: string; label: string; title: string; hint: string; focus: Focus; scoped?: boolean; render: (a: Api) => React.ReactNode };

// ---------- Starting looks ----------

const GOWN_LOOKS: { key: string; name: string; sub: string; g: Partial<Gown> }[] = [
  { key: "classic", name: "Classic princess", sub: "Ball gown, sweetheart", g: { silhouette: "ballgown", neckline: "sweetheart", fabric: "mikado", volume: 0.8, train: 0.55, veil: "cathedral", overlay: "none", sleeves: "none", bouquet: "round", hairPiece: "tiara", color: "#FBFBF8" } },
  { key: "minimal", name: "Modern minimal", sub: "Crepe sheath, open back", g: { silhouette: "sheath", neckline: "square", fabric: "crepe", back: "open", volume: 0.2, train: 0.25, veil: "fingertip", overlay: "none", sleeves: "none", bouquet: "single", hairPiece: "none", color: "#F6F0E1" } },
  { key: "boho", name: "Boho lace", sub: "A-line, bishop sleeves", g: { silhouette: "aline", neckline: "vneck", fabric: "chiffon", overlay: "lace", sleeves: "bishop", back: "low", volume: 0.45, train: 0.2, veil: "none", bouquet: "cascade", hairPiece: "flowers", color: "#F6F0E1", blooms: BLOOM_PALETTES[2].blooms } },
  { key: "hollywood", name: "Old Hollywood", sub: "Satin mermaid", g: { silhouette: "mermaid", neckline: "offshoulder", fabric: "satin", overlay: "none", sleeves: "none", volume: 0.55, train: 0.5, veil: "birdcage", bouquet: "posy", hairPiece: "comb", color: "#EEDCC0", back: "low" } },
  { key: "garden", name: "Garden romance", sub: "Tulle, puff sleeves", g: { silhouette: "fitflare", neckline: "scoop", fabric: "tulle", overlay: "beaded", sleeves: "puff", volume: 0.7, train: 0.35, veil: "elbow", bouquet: "round", hairPiece: "flowers", color: "#F3D9D3", blooms: BLOOM_PALETTES[1].blooms } },
];
const SUIT_LOOKS: { key: string; name: string; sub: string; s: Partial<Suit> }[] = [
  { key: "blacktie", name: "Black tie", sub: "Peak lapel tuxedo", s: { ...suitStyle(SUIT_DEFAULT, "tux"), color: "#16171A", lapel: "peak", neckColor: "#141416", square: "flat", squareColor: "#FAFAF7", shoes: "patent", shoeColor: "#0D0D0F" } },
  { key: "velvet", name: "Midnight velvet", sub: "Shawl collar, evening", s: { ...suitStyle(SUIT_DEFAULT, "tux"), fabric: "velvet", color: "#1A2238", lapel: "shawl", trousers: "#16171A", neckColor: "#141416" } },
  { key: "linen", name: "Summer linen", sub: "Tan, open collar", s: { ...suitStyle(SUIT_DEFAULT, "suit"), fabric: "linen", color: "#B49470", lapel: "notch", buttons: "two", neckwear: "none", shirt: "#FAFAF7", square: "puff", squareColor: "#E9BDB5", shoes: "loafer", shoeColor: "#5B3420", break: "cropped", socks: "#E3775E", bout: "sprig" } },
  { key: "navy", name: "Modern navy", sub: "Slim suit, skinny tie", s: { ...suitStyle(SUIT_DEFAULT, "suit"), color: "#22325A", lapel: "notch", buttons: "two", neckwear: "skinny", neckColor: "#8FA6BC", shoes: "oxford", shoeColor: "#5B3420", break: "none", bout: "rose", boutColor: "#E9BDB5" } },
  { key: "tweed", name: "Country tweed", sub: "Three-piece, herringbone", s: { ...suitStyle(SUIT_DEFAULT, "three"), fabric: "tweed", color: "#5A3E2B", pattern: "herringbone", lapel: "notch", neckwear: "tie", neckColor: "#24402F", shoes: "boot", shoeColor: "#4A2E1E", bout: "billy" } },
];

// ---------- Shared pieces ----------

function YouPanel({ a, masc }: { a: Api; masc: boolean }) {
  const p = a.person;
  const styles = HAIR_STYLES.filter((h) => (masc ? ["crop", "quiff", "curls", "buzz", "long", "bob", "ponytail"] : ["updo", "chignon", "waves", "halfup", "braid", "ponytail", "bob", "long", "curls", "crop"]).includes(h.key));
  return (
    <>
      <Section label="Skin"><Swatches colors={SKINS} value={p.skin} onPick={(hex, c) => a.setPerson({ skin: hex }, c)} custom={false} /></Section>
      <Section label="Hair"><Pills options={styles.map((h) => ({ key: h.key, name: h.name }))} value={p.hair} onPick={(k) => a.setPerson({ hair: k })} /></Section>
      <Section label="Hair color"><Swatches colors={HAIR_COLORS} value={p.hairColor} onPick={(hex, c) => a.setPerson({ hairColor: hex }, c)} /></Section>
      <Section label="Height"><Slider value={p.height} min={-1} max={1} onChange={(v, c) => a.setPerson({ height: v }, c)} left="Shorter" right="Taller" label="Height" coalesce="height" /></Section>
      <Section label="Build"><Slider value={p.build} min={-1} max={1} onChange={(v, c) => a.setPerson({ build: v }, c)} left="Slimmer" right="Fuller" label="Build" coalesce="build" /></Section>
      <Section label="Shape"><Slider value={p.curve} onChange={(v, c) => a.setPerson({ curve: v }, c)} left="Straighter" right="Curvier" label="Shape" coalesce="curve" /></Section>
      {masc ? (
        <Section label="Face"><Pills options={[{ key: "none", name: "Clean shaven" }, { key: "stubble", name: "Stubble" }, { key: "beard", name: "Beard" }, { key: "mustache", name: "Mustache" }]} value={p.facial} onPick={(k) => a.setPerson({ facial: k })} /></Section>
      ) : (
        <Section label="Lips"><Swatches colors={LIP_COLORS} value={p.lips} onPick={(hex, c) => a.setPerson({ lips: hex }, c)} custom={false} size={30} /></Section>
      )}
      <Section label="Glasses"><Pills options={[{ key: "none", name: "None" }, { key: "round", name: "Round" }, { key: "square", name: "Square" }]} value={p.glasses} onPick={(k) => a.setPerson({ glasses: k })} /></Section>
    </>
  );
}

function PartyPanel({ a }: { a: Api }) {
  const r = a.room as BridesmaidsRoom | GroomsmenRoom;
  const masc = r.kind === "groomsmen";
  const honor = masc ? "Best man" : "Maid of honor";
  const m = r.members[a.sel];
  return (
    <>
      <Section label={masc ? "How many groomsmen" : "How many bridesmaids"} aside="Tap a person to dress them">
        <div className="flex flex-wrap items-center gap-3">
          <Stepper value={r.members.length} min={1} max={MAX_PARTY} label="people" onChange={(n) => { a.change(setPartySize(r, n) as Room); if (a.sel >= n) a.select(n - 1); }} />
        </div>
      </Section>
      <div className="-mx-4 mb-4 flex gap-2 overflow-x-auto px-4 pb-1">
        {r.members.map((p, i) => (
          <button key={p.id} type="button" onClick={() => { sfx.tick(); a.select(i); }} aria-pressed={i === a.sel}
            className="flex shrink-0 flex-col items-center gap-1 rounded-[12px] px-1.5 py-1 transition aria-pressed:bg-[color-mix(in_srgb,var(--color-brass)_14%,transparent)]">
            <Portrait skin={p.skin} hair={p.hairColor} size={44} ring={i === a.sel ? "var(--color-brass)" : undefined} />
            <span className="max-w-16 truncate text-xs text-text">{p.name || `#${i + 1}`}</span>
            {r.honorId === p.id ? <span className="-mt-1 text-[10px] font-medium text-[var(--color-brass-deep)]">{honor}</span> : null}
          </button>
        ))}
      </div>
      {m && (
        <div className="rounded-[14px] border border-border bg-surface p-3">
          <label className="label" htmlFor="attire-name">Name</label>
          <input id="attire-name" className="input mb-3" value={m.name} maxLength={40} placeholder={`Person ${a.sel + 1}`} onChange={(e) => a.setPerson({ name: e.target.value }, "name")} />
          <div className="mb-3"><Toggle on={r.honorId === m.id} onChange={(v) => a.change({ ...r, honorId: v ? m.id : null } as Room)} label={`${honor}: front of the line`} /></div>
          <YouPanel a={a} masc={masc} />
        </div>
      )}
    </>
  );
}

function PlanNote({ room }: { room: Room }) {
  const c = costRange(room);
  return <p className="mt-1 text-xs text-text-muted">This look usually runs <span className="font-medium text-text">{moneyRange(c)}</span>.</p>;
}

function ColorStory({ a, what }: { a: Api; what: string }) {
  const r = a.room as BridesmaidsRoom | GroomsmenRoom;
  const set = (patch: Partial<BridesmaidsRoom>) => a.change({ ...r, ...patch } as Room);
  const modes: { key: ColorMode; name: string; sub: string }[] = [
    { key: "same", name: "All matching", sub: `One ${what} color` },
    { key: "ombre", name: "Ombre", sub: "Light to dark down the line" },
    { key: "palette", name: "Mix a palette", sub: "Two to five colors" },
  ];
  const strip = r.members.map((_, i) => {
    const n = r.members.length;
    if (r.colorMode === "same") return r.kind === "bridesmaids" ? r.base.color : (r.base as Suit).neckColor;
    if (r.colorMode === "palette") return r.palette[i % r.palette.length];
    const t = n <= 1 ? 0 : i / (n - 1);
    const pa = parseInt(r.palette[0].slice(1), 16), pb = parseInt(r.palette[r.palette.length - 1].slice(1), 16);
    const ch = (s: number) => Math.round(((pa >> s) & 255) + (((pb >> s) & 255) - ((pa >> s) & 255)) * t);
    return `rgb(${ch(16)},${ch(8)},${ch(0)})`;
  });
  return (
    <>
      <Section label="Color story">
        <Cards options={modes} value={r.colorMode} onPick={(k) => { sfx.sparkle(); set({ colorMode: k, palette: k === "ombre" ? [r.palette[0], r.palette[r.palette.length - 1]] : r.palette }); }}
          art={(k) => <span className="flex h-10 w-[80px] overflow-hidden rounded-md">{(k === "same" ? [PARTY_COLORS[0].hex] : k === "ombre" ? ["#DCE5EE", "#A9BCD0", "#7189A3", "#3E5675"] : ["#8FA6BC", "#A5B39A", "#E9BDB5", "#C99A2E"]).map((c) => <span key={c} className="flex-1" style={{ background: c }} />)}</span>} />
      </Section>
      <div className="mb-4 flex h-3 overflow-hidden rounded-full shadow-inner" aria-hidden>{strip.map((c, i) => <span key={i} className="flex-1 transition-colors duration-500" style={{ background: c }} />)}</div>
      {r.colorMode === "same" ? (
        <Section label={`${what[0].toUpperCase()}${what.slice(1)} color`}>
          <Swatches colors={PARTY_COLORS} value={r.kind === "bridesmaids" ? r.base.color : (r.base as Suit).neckColor}
            onPick={(hex, c) => (r.kind === "bridesmaids" ? a.setGown({ color: hex }, c) : a.setSuit({ neckColor: hex, squareColor: hex }, c))} />
        </Section>
      ) : (
        r.palette.map((hex, i) => (
          <Section key={i} label={r.colorMode === "ombre" ? (i === 0 ? "Lightest (first in line)" : "Darkest (end of the line)") : `Color ${i + 1}`}
            aside={r.colorMode === "palette" && r.palette.length > 2 ? <button type="button" className="text-primary" onClick={() => set({ palette: r.palette.filter((_, j) => j !== i) })}>Remove</button> : undefined}>
            <Swatches colors={PARTY_COLORS} value={hex} onPick={(h, c) => a.change({ ...r, palette: r.palette.map((x, j) => (j === i ? h : x)) } as Room, c ? `pal-${i}` : undefined)} size={32} />
          </Section>
        ))
      )}
      {r.colorMode === "palette" && r.palette.length < 5 && (
        <button type="button" className="btn btn-secondary btn-sm mb-4" onClick={() => set({ palette: [...r.palette, PARTY_COLORS[(r.palette.length * 3) % PARTY_COLORS.length].hex] })}>Add a color</button>
      )}
    </>
  );
}

const FORMATIONS: { key: Formation; name: string; sub: string }[] = [
  { key: "row", name: "Straight row", sub: "Classic portrait" },
  { key: "arc", name: "Gentle arc", sub: "Everyone's face shows" },
  { key: "vee", name: "V shape", sub: "Honor attendant at the point" },
  { key: "pairs", name: "Pairs", sub: "Two by two" },
];
function FormationArt({ f }: { f: Formation }) {
  const pts = f === "row" ? [[10, 20], [26, 20], [42, 20], [58, 20], [74, 20]] : f === "arc" ? [[10, 14], [26, 21], [42, 24], [58, 21], [74, 14]] : f === "vee" ? [[10, 10], [26, 17], [42, 26], [58, 17], [74, 10]] : [[12, 20], [22, 20], [42, 20], [52, 20], [72, 20]];
  return <svg viewBox="0 0 84 34" width={84} height={34} aria-hidden>{pts.map(([x, y], i) => <g key={i}><circle cx={x} cy={y - 7} r={3.4} fill="#C9A88A" /><rect x={x - 4} y={y - 3} width={8} height={10} rx={3} fill={i === 2 ? "#C8902E" : "#8FA6BC"} /></g>)}</svg>;
}

// ---------- The rooms ----------

export function stepsFor(kind: Kind): Step[] {
  switch (kind) {
    case "gown": return GOWN_STEPS;
    case "suit": return SUIT_STEPS;
    case "bridesmaids": return BRIDESMAID_STEPS;
    case "groomsmen": return GROOMSMEN_STEPS;
  }
}

const gownCards = (a: Api, bridal: boolean) => ({
  silhouette: <Cards options={SILHOUETTES.map((s) => ({ key: s.key, name: s.name }))} value={a.gown.silhouette} onPick={(k) => a.setGown(tidyGown({ ...a.gown, silhouette: k }))} art={(k) => <DressGlyph g={tidyGown({ ...a.gown, silhouette: k })} bridal={false} size={52} />} />,
  neckline: <Cards options={NECKLINES} value={a.gown.neckline} cols={4} onPick={(k) => a.setGown(tidyGown({ ...a.gown, neckline: k }))} art={(k) => <span className="block translate-y-[34%] scale-[1.9]"><DressGlyph g={{ ...a.gown, neckline: k, veil: "none" }} bridal={false} size={52} /></span>} />,
  sleeves: <Cards options={SLEEVES} value={a.gown.sleeves} onPick={(k) => a.setGown(tidyGown({ ...a.gown, sleeves: k }))} art={(k) => <span className="block translate-y-[22%] scale-[1.45]"><DressGlyph g={{ ...a.gown, sleeves: k, veil: "none" }} bridal={false} size={52} /></span>} />,
  fabric: <Cards options={GOWN_FABRICS.filter((f) => bridal || f.key !== "mikado").map((f) => ({ key: f.key, name: f.name, sub: f.blurb }))} value={a.gown.fabric} sound="swish" onPick={(k) => { if (k === "sequin") sfx.sparkle(); a.setGown({ fabric: k }); }} art={(k) => <FabricChip fabric={k} color={a.gown.color} />} />,
  bridal,
});

/** A fabric sample: drawn with the light falling across it the way that fabric catches light. */
function FabricChip({ fabric, color }: { fabric: string; color: string }) {
  const bg: Record<string, string> = {
    satin: `linear-gradient(115deg, ${color} 0%, #ffffff 38%, ${color} 52%, rgba(0,0,0,0.12) 80%), ${color}`,
    crepe: `repeating-radial-gradient(circle at 30% 30%, rgba(0,0,0,0.05) 0 1px, transparent 1px 3px), ${color}`,
    mikado: `linear-gradient(120deg, ${color} 10%, rgba(255,255,255,0.5) 45%, ${color} 70%), repeating-linear-gradient(90deg, rgba(0,0,0,0.05) 0 1px, transparent 1px 3px), ${color}`,
    chiffon: `repeating-linear-gradient(100deg, rgba(255,255,255,0.35) 0 6px, rgba(0,0,0,0.06) 6px 14px), ${color}`,
    tulle: `radial-gradient(circle, rgba(255,255,255,0.7) 1px, transparent 1.5px) 0 0/5px 5px, ${color}`,
    velvet: `radial-gradient(ellipse at 30% 25%, rgba(255,255,255,0.35), transparent 55%), radial-gradient(ellipse at 70% 80%, rgba(0,0,0,0.35), transparent 60%), ${color}`,
    sequin: `radial-gradient(circle, rgba(255,255,255,0.9) 1.3px, transparent 2px) 0 0/6px 6px, radial-gradient(circle, rgba(0,0,0,0.15) 1.3px, transparent 2px) 3px 3px/6px 6px, ${color}`,
    wool: `repeating-linear-gradient(45deg, rgba(255,255,255,0.06) 0 1px, transparent 1px 3px), ${color}`,
    linen: `repeating-linear-gradient(0deg, rgba(255,255,255,0.12) 0 1px, transparent 1px 3px), repeating-linear-gradient(90deg, rgba(0,0,0,0.08) 0 1px, transparent 1px 4px), ${color}`,
    tweed: `radial-gradient(circle, rgba(255,255,255,0.25) 1px, transparent 1.5px) 0 0/4px 4px, radial-gradient(circle, rgba(0,0,0,0.25) 1px, transparent 1.5px) 2px 2px/5px 5px, ${color}`,
  };
  return <span className="block size-[64px] rounded-[10px] shadow-[inset_0_-6px_12px_rgba(0,0,0,0.12),0_2px_6px_rgba(0,0,0,0.1)]" style={{ background: bg[fabric] ?? color }} />;
}

const GOWN_STEPS: Step[] = [
  {
    key: "start", label: "Start", title: "Pick a starting look", hint: "Every look is a starting point. Change any piece after.", focus: "full",
    render: (a) => (
      <>
        <Cards options={[...GOWN_LOOKS.map((l) => ({ key: l.key, name: l.name, sub: l.sub })), { key: "surprise", name: "Surprise me", sub: "Roll the dice" }]} value={"" as string}
          onPick={(k) => {
            if (k === "surprise") { sfx.sparkle(); a.setGown(surpriseGown(Date.now(), true)); return; }
            const l = GOWN_LOOKS.find((x) => x.key === k)!;
            sfx.swish();
            a.setGown(tidyGown({ ...GOWN_DEFAULT, ...l.g }));
          }}
          art={(k) => (k === "surprise" ? <Dices className="text-[var(--color-brass)]" size={36} /> : <DressGlyph g={tidyGown({ ...GOWN_DEFAULT, ...GOWN_LOOKS.find((x) => x.key === k)!.g })} size={52} />)} />
        <PlanNote room={a.room} />
      </>
    ),
  },
  { key: "you", label: "You", title: "Make them you", hint: "Skin, hair, height and shape, so the gown is fitted on you.", focus: "full", render: (a) => <YouPanel a={a} masc={false} /> },
  {
    key: "silhouette", label: "Shape", title: "Silhouette", hint: "Drag the gold handle on the waist to move the waistline.", focus: "full",
    render: (a) => (
      <>
        <Section label="Shape">{gownCards(a, true).silhouette}</Section>
        <Section label="Fullness"><Slider value={a.gown.volume} onChange={(v, c) => a.setGown(tidyGown({ ...a.gown, volume: v }), c)} left="Close" right="Full" label="Fullness" coalesce="volume" /></Section>
        <Section label="Waistline"><Slider value={a.gown.waist} onChange={(v, c) => a.setGown({ waist: v }, c)} left="Empire" right="Dropped" label="Waistline" coalesce="waist" /></Section>
      </>
    ),
  },
  {
    key: "neckline", label: "Neckline", title: "Neckline and back", hint: "The camera turns so you can see the back.", focus: "top",
    render: (a) => (
      <>
        <Section label="Neckline">{gownCards(a, true).neckline}</Section>
        <Section label="Back" aside={<button type="button" className="text-primary" onClick={() => a.focus("back")}>See the back</button>}>
          <Pills options={BACKS} value={a.gown.back} onPick={(k) => { a.setGown({ back: k }); a.focus("back"); }} />
        </Section>
      </>
    ),
  },
  { key: "sleeves", label: "Sleeves", title: "Sleeves", hint: "From bare shoulders to sheer bishop sleeves.", focus: "top", render: (a) => <Section label="Sleeves">{gownCards(a, true).sleeves}</Section> },
  {
    key: "fabric", label: "Fabric", title: "Fabric and color", hint: "Fabric first: it decides how the color catches the light.", focus: "skirt",
    render: (a) => (
      <>
        <Section label="Fabric">{gownCards(a, true).fabric}</Section>
        <Section label="Whites and ivories"><Swatches colors={BRIDAL_WHITES} value={a.gown.color} onPick={(hex, c) => a.setGown({ color: hex }, c)} custom={false} /></Section>
        <Section label="Or go bold"><Swatches colors={BOLD_BRIDAL} value={a.gown.color} onPick={(hex, c) => a.setGown({ color: hex }, c)} /></Section>
        <Section label="Overlay"><Pills options={OVERLAYS} value={a.gown.overlay} onPick={(k) => { if (k === "beaded") sfx.sparkle(); a.setGown({ overlay: k }); }} /></Section>
      </>
    ),
  },
  {
    key: "details", label: "Details", title: "Details", hint: "A belt, something in your hair.", focus: "top",
    render: (a) => (
      <>
        <Section label="Belt or sash"><Pills options={[{ key: "none", name: "None" }, { key: "ribbon", name: "Satin ribbon" }, { key: "jeweled", name: "Jeweled belt" }]} value={a.gown.sash} onPick={(k) => { if (k === "jeweled") sfx.sparkle(); a.setGown({ sash: k }); }} /></Section>
        {a.gown.sash === "ribbon" && <Section label="Ribbon color"><Swatches colors={ACCENT_COLORS} value={a.gown.sashColor} onPick={(hex, c) => a.setGown({ sashColor: hex }, c)} size={32} /></Section>}
        <Section label="In your hair" aside={<button type="button" className="text-primary" onClick={() => a.focus("face")}>Look closer</button>}>
          <Pills options={HAIR_PIECES} value={a.gown.hairPiece} onPick={(k) => { if (k === "tiara") sfx.sparkle(); a.setGown({ hairPiece: k }); a.focus("face"); }} />
        </Section>
      </>
    ),
  },
  {
    key: "veil", label: "Veil", title: "Train and veil", hint: "Drag the gold handle on the floor to pull the train longer.", focus: "train",
    render: (a) => (
      <>
        <Section label="Train"><Slider value={a.gown.train} onChange={(v, c) => a.setGown({ train: v, length: "floor" }, c)} left="None" right="Cathedral" label="Train" coalesce="train" /></Section>
        <Section label="Veil"><Cards options={VEILS} value={a.gown.veil} onPick={(k) => a.setGown({ veil: k })} art={(k) => <DressGlyph g={{ ...a.gown, veil: k }} size={46} />} /></Section>
      </>
    ),
  },
  {
    key: "flowers", label: "Flowers", title: "Your bouquet", hint: "Shape first, then the flowers' colors.", focus: "top",
    render: (a) => <BouquetPanel a={a} />,
  },
];

function BouquetPanel({ a }: { a: Api }) {
  const bride = a.kind === "bridesmaids" ? (a.peek("gown") as { gown?: Gown } | null) : null;
  return (
    <>
      <Section label="Shape"><Pills options={BOUQUETS} value={a.gown.bouquet} onPick={(k) => a.setGown({ bouquet: k })} /></Section>
      <Section label="Flowers" aside={bride?.gown ? <button type="button" className="text-primary" onClick={() => { sfx.sparkle(); a.setGown({ blooms: bride.gown!.blooms }); }}>Match the bride&apos;s bouquet</button> : undefined}>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {BLOOM_PALETTES.map((p) => {
            const on = p.blooms.join() === a.gown.blooms.join();
            return (
              <button key={p.name} type="button" aria-pressed={on} onClick={() => { sfx.tick(); a.setGown({ blooms: p.blooms }); }}
                className="flex items-center gap-2 rounded-[12px] border border-border bg-surface p-2 text-left text-sm transition active:scale-95 aria-pressed:border-[var(--color-brass)] aria-pressed:shadow-[0_4px_12px_rgba(200,144,46,0.2)]">
                <span className="flex -space-x-1.5">{p.blooms.map((c) => <span key={c} className="size-5 rounded-full border border-white" style={{ background: c }} />)}</span>
                {p.name}
              </button>
            );
          })}
        </div>
      </Section>
    </>
  );
}

const SUIT_STEPS: Step[] = [
  {
    key: "start", label: "Start", title: "Pick a starting look", hint: "A finished look to start from. Change any piece after.", focus: "full",
    render: (a) => (
      <>
        <Cards options={[...SUIT_LOOKS.map((l) => ({ key: l.key, name: l.name, sub: l.sub })), { key: "surprise", name: "Surprise me", sub: "Roll the dice" }]} value={"" as string}
          onPick={(k) => {
            if (k === "surprise") { sfx.sparkle(); a.setSuit(surpriseSuit(Date.now())); return; }
            sfx.swish();
            a.setSuit({ ...SUIT_DEFAULT, ...SUIT_LOOKS.find((x) => x.key === k)!.s });
          }}
          art={(k) => (k === "surprise" ? <Dices className="text-[var(--color-brass)]" size={36} /> : <SuitGlyph s={{ ...SUIT_DEFAULT, ...SUIT_LOOKS.find((x) => x.key === k)!.s }} size={52} />)} />
        <PlanNote room={a.room} />
      </>
    ),
  },
  { key: "you", label: "You", title: "Make him you", hint: "Skin, hair, height and build, so it's tailored to you.", focus: "full", render: (a) => <YouPanel a={a} masc /> },
  {
    key: "style", label: "Style", title: "Tuxedo or suit", hint: "Picking a style sets the pieces that go with it.", focus: "full",
    render: (a) => (
      <>
        <Section label="Style"><Cards options={SUIT_STYLES.map((s) => ({ key: s.key, name: s.name, sub: s.blurb }))} value={a.suit.style} onPick={(k) => a.setSuit(suitStyle(a.suit, k))} art={(k) => <SuitGlyph s={suitStyle(a.suit, k)} size={52} />} cols={2} /></Section>
        {a.room.kind === "suit" && <BuyPanel a={a} />}
      </>
    ),
  },
  {
    key: "cloth", label: "Cloth", title: "The cloth wall", hint: "Tap any bolt on the shelves to try it on.", focus: "full",
    render: (a) => (
      <>
        <Section label="Color"><Swatches colors={SUIT_COLORS} value={a.suit.color} onPick={(hex, c) => a.setSuit({ color: hex }, c)} /></Section>
        <Section label="Cloth"><Cards options={SUIT_FABRICS.map((f) => ({ key: f.key, name: f.name, sub: f.blurb }))} value={a.suit.fabric} sound="swish" onPick={(k) => a.setSuit({ fabric: k })} art={(k) => <FabricChip fabric={k} color={a.suit.color} />} cols={4} /></Section>
        <Section label="Pattern"><Pills options={PATTERNS} value={a.suit.pattern} onPick={(k) => a.setSuit({ pattern: k })} /></Section>
        <Section label="Trousers"><Pills options={[{ key: "match", name: "Match the jacket" }, { key: "black", name: "Black" }, { key: "grey", name: "Grey" }]} value={a.suit.trousers == null ? "match" : a.suit.trousers === "#16171A" ? "black" : "grey"} onPick={(k) => a.setSuit({ trousers: k === "match" ? null : k === "black" ? "#16171A" : "#7D8085" })} /></Section>
      </>
    ),
  },
  {
    key: "jacket", label: "Jacket", title: "The jacket", hint: "Lapel, buttons and fit.", focus: "lapel",
    render: (a) => (
      <>
        <Section label="Lapel"><Cards options={LAPELS} value={a.suit.lapel} onPick={(k) => a.setSuit({ lapel: k })} art={(k) => <span className="block translate-y-[24%] scale-[1.7]"><SuitGlyph s={{ ...a.suit, lapel: k }} size={52} /></span>} /></Section>
        <Section label="Lapel width"><Slider value={a.suit.lapelWidth} onChange={(v, c) => a.setSuit({ lapelWidth: v }, c)} left="Slim" right="Wide" label="Lapel width" coalesce="lapelw" /></Section>
        <Section label="Buttons"><Pills options={BUTTONS} value={a.suit.buttons} onPick={(k) => a.setSuit({ buttons: k })} /></Section>
        <Section label="Fit"><Pills options={[{ key: "slim", name: "Slim" }, { key: "classic", name: "Classic" }]} value={a.suit.fit} onPick={(k) => a.setSuit({ fit: k })} /></Section>
        <Toggle on={a.suit.facing} onChange={(v) => a.setSuit({ facing: v })} label="Satin lapels" />
      </>
    ),
  },
  {
    key: "shirt", label: "Shirt and tie", title: "Shirt and neckwear", hint: "The neckwear is where personality shows.", focus: "lapel",
    render: (a) => (
      <>
        <Section label="Neckwear"><Cards options={NECKWEAR} value={a.suit.neckwear} cols={3} onPick={(k) => a.setSuit({ neckwear: k })} art={(k) => <span className="block translate-y-[26%] scale-[1.8]"><SuitGlyph s={{ ...a.suit, neckwear: k }} size={52} /></span>} /></Section>
        {a.suit.neckwear !== "none" && <Section label="Tie color"><Swatches colors={ACCENT_COLORS} value={a.suit.neckColor} onPick={(hex, c) => a.setSuit({ neckColor: hex }, c)} size={32} /></Section>}
        <Section label="Shirt"><Swatches colors={SHIRT_COLORS} value={a.suit.shirt} onPick={(hex, c) => a.setSuit({ shirt: hex }, c)} size={32} /></Section>
      </>
    ),
  },
  {
    key: "accents", label: "Accents", title: "Vest and accents", hint: "Pocket square and boutonniere.", focus: "lapel",
    render: (a) => (
      <>
        <Section label="Under the jacket"><Pills options={VESTS} value={a.suit.vest} onPick={(k) => a.setSuit({ vest: k })} /></Section>
        {a.suit.vest !== "none" && <Section label={a.suit.vest === "vest" ? "Vest color" : "Cummerbund color"}><Swatches colors={[{ name: "Match the suit", hex: a.suit.color }, ...ACCENT_COLORS]} value={a.suit.vestColor ?? a.suit.color} onPick={(hex, c) => a.setSuit({ vestColor: hex === a.suit.color ? null : hex }, c)} size={30} /></Section>}
        <Section label="Pocket square"><Pills options={SQUARES} value={a.suit.square} onPick={(k) => a.setSuit({ square: k })} /></Section>
        {a.suit.square !== "none" && <Swatches colors={ACCENT_COLORS} value={a.suit.squareColor} onPick={(hex, c) => a.setSuit({ squareColor: hex }, c)} size={30} />}
        <div className="h-4" />
        <Section label="Boutonniere"><Pills options={BOUTS} value={a.suit.bout} onPick={(k) => a.setSuit({ bout: k })} /></Section>
        {a.suit.bout === "rose" && <Swatches colors={BLOOM_PALETTES.flatMap((p) => p.blooms.slice(0, 1)).map((hex) => ({ name: "Rose", hex }))} value={a.suit.boutColor} onPick={(hex, c) => a.setSuit({ boutColor: hex }, c)} size={30} custom={false} />}
      </>
    ),
  },
  {
    key: "shoes", label: "Shoes", title: "Shoes and socks", hint: "Crop the trousers to show off the socks.", focus: "shoes",
    render: (a) => (
      <>
        <Section label="Shoes"><Pills options={SHOES} value={a.suit.shoes} onPick={(k) => a.setSuit({ shoes: k, shoeColor: SHOES.find((x) => x.key === k)!.color })} /></Section>
        <Section label="Trouser length"><Pills options={BREAKS} value={a.suit.break} onPick={(k) => a.setSuit({ break: k })} /></Section>
        <Section label="Socks" aside={a.suit.break !== "cropped" ? "Show them with Cropped" : undefined}><Swatches colors={SOCK_COLORS} value={a.suit.socks} onPick={(hex, c) => a.setSuit({ socks: hex, ...(a.suit.break !== "cropped" ? { break: "cropped" } : {}) }, c)} size={30} /></Section>
      </>
    ),
  },
];

function BuyPanel({ a }: { a: Api }) {
  const r = a.room as Room & { buy: Buy };
  const opts: { key: Buy; name: string; sub: string }[] = [
    { key: "rent", name: "Rent", sub: "$170–280" }, { key: "buy", name: "Buy", sub: "$500–1,200" }, { key: "custom", name: "Made to measure", sub: "$1,200–2,800" },
  ];
  return (
    <Section label={r.kind === "groomsmen" ? "Each groomsman will" : "Rent or buy"}>
      <Cards options={opts} value={r.buy} onPick={(k) => a.change({ ...r, buy: k } as Room)} cols={3} />
    </Section>
  );
}

const BRIDESMAID_STEPS: Step[] = [
  { key: "party", label: "The party", title: "Your bridesmaids", hint: "Add everyone, then tap a person to make them look like them.", focus: "group", render: (a) => <PartyPanel a={a} /> },
  { key: "colors", label: "Colors", title: "Color story", hint: "All matching, an ombre down the line, or a mixed palette.", focus: "group", render: (a) => <ColorStory a={a} what="dress" /> },
  {
    key: "dress", label: "Dress", title: "The dress", hint: "Change it for everyone, or tap one person and change just theirs.", focus: "full", scoped: true,
    render: (a) => (
      <>
        <Section label="Shape">{gownCards(a, false).silhouette}</Section>
        <Section label="Length" aside="Or drag the gold handle at the hem"><Pills options={LENGTHS} value={a.gown.length} onPick={(k) => a.setGown(tidyGown({ ...a.gown, length: k }))} /></Section>
        <Section label="Neckline">{gownCards(a, false).neckline}</Section>
        <Section label="Leg slit"><Slider value={a.gown.slit} onChange={(v, c) => a.setGown({ slit: v }, c)} left="None" right="High" label="Leg slit" coalesce="slit" /></Section>
        <Section label="Sleeves"><Pills options={SLEEVES} value={a.gown.sleeves} onPick={(k) => a.setGown(tidyGown({ ...a.gown, sleeves: k }))} /></Section>
        <Section label="Fabric">{gownCards(a, false).fabric}</Section>
        <Section label="Back"><Pills options={BACKS} value={a.gown.back} onPick={(k) => { a.setGown({ back: k }); a.focus("back"); }} /></Section>
      </>
    ),
  },
  { key: "flowers", label: "Flowers", title: "Bouquets", hint: "Smaller than the bride's, usually.", focus: "top", scoped: true, render: (a) => <BouquetPanel a={a} /> },
  { key: "lineup", label: "Lineup", title: "The lineup", hint: "How they stand for the photos.", focus: "group", render: (a) => <LineupPanel a={a} /> },
];

function LineupPanel({ a }: { a: Api }) {
  const r = a.room as BridesmaidsRoom | GroomsmenRoom;
  return (
    <>
      <Section label="Formation"><Cards options={FORMATIONS} value={r.formation} cols={2} onPick={(k) => a.change({ ...r, formation: k } as Room)} art={(k) => <FormationArt f={k} />} /></Section>
      <p className="text-xs text-text-muted">Drag across a person to turn them. Tap one to change just their look.</p>
    </>
  );
}

const GROOMSMEN_STEPS: Step[] = [
  { key: "party", label: "The party", title: "Your groomsmen", hint: "Add everyone, then tap a person to make them look like them.", focus: "group", render: (a) => <PartyPanel a={a} /> },
  {
    key: "match", label: "With the groom", title: "Next to the groom", hint: "Start from the groom's look, or let him stand out.", focus: "group",
    render: (a) => {
      const groom = a.peek("suit") as { suit?: Suit } | null;
      const r = a.room as GroomsmenRoom;
      const apply = (s: Suit) => { sfx.swish(); a.change({ ...r, base: s, overrides: {}, colorMode: "same" } as Room); };
      const opts = [
        { key: "same", name: "Same as the groom", sub: groom?.suit ? "Copies his look" : "Design the groom first", s: groom?.suit ?? null },
        { key: "standout", name: "Groom stands out", sub: "He's in a tux, they're in suits", s: groom?.suit ? { ...GROOMSMAN_DEFAULT, color: groom.suit.style === "tux" ? "#3A3D42" : "#7D8085", neckColor: groom.suit.neckColor === "#141416" ? "#8FA6BC" : groom.suit.neckColor } : GROOMSMAN_DEFAULT },
        { key: "blacktie", name: "Classic black tie", sub: "Everyone in tuxedos", s: { ...suitStyle(GROOMSMAN_DEFAULT, "tux"), color: "#16171A", neckColor: "#141416", lapel: "notch" as const } },
        { key: "relaxed", name: "Relaxed", sub: "Light suits, no ties", s: { ...GROOMSMAN_DEFAULT, fabric: "linen" as const, color: "#B49470", neckwear: "none" as const, shoes: "loafer" as const, shoeColor: "#5B3420", break: "cropped" as const } },
      ];
      return (
        <>
          <Cards options={opts.map((o) => ({ key: o.key, name: o.name, sub: o.sub }))} value={"" as string} cols={2}
            onPick={(k) => { const o = opts.find((x) => x.key === k)!; if (o.s) apply(o.s); }}
            art={(k) => { const o = opts.find((x) => x.key === k)!; return o.s ? <SuitGlyph s={o.s} size={50} /> : <Sparkles className="text-text-muted" />; }} />
          <BuyPanel a={a} />
        </>
      );
    },
  },
  {
    key: "suit", label: "Suit", title: "The suit", hint: "Change it for everyone, or tap one person and change just theirs.", focus: "full", scoped: true,
    render: (a) => (
      <>
        <Section label="Style"><Pills options={SUIT_STYLES.map((s) => ({ key: s.key, name: s.name }))} value={a.suit.style} onPick={(k) => a.setSuit(suitStyle(a.suit, k))} /></Section>
        <Section label="Color"><Swatches colors={SUIT_COLORS} value={a.suit.color} onPick={(hex, c) => a.setSuit({ color: hex }, c)} /></Section>
        <Section label="Cloth"><Cards options={SUIT_FABRICS.map((f) => ({ key: f.key, name: f.name }))} value={a.suit.fabric} sound="swish" cols={4} onPick={(k) => a.setSuit({ fabric: k })} art={(k) => <FabricChip fabric={k} color={a.suit.color} />} /></Section>
        <Section label="Lapel"><Pills options={LAPELS} value={a.suit.lapel} onPick={(k) => a.setSuit({ lapel: k })} /></Section>
        <Section label="Buttons"><Pills options={BUTTONS} value={a.suit.buttons} onPick={(k) => a.setSuit({ buttons: k })} /></Section>
        <Section label="Pattern"><Pills options={PATTERNS} value={a.suit.pattern} onPick={(k) => a.setSuit({ pattern: k })} /></Section>
      </>
    ),
  },
  {
    key: "ties", label: "Ties", title: "Ties and accents", hint: "One color for all, an ombre, or a mix.", focus: "group",
    render: (a) => (
      <>
        <Section label="Neckwear"><Pills options={NECKWEAR} value={a.suit.neckwear} onPick={(k) => a.setSuit({ neckwear: k })} /></Section>
        <ColorStory a={a} what="tie" />
        <Section label="Pocket square"><Pills options={SQUARES} value={a.suit.square} onPick={(k) => a.setSuit({ square: k })} /></Section>
        <Section label="Boutonniere"><Pills options={BOUTS} value={a.suit.bout} onPick={(k) => a.setSuit({ bout: k })} /></Section>
      </>
    ),
  },
  {
    key: "shoes", label: "Shoes", title: "Shoes and socks", hint: "Matching socks, or a different color for each.", focus: "shoes", scoped: true,
    render: (a) => (
      <>
        <Section label="Shoes"><Pills options={SHOES} value={a.suit.shoes} onPick={(k) => a.setSuit({ shoes: k, shoeColor: SHOES.find((x) => x.key === k)!.color })} /></Section>
        <Section label="Trouser length"><Pills options={BREAKS} value={a.suit.break} onPick={(k) => a.setSuit({ break: k })} /></Section>
        <Section label="Socks"><Swatches colors={SOCK_COLORS} value={a.suit.socks} onPick={(hex, c) => a.setSuit({ socks: hex }, c)} size={30} /></Section>
      </>
    ),
  },
  { key: "lineup", label: "Lineup", title: "The lineup", hint: "How they stand for the photos.", focus: "group", render: (a) => <LineupPanel a={a} /> },
];

/** Which step a hotspot on the figure opens. */
export const HOTSPOT_STEP: Record<Kind, Record<string, string>> = {
  gown: { neckline: "neckline", sleeve: "sleeves", skirt: "fabric", veil: "veil", bouquet: "flowers", hair: "details", back: "neckline" },
  suit: { lapel: "jacket", neck: "shirt", square: "accents", bout: "accents", shoes: "shoes", fabric: "cloth", sleeve: "cloth" },
  bridesmaids: { neckline: "dress", skirt: "dress", bouquet: "flowers", hair: "party" },
  groomsmen: { lapel: "suit", neck: "ties", shoes: "shoes", square: "ties", fabric: "suit" },
};
export const HOTSPOT_LABEL: Record<string, string> = {
  neckline: "Neckline", sleeve: "Sleeves", skirt: "Fabric", veil: "Veil", bouquet: "Bouquet", hair: "Hair", back: "Back",
  lapel: "Lapels", neck: "Neckwear", square: "Pocket square", bout: "Boutonniere", shoes: "Shoes", fabric: "Cloth",
};
