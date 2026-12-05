// Attire Studio: the look model, catalogs and the rules behind the four fitting rooms.
// Pure and framework-free so the rules are testable. Spec: docs/attire-studio.md.
//
// Four rooms, one engine: the Gown atelier and the Tailor dress one person; the Bridesmaids and
// Groomsmen lineups dress a party, with "Everyone / Just this one" as the core switch.

export type Kind = "gown" | "suit" | "bridesmaids" | "groomsmen";

// ---------- People ----------

export type HairStyle =
  | "updo" | "chignon" | "waves" | "halfup" | "braid" | "ponytail" | "bob"
  | "crop" | "quiff" | "curls" | "buzz" | "long";
export type Facial = "none" | "stubble" | "beard" | "mustache";
export type Glasses = "none" | "round" | "square";

export type Person = {
  id: string;
  name: string;
  skin: string;
  hair: HairStyle;
  hairColor: string;
  /** -1 shorter … 1 taller */
  height: number;
  /** -1 slimmer … 1 fuller */
  build: number;
  /** 0 straighter … 1 curvier. Shapes chest, waist and hips. */
  curve: number;
  facial: Facial;
  glasses: Glasses;
  lips: string;
};

export const SKINS = [
  { name: "Porcelain", hex: "#F6DCCB" }, { name: "Rose", hex: "#EDC3A8" }, { name: "Sand", hex: "#E0B48E" },
  { name: "Honey", hex: "#C99068" }, { name: "Amber", hex: "#A86E48" }, { name: "Chestnut", hex: "#86512F" },
  { name: "Cocoa", hex: "#633B22" }, { name: "Espresso", hex: "#43271A" },
];
export const HAIR_COLORS = [
  { name: "Black", hex: "#1C1714" }, { name: "Espresso", hex: "#3A2619" }, { name: "Chestnut", hex: "#6B3E22" },
  { name: "Auburn", hex: "#8E3B1E" }, { name: "Honey", hex: "#B8834A" }, { name: "Blonde", hex: "#DDBB7E" },
  { name: "Platinum", hex: "#EDE3CF" }, { name: "Silver", hex: "#B9B6B2" }, { name: "Rose", hex: "#D99A9A" },
];
export const LIP_COLORS = [
  { name: "Bare", hex: "#C98B7E" }, { name: "Rose", hex: "#C35B68" }, { name: "Berry", hex: "#8E2F45" },
  { name: "Red", hex: "#B32630" }, { name: "Nude", hex: "#B9877A" },
];
export const HAIR_STYLES: { key: HairStyle; name: string; long: boolean }[] = [
  { key: "updo", name: "Updo", long: true }, { key: "chignon", name: "Low bun", long: true },
  { key: "waves", name: "Long waves", long: true }, { key: "halfup", name: "Half up", long: true },
  { key: "braid", name: "Braid crown", long: true }, { key: "ponytail", name: "Sleek pony", long: true },
  { key: "bob", name: "Bob", long: false }, { key: "long", name: "Long straight", long: true },
  { key: "crop", name: "Short", long: false }, { key: "quiff", name: "Swept back", long: false },
  { key: "curls", name: "Curls", long: false }, { key: "buzz", name: "Buzzed", long: false },
];

let idCounter = 0;
export const newId = () => `p${Date.now().toString(36)}${(idCounter++).toString(36)}`;

export function person(over: Partial<Person> = {}): Person {
  return {
    id: newId(), name: "", skin: SKINS[1].hex, hair: "updo", hairColor: HAIR_COLORS[2].hex,
    height: 0, build: 0, curve: 0.6, facial: "none", glasses: "none", lips: LIP_COLORS[1].hex, ...over,
  };
}

// ---------- The gown (also the bridesmaid dress) ----------

export type Silhouette = "ballgown" | "aline" | "mermaid" | "sheath" | "fitflare";
export type Neckline = "sweetheart" | "strapless" | "vneck" | "square" | "offshoulder" | "halter" | "high" | "scoop";
export type Sleeves = "none" | "cap" | "puff" | "long" | "bishop";
export type Back = "closed" | "low" | "open" | "keyhole";
export type DressLength = "floor" | "tea" | "midi" | "mini";
export type GownFabric = "satin" | "crepe" | "mikado" | "chiffon" | "tulle" | "velvet" | "sequin";
export type Overlay = "none" | "lace" | "tulle" | "beaded";
export type Veil = "none" | "birdcage" | "elbow" | "fingertip" | "cathedral" | "mantilla";
export type Bouquet = "none" | "round" | "cascade" | "posy" | "single";
export type HairPiece = "none" | "tiara" | "comb" | "flowers" | "bow";

export type Gown = {
  silhouette: Silhouette;
  neckline: Neckline;
  sleeves: Sleeves;
  back: Back;
  /** 0 empire (under the bust) … 0.5 natural … 1 dropped (at the hip) */
  waist: number;
  length: DressLength;
  /** 0 none … 1 cathedral (about 2.4 m behind) */
  train: number;
  /** 0 close … 1 full */
  volume: number;
  /** 0 none … 1 to the thigh */
  slit: number;
  fabric: GownFabric;
  color: string;
  overlay: Overlay;
  sash: "none" | "ribbon" | "jeweled";
  sashColor: string;
  veil: Veil;
  bouquet: Bouquet;
  /** Flower colors, first is the main bloom. */
  blooms: string[];
  hairPiece: HairPiece;
};

export const SILHOUETTES: { key: Silhouette; name: string; blurb: string }[] = [
  { key: "aline", name: "A-line", blurb: "Fitted top, skirt flares gently" },
  { key: "ballgown", name: "Ball gown", blurb: "Full skirt from the waist" },
  { key: "mermaid", name: "Mermaid", blurb: "Hugs to the knee, then flares" },
  { key: "fitflare", name: "Fit and flare", blurb: "Fitted through the hip" },
  { key: "sheath", name: "Sheath", blurb: "Follows the body, straight fall" },
];
export const NECKLINES: { key: Neckline; name: string }[] = [
  { key: "sweetheart", name: "Sweetheart" }, { key: "vneck", name: "V-neck" }, { key: "offshoulder", name: "Off the shoulder" },
  { key: "square", name: "Square" }, { key: "strapless", name: "Straight across" }, { key: "halter", name: "Halter" },
  { key: "scoop", name: "Scoop" }, { key: "high", name: "High neck" },
];
export const SLEEVES: { key: Sleeves; name: string }[] = [
  { key: "none", name: "None" }, { key: "cap", name: "Cap" }, { key: "puff", name: "Puff" },
  { key: "long", name: "Long fitted" }, { key: "bishop", name: "Sheer bishop" },
];
export const BACKS: { key: Back; name: string }[] = [
  { key: "closed", name: "Closed" }, { key: "low", name: "Low" }, { key: "open", name: "Open" }, { key: "keyhole", name: "Keyhole" },
];
export const LENGTHS: { key: DressLength; name: string }[] = [
  { key: "floor", name: "Floor" }, { key: "tea", name: "Tea" }, { key: "midi", name: "Midi" }, { key: "mini", name: "Mini" },
];
export const GOWN_FABRICS: { key: GownFabric; name: string; blurb: string }[] = [
  { key: "satin", name: "Satin", blurb: "Liquid shine" }, { key: "crepe", name: "Crepe", blurb: "Matte, clean lines" },
  { key: "mikado", name: "Mikado", blurb: "Structured, soft sheen" }, { key: "chiffon", name: "Chiffon", blurb: "Light, floaty" },
  { key: "tulle", name: "Tulle", blurb: "Layers of airy net" }, { key: "velvet", name: "Velvet", blurb: "Deep, plush" },
  { key: "sequin", name: "Sequin", blurb: "All-over sparkle" },
];
export const OVERLAYS: { key: Overlay; name: string }[] = [
  { key: "none", name: "None" }, { key: "lace", name: "Lace" }, { key: "tulle", name: "Tulle layer" }, { key: "beaded", name: "Beading" },
];
export const VEILS: { key: Veil; name: string }[] = [
  { key: "none", name: "None" }, { key: "birdcage", name: "Birdcage" }, { key: "elbow", name: "Elbow" },
  { key: "fingertip", name: "Fingertip" }, { key: "cathedral", name: "Cathedral" }, { key: "mantilla", name: "Lace mantilla" },
];
export const BOUQUETS: { key: Bouquet; name: string }[] = [
  { key: "round", name: "Round" }, { key: "cascade", name: "Cascade" }, { key: "posy", name: "Posy" },
  { key: "single", name: "Single stem" }, { key: "none", name: "None" },
];
export const HAIR_PIECES: { key: HairPiece; name: string }[] = [
  { key: "none", name: "None" }, { key: "tiara", name: "Tiara" }, { key: "comb", name: "Pearl comb" },
  { key: "flowers", name: "Flowers" }, { key: "bow", name: "Bow" },
];
export const BRIDAL_WHITES = [
  { name: "Optic white", hex: "#FBFBF8" }, { name: "Ivory", hex: "#F6F0E1" }, { name: "Champagne", hex: "#EEDCC0" },
  { name: "Blush", hex: "#F3D9D3" }, { name: "Oyster", hex: "#E7E2D6" }, { name: "Mist blue", hex: "#DCE5EE" },
];
export const BOLD_BRIDAL = [
  { name: "Rose gold", hex: "#E3B3A0" }, { name: "Sage", hex: "#B9C7AE" }, { name: "Lilac", hex: "#CDBFDD" },
  { name: "Red", hex: "#A3202B" }, { name: "Black", hex: "#1F1E22" }, { name: "Gold", hex: "#D8B66A" },
];
export const PARTY_COLORS = [
  { name: "Dusty blue", hex: "#8FA6BC" }, { name: "Sage", hex: "#A5B39A" }, { name: "Terracotta", hex: "#C0724F" },
  { name: "Champagne", hex: "#E3CDAE" }, { name: "Blush", hex: "#E9BDB5" }, { name: "Mauve", hex: "#A87E8E" },
  { name: "Burgundy", hex: "#6E2233" }, { name: "Emerald", hex: "#1F5D4A" }, { name: "Navy", hex: "#1F2C4A" },
  { name: "Lavender", hex: "#B9A9D3" }, { name: "Mustard", hex: "#C99A2E" }, { name: "Black", hex: "#1B1B1E" },
];
export const BLOOM_PALETTES = [
  { name: "Garden white", blooms: ["#FBF7EF", "#EFE6D2", "#9FB08A"] },
  { name: "Blush and cream", blooms: ["#F1C9C1", "#FBF3E8", "#D99A97"] },
  { name: "Wildflower", blooms: ["#F2D06B", "#E9A1B4", "#A7B7E0"] },
  { name: "Moody", blooms: ["#6E1F33", "#B0475B", "#2F3B2A"] },
  { name: "Sunset", blooms: ["#E8875A", "#F4C27A", "#C2504A"] },
  { name: "Lavender field", blooms: ["#B49BD6", "#E6DDF0", "#8C9B7A"] },
];

// ---------- The suit ----------

export type SuitStyle = "tux" | "suit" | "three" | "dinner";
export type Lapel = "notch" | "peak" | "shawl";
export type Buttons = "one" | "two" | "double";
export type SuitFabric = "wool" | "velvet" | "linen" | "tweed";
export type Pattern = "solid" | "pinstripe" | "windowpane" | "herringbone";
export type Neckwear = "bow" | "tie" | "skinny" | "cravat" | "none";
export type Vest = "none" | "vest" | "cummerbund";
export type Square = "none" | "flat" | "puff" | "points";
export type Bout = "none" | "rose" | "sprig" | "billy";
export type Shoes = "oxford" | "patent" | "loafer" | "boot" | "sneaker";
export type Break = "full" | "none" | "cropped";

export type Suit = {
  style: SuitStyle;
  fit: "slim" | "classic";
  lapel: Lapel;
  /** 0 slim … 1 wide */
  lapelWidth: number;
  buttons: Buttons;
  fabric: SuitFabric;
  color: string;
  pattern: Pattern;
  /** null matches the jacket */
  trousers: string | null;
  /** Satin lapel facing (tuxedo style). */
  facing: boolean;
  shirt: string;
  neckwear: Neckwear;
  neckColor: string;
  vest: Vest;
  vestColor: string | null;
  square: Square;
  squareColor: string;
  bout: Bout;
  boutColor: string;
  shoes: Shoes;
  shoeColor: string;
  socks: string;
  break: Break;
};

export const SUIT_STYLES: { key: SuitStyle; name: string; blurb: string }[] = [
  { key: "tux", name: "Tuxedo", blurb: "Satin lapels, bow tie" },
  { key: "suit", name: "Suit", blurb: "Two-piece, any tie" },
  { key: "three", name: "Three-piece", blurb: "Suit with a vest" },
  { key: "dinner", name: "White dinner jacket", blurb: "Ivory jacket, black trousers" },
];
export const LAPELS: { key: Lapel; name: string }[] = [
  { key: "notch", name: "Notch" }, { key: "peak", name: "Peak" }, { key: "shawl", name: "Shawl" },
];
export const BUTTONS: { key: Buttons; name: string }[] = [
  { key: "one", name: "One button" }, { key: "two", name: "Two buttons" }, { key: "double", name: "Double-breasted" },
];
export const SUIT_FABRICS: { key: SuitFabric; name: string; blurb: string }[] = [
  { key: "wool", name: "Fine wool", blurb: "Smooth, year-round" }, { key: "velvet", name: "Velvet", blurb: "Plush, for evening" },
  { key: "linen", name: "Linen", blurb: "Light, for summer" }, { key: "tweed", name: "Tweed", blurb: "Textured, for fall" },
];
export const PATTERNS: { key: Pattern; name: string }[] = [
  { key: "solid", name: "Solid" }, { key: "pinstripe", name: "Pinstripe" }, { key: "windowpane", name: "Windowpane" }, { key: "herringbone", name: "Herringbone" },
];
export const SUIT_COLORS = [
  { name: "Black", hex: "#16171A" }, { name: "Midnight", hex: "#1A2238" }, { name: "Navy", hex: "#22325A" },
  { name: "Charcoal", hex: "#3A3D42" }, { name: "Grey", hex: "#7D8085" }, { name: "Tan", hex: "#B49470" },
  { name: "Ivory", hex: "#EFE8D8" }, { name: "Forest", hex: "#24402F" }, { name: "Burgundy", hex: "#5A1F2A" },
  { name: "Sage", hex: "#8E9C82" }, { name: "Brown", hex: "#5A3E2B" }, { name: "Dusty blue", hex: "#7189A3" },
];
export const SHIRT_COLORS = [
  { name: "White", hex: "#FAFAF7" }, { name: "Ivory", hex: "#F3EDDF" }, { name: "Sky", hex: "#D9E5F2" },
  { name: "Pink", hex: "#F2DCDC" }, { name: "Black", hex: "#1B1B1E" },
];
export const NECKWEAR: { key: Neckwear; name: string }[] = [
  { key: "bow", name: "Bow tie" }, { key: "tie", name: "Tie" }, { key: "skinny", name: "Skinny tie" },
  { key: "cravat", name: "Cravat" }, { key: "none", name: "Open collar" },
];
export const VESTS: { key: Vest; name: string }[] = [
  { key: "none", name: "None" }, { key: "vest", name: "Vest" }, { key: "cummerbund", name: "Cummerbund" },
];
export const SQUARES: { key: Square; name: string }[] = [
  { key: "none", name: "None" }, { key: "flat", name: "Flat fold" }, { key: "puff", name: "Puff" }, { key: "points", name: "Three points" },
];
export const BOUTS: { key: Bout; name: string }[] = [
  { key: "none", name: "None" }, { key: "rose", name: "Rose" }, { key: "sprig", name: "Greenery" }, { key: "billy", name: "Billy buttons" },
];
export const SHOES: { key: Shoes; name: string; color: string }[] = [
  { key: "oxford", name: "Oxford", color: "#1A1514" }, { key: "patent", name: "Patent", color: "#0D0D0F" },
  { key: "loafer", name: "Loafer", color: "#5B3420" }, { key: "boot", name: "Chelsea boot", color: "#4A2E1E" },
  { key: "sneaker", name: "White sneaker", color: "#F2F1EC" },
];
export const BREAKS: { key: Break; name: string }[] = [
  { key: "full", name: "Classic" }, { key: "none", name: "No break" }, { key: "cropped", name: "Cropped" },
];
export const ACCENT_COLORS = [
  { name: "Black", hex: "#141416" }, { name: "Ivory", hex: "#F2EBDD" }, { name: "Champagne", hex: "#D9C29A" },
  { name: "Dusty blue", hex: "#8FA6BC" }, { name: "Sage", hex: "#A5B39A" }, { name: "Blush", hex: "#E3B2AA" },
  { name: "Burgundy", hex: "#6E2233" }, { name: "Emerald", hex: "#1F5D4A" }, { name: "Navy", hex: "#1F2C4A" },
  { name: "Gold", hex: "#C9A24E" }, { name: "Terracotta", hex: "#C0724F" }, { name: "Lavender", hex: "#B9A9D3" },
];
export const SOCK_COLORS = [
  { name: "Black", hex: "#16161A" }, { name: "Navy", hex: "#1F2C4A" }, { name: "Burgundy", hex: "#7A2433" },
  { name: "Mustard", hex: "#D1A02F" }, { name: "Coral", hex: "#E3775E" }, { name: "Teal", hex: "#2A7F7F" }, { name: "Pink", hex: "#E79AB5" },
];

// ---------- Room states ----------

export type GownRoom = { version: 1; kind: "gown"; person: Person; gown: Gown };
export type SuitRoom = { version: 1; kind: "suit"; person: Person; suit: Suit; buy: Buy };
export type Buy = "rent" | "buy" | "custom";
export type ColorMode = "same" | "ombre" | "palette";
export type Formation = "row" | "arc" | "vee" | "pairs";

export type PartyRoom<T> = {
  version: 1;
  members: Person[];
  base: T;
  /** "Just this one" changes, by person id. */
  overrides: Record<string, Partial<T>>;
  colorMode: ColorMode;
  /** Two colors for ombre, two to five for a palette. */
  palette: string[];
  /** The maid/man of honor stands at the front of the line and can stand out. */
  honorId: string | null;
  formation: Formation;
};
export type BridesmaidsRoom = PartyRoom<Gown> & { kind: "bridesmaids" };
export type GroomsmenRoom = PartyRoom<Suit> & { kind: "groomsmen"; buy: Buy };
export type Room = GownRoom | SuitRoom | BridesmaidsRoom | GroomsmenRoom;

export const GOWN_DEFAULT: Gown = {
  silhouette: "aline", neckline: "sweetheart", sleeves: "none", back: "low", waist: 0.5, length: "floor",
  train: 0.35, volume: 0.55, slit: 0, fabric: "satin", color: BRIDAL_WHITES[1].hex, overlay: "none",
  sash: "none", sashColor: "#E7D6B4", veil: "fingertip", bouquet: "round", blooms: BLOOM_PALETTES[1].blooms, hairPiece: "comb",
};
export const BRIDESMAID_DEFAULT: Gown = {
  silhouette: "sheath", neckline: "vneck", sleeves: "none", back: "low", waist: 0.5, length: "floor",
  train: 0, volume: 0.3, slit: 0.35, fabric: "chiffon", color: PARTY_COLORS[0].hex, overlay: "none",
  sash: "none", sashColor: "#E7D6B4", veil: "none", bouquet: "posy", blooms: BLOOM_PALETTES[0].blooms, hairPiece: "none",
};
export const SUIT_DEFAULT: Suit = {
  style: "tux", fit: "slim", lapel: "peak", lapelWidth: 0.5, buttons: "one", fabric: "wool", color: SUIT_COLORS[1].hex,
  pattern: "solid", trousers: null, facing: true, shirt: SHIRT_COLORS[0].hex, neckwear: "bow", neckColor: "#141416",
  vest: "none", vestColor: null, square: "flat", squareColor: "#FAFAF7", bout: "rose", boutColor: "#FBF7EF",
  shoes: "patent", shoeColor: "#0D0D0F", socks: "#16161A", break: "none",
};
export const GROOMSMAN_DEFAULT: Suit = {
  ...SUIT_DEFAULT, style: "suit", lapel: "notch", buttons: "two", color: SUIT_COLORS[3].hex, facing: false,
  neckwear: "tie", neckColor: PARTY_COLORS[0].hex, bout: "sprig", boutColor: "#9FB08A", shoes: "oxford", shoeColor: "#1A1514",
};

const NAMES_A = ["Maya", "Jo", "Priya", "Sam", "Leah", "Nia", "Rosa", "Kate"];
const NAMES_B = ["Theo", "Marcus", "Dev", "Luis", "Owen", "Jamal", "Ben", "Kai"];
const LOOKS_A: Partial<Person>[] = [
  { skin: SKINS[4].hex, hair: "waves", hairColor: HAIR_COLORS[1].hex },
  { skin: SKINS[0].hex, hair: "bob", hairColor: HAIR_COLORS[5].hex },
  { skin: SKINS[6].hex, hair: "updo", hairColor: HAIR_COLORS[0].hex },
  { skin: SKINS[2].hex, hair: "halfup", hairColor: HAIR_COLORS[3].hex },
  { skin: SKINS[3].hex, hair: "ponytail", hairColor: HAIR_COLORS[2].hex },
  { skin: SKINS[7].hex, hair: "braid", hairColor: HAIR_COLORS[0].hex },
  { skin: SKINS[1].hex, hair: "chignon", hairColor: HAIR_COLORS[4].hex },
  { skin: SKINS[5].hex, hair: "long", hairColor: HAIR_COLORS[1].hex },
];
const LOOKS_B: Partial<Person>[] = [
  { skin: SKINS[2].hex, hair: "quiff", hairColor: HAIR_COLORS[2].hex, facial: "stubble" },
  { skin: SKINS[6].hex, hair: "buzz", hairColor: HAIR_COLORS[0].hex, facial: "beard" },
  { skin: SKINS[4].hex, hair: "crop", hairColor: HAIR_COLORS[0].hex, glasses: "square" },
  { skin: SKINS[1].hex, hair: "curls", hairColor: HAIR_COLORS[4].hex },
  { skin: SKINS[0].hex, hair: "crop", hairColor: HAIR_COLORS[3].hex, facial: "beard" },
  { skin: SKINS[7].hex, hair: "curls", hairColor: HAIR_COLORS[0].hex },
  { skin: SKINS[3].hex, hair: "quiff", hairColor: HAIR_COLORS[1].hex, glasses: "round" },
  { skin: SKINS[5].hex, hair: "buzz", hairColor: HAIR_COLORS[1].hex, facial: "mustache" },
];
const MASC: Partial<Person> = { curve: 0.05, build: 0.15, height: 0.35, lips: LIP_COLORS[4].hex };

export function partyMember(kind: "bridesmaids" | "groomsmen", i: number): Person {
  return kind === "bridesmaids"
    ? person({ name: NAMES_A[i % 8], height: ((i * 37) % 7) / 10 - 0.3, build: ((i * 53) % 5) / 8 - 0.25, ...LOOKS_A[i % 8] })
    : person({ name: NAMES_B[i % 8], ...MASC, height: 0.2 + ((i * 41) % 7) / 10 - 0.3, build: ((i * 29) % 5) / 8 - 0.1, ...LOOKS_B[i % 8] });
}

export function initialRoom(kind: Kind, partySize = 4): Room {
  switch (kind) {
    case "gown":
      return { version: 1, kind, person: person({ name: "", skin: SKINS[1].hex, hair: "chignon", hairColor: HAIR_COLORS[2].hex }), gown: { ...GOWN_DEFAULT } };
    case "suit":
      return { version: 1, kind, person: person({ ...MASC, skin: SKINS[2].hex, hair: "quiff", hairColor: HAIR_COLORS[1].hex, facial: "stubble" }), suit: { ...SUIT_DEFAULT }, buy: "rent" };
    case "bridesmaids": {
      const members = Array.from({ length: partySize }, (_, i) => partyMember(kind, i));
      return { version: 1, kind, members, base: { ...BRIDESMAID_DEFAULT }, overrides: {}, colorMode: "same", palette: [PARTY_COLORS[0].hex, PARTY_COLORS[8].hex], honorId: members[0].id, formation: "arc" };
    }
    case "groomsmen": {
      const members = Array.from({ length: partySize }, (_, i) => partyMember(kind, i));
      return { version: 1, kind, members, base: { ...GROOMSMAN_DEFAULT }, overrides: {}, colorMode: "same", palette: [PARTY_COLORS[0].hex, PARTY_COLORS[8].hex], honorId: members[0].id, formation: "row", buy: "rent" };
    }
  }
}

/** Loose check of a saved draft; anything odd means a fresh start rather than a crash. */
export function parseRoom(raw: unknown, kind: Kind): Room | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Partial<Room> & { kind?: string };
  if (r.version !== 1 || r.kind !== kind) return null;
  const fresh = initialRoom(kind);
  if (kind === "gown" || kind === "suit") {
    const x = r as GownRoom | SuitRoom;
    if (!x.person || typeof x.person !== "object") return null;
    const p = { ...(fresh as GownRoom).person, ...x.person };
    return kind === "gown"
      ? { ...(fresh as GownRoom), person: p, gown: { ...GOWN_DEFAULT, ...(x as GownRoom).gown } }
      : { ...(fresh as SuitRoom), person: p, suit: { ...SUIT_DEFAULT, ...(x as SuitRoom).suit }, buy: (x as SuitRoom).buy ?? "rent" };
  }
  const x = r as PartyRoom<unknown>;
  if (!Array.isArray(x.members) || x.members.length < 1 || x.members.length > MAX_PARTY) return null;
  const f = fresh as BridesmaidsRoom | GroomsmenRoom;
  const base = kind === "bridesmaids" ? BRIDESMAID_DEFAULT : GROOMSMAN_DEFAULT;
  return {
    ...f,
    ...(x as object),
    members: x.members.map((m) => ({ ...person(), ...(m as Person) })),
    base: { ...base, ...(x.base as object) },
    overrides: x.overrides && typeof x.overrides === "object" ? x.overrides : {},
    palette: Array.isArray(x.palette) && x.palette.length >= 2 ? x.palette : f.palette,
  } as Room;
}

// ---------- The party: Everyone / Just this one ----------

export const MAX_PARTY = 10;
export type Mode = "all" | "one";

function mix(a: string, b: string, t: number) {
  const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
  const ch = (s: number) => [(pa >> s) & 255, (pb >> s) & 255];
  const out = [16, 8, 0].map((s) => { const [x, y] = ch(s); return Math.round(x + (y - x) * t); });
  return "#" + out.map((v) => v.toString(16).padStart(2, "0")).join("").toUpperCase();
}

/** The color a party mode gives person i, before their own one-off changes. */
export function modeColor(room: PartyRoom<unknown>, i: number): string | null {
  const n = room.members.length;
  if (room.colorMode === "ombre") return mix(room.palette[0], room.palette[room.palette.length - 1], n <= 1 ? 0 : i / (n - 1));
  if (room.colorMode === "palette") return room.palette[i % room.palette.length];
  return null;
}

/** What person i actually wears: the shared look, then the color mode, then their own changes. */
export function memberLook<T extends Gown | Suit>(room: PartyRoom<T>, i: number): T {
  const m = room.members[i];
  const c = modeColor(room, i);
  const colored: Partial<T> = c == null ? {} : ("silhouette" in room.base ? { color: c } : { neckColor: c, squareColor: c }) as Partial<T>;
  return { ...room.base, ...colored, ...(room.overrides[m.id] ?? {}) };
}

/** Change the look. Everyone: change the shared look and clear the same field's one-off changes. Just this one: that person only. */
export function applyLook<R extends PartyRoom<Gown> | PartyRoom<Suit>>(room: R, patch: Partial<R["base"]>, mode: Mode, sel: number): R {
  type T = R["base"];
  if (mode === "one") {
    const id = room.members[sel]?.id;
    if (!id) return room;
    return { ...room, overrides: { ...room.overrides, [id]: { ...(room.overrides[id] ?? {}), ...patch } } } as R;
  }
  const keys = Object.keys(patch) as (keyof T)[];
  const overrides: Record<string, Partial<T>> = {};
  for (const [id, o] of Object.entries(room.overrides as Record<string, Partial<T>>)) {
    const rest: Partial<T> = { ...o };
    keys.forEach((k) => delete rest[k]);
    if (Object.keys(rest).length) overrides[id] = rest;
  }
  // Picking one color for everyone means "same color" again.
  const colorKeys = "silhouette" in room.base ? ["color"] : ["neckColor"];
  const colorMode = keys.some((k) => colorKeys.includes(k as string)) ? "same" : room.colorMode;
  return { ...room, base: { ...room.base, ...patch }, overrides, colorMode } as R;
}

export function overrideCount(room: PartyRoom<unknown>) {
  return Object.values(room.overrides).filter((o) => o && Object.keys(o).length).length;
}

export function setPartySize<R extends PartyRoom<unknown> & { kind: "bridesmaids" | "groomsmen" }>(room: R, n: number): R {
  const size = Math.max(1, Math.min(MAX_PARTY, Math.round(n)));
  if (size === room.members.length) return room;
  if (size < room.members.length) {
    const members = room.members.slice(0, size);
    const keep = new Set(members.map((m) => m.id));
    const overrides = Object.fromEntries(Object.entries(room.overrides).filter(([id]) => keep.has(id)));
    return { ...room, members, overrides, honorId: room.honorId && keep.has(room.honorId) ? room.honorId : members[0].id };
  }
  const used = room.members.length;
  const added = Array.from({ length: size - used }, (_, i) => partyMember(room.kind, used + i));
  return { ...room, members: [...room.members, ...added] };
}

export function moveMember<R extends PartyRoom<unknown>>(room: R, from: number, to: number): R {
  if (from === to || from < 0 || to < 0 || from >= room.members.length || to >= room.members.length) return room;
  const members = [...room.members];
  const [m] = members.splice(from, 1);
  members.splice(to, 0, m);
  return { ...room, members };
}

export function updateMember<R extends PartyRoom<unknown>>(room: R, i: number, patch: Partial<Person>): R {
  return { ...room, members: room.members.map((m, j) => (j === i ? { ...m, ...patch } : m)) };
}

// ---------- Rules that couple choices ----------

/** Some choices only make sense together; this keeps a look coherent after any change. */
export function tidyGown(g: Gown): Gown {
  const out = { ...g };
  if (out.length !== "floor") out.train = 0;
  if (out.silhouette === "ballgown") out.volume = Math.max(out.volume, 0.55);
  if (out.silhouette === "sheath") out.volume = Math.min(out.volume, 0.45);
  if (out.neckline === "offshoulder" && (out.sleeves === "cap")) out.sleeves = "none";
  if (out.neckline === "halter" && out.sleeves !== "none") out.sleeves = "none";
  return out;
}

/** Picking a suit style sets the pieces that go with it, as a starting point. */
export function suitStyle(s: Suit, style: SuitStyle): Suit {
  switch (style) {
    case "tux": return { ...s, style, facing: true, neckwear: s.neckwear === "tie" || s.neckwear === "none" ? "bow" : s.neckwear, lapel: s.lapel === "notch" ? "peak" : s.lapel, vest: s.vest === "vest" ? "none" : s.vest, trousers: null };
    case "dinner": return { ...s, style, color: "#EFE8D8", trousers: "#16171A", facing: false, lapel: "shawl", buttons: "one", neckwear: "bow", neckColor: "#141416", vest: "none" };
    case "three": return { ...s, style, facing: false, vest: "vest", vestColor: null, buttons: s.buttons === "one" ? "two" : s.buttons };
    case "suit": return { ...s, style, facing: false, vest: s.vest === "vest" ? "none" : s.vest === "cummerbund" ? "none" : s.vest };
  }
}

// ---------- Words ----------

const name = <K extends string>(list: { key: K; name: string }[], k: K) => list.find((x) => x.key === k)?.name ?? k;
const ALL_COLORS = [...BRIDAL_WHITES, ...BOLD_BRIDAL, ...PARTY_COLORS, ...SUIT_COLORS, ...SHIRT_COLORS, ...ACCENT_COLORS, ...SOCK_COLORS];

/** Nearest named color, so summaries say "dusty blue" instead of a hex code. */
export function colorName(hex: string): string {
  const exact = ALL_COLORS.find((c) => c.hex.toUpperCase() === hex.toUpperCase());
  if (exact) return exact.name;
  const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const [r, g, b] = rgb(hex);
  let best = ALL_COLORS[0], d = Infinity;
  for (const c of ALL_COLORS) {
    const [x, y, z] = rgb(c.hex);
    const dd = (x - r) ** 2 + (y - g) ** 2 + (z - b) ** 2;
    if (dd < d) { d = dd; best = c; }
  }
  return best.name;
}

const trainName = (t: number) => (t < 0.08 ? null : t < 0.3 ? "sweep train" : t < 0.6 ? "chapel train" : t < 0.85 ? "long chapel train" : "cathedral train");
const lower = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

export function describeGown(g: Gown, bridal = true): string {
  const parts = [`${lower(colorName(g.color))} ${name(GOWN_FABRICS, g.fabric).toLowerCase()} ${name(SILHOUETTES, g.silhouette).toLowerCase()}`];
  if (!bridal || g.length !== "floor") parts[0] += `, ${name(LENGTHS, g.length).toLowerCase()} length`;
  parts.push(`${name(NECKLINES, g.neckline).toLowerCase()} neckline`);
  if (g.sleeves !== "none") parts.push(`${name(SLEEVES, g.sleeves).toLowerCase()} sleeves`);
  if (g.overlay !== "none") parts.push(g.overlay === "beaded" ? "beading" : `${name(OVERLAYS, g.overlay).toLowerCase()} overlay`);
  if (g.slit > 0.1) parts.push("leg slit");
  const tr = trainName(g.train);
  if (tr && g.length === "floor") parts.push(tr);
  if (bridal && g.veil !== "none") parts.push(`${name(VEILS, g.veil).toLowerCase()} veil`);
  const s = parts.join(", ");
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function describeSuit(s: Suit): string {
  const color = lower(colorName(s.color));
  const pattern = s.pattern === "solid" ? "" : ` ${name(PATTERNS, s.pattern).toLowerCase()}`;
  const head = s.style === "dinner" ? "White dinner jacket" : `${color.charAt(0).toUpperCase() + color.slice(1)}${pattern} ${name(SUIT_FABRICS, s.fabric).toLowerCase().replace("fine ", "")} ${s.style === "tux" ? "tuxedo" : s.style === "three" ? "three-piece suit" : "suit"}`;
  const parts = [head, `${name(LAPELS, s.lapel).toLowerCase()} lapel`, name(BUTTONS, s.buttons).toLowerCase()];
  if (s.neckwear !== "none") parts.push(`${lower(colorName(s.neckColor))} ${name(NECKWEAR, s.neckwear).toLowerCase()}`);
  if (s.vest !== "none") parts.push(name(VESTS, s.vest).toLowerCase());
  return parts.join(", ");
}

// ---------- Money: what a look usually costs ----------
// Typical US prices (2025-26), deliberately wide. Shown as a range, never as a quote.

export type Range = { low: number; high: number };
export type CostLine = { label: string } & Range;
const R = (low: number, high: number): Range => ({ low, high });

const GOWN_BASE: Record<Silhouette, Range> = { aline: R(1100, 2400), ballgown: R(1500, 3200), mermaid: R(1400, 3000), fitflare: R(1300, 2800), sheath: R(900, 2000) };
const GOWN_FABRIC_ADD: Record<GownFabric, Range> = { satin: R(0, 300), crepe: R(0, 200), mikado: R(200, 600), chiffon: R(0, 150), tulle: R(0, 300), velvet: R(150, 500), sequin: R(300, 900) };
const OVERLAY_ADD: Record<Overlay, Range> = { none: R(0, 0), lace: R(400, 1200), tulle: R(100, 300), beaded: R(600, 1800) };
const VEIL_COST: Record<Veil, Range> = { none: R(0, 0), birdcage: R(60, 180), elbow: R(120, 300), fingertip: R(150, 400), cathedral: R(250, 700), mantilla: R(300, 900) };
const BOUQUET_COST: Record<Bouquet, Range> = { none: R(0, 0), single: R(25, 60), posy: R(75, 150), round: R(150, 300), cascade: R(250, 450) };
const DRESS_BASE: Record<GownFabric, Range> = { chiffon: R(120, 250), satin: R(140, 280), crepe: R(130, 260), mikado: R(180, 320), tulle: R(150, 300), velvet: R(150, 300), sequin: R(180, 350) };
const SUIT_PRICE: Record<Buy, Range> = { rent: R(170, 280), buy: R(500, 1200), custom: R(1200, 2800) };

const sum = (lines: CostLine[]) => lines.reduce((a, l) => ({ low: a.low + l.low, high: a.high + l.high }), R(0, 0));
const add = (a: Range, b: Range): Range => R(a.low + b.low, a.high + b.high);
const times = (a: Range, n: number): Range => R(a.low * n, a.high * n);

export function costLines(room: Room): CostLine[] {
  switch (room.kind) {
    case "gown": {
      const g = room.gown;
      const lines: CostLine[] = [
        { label: "Gown", ...add(add(GOWN_BASE[g.silhouette], GOWN_FABRIC_ADD[g.fabric]), OVERLAY_ADD[g.overlay]) },
        { label: "Alterations", ...R(400, 900) },
      ];
      if (g.veil !== "none") lines.push({ label: "Veil", ...VEIL_COST[g.veil] });
      if (g.hairPiece !== "none") lines.push({ label: "Hair piece", ...R(60, 250) });
      if (g.sash !== "none") lines.push({ label: "Belt or sash", ...(g.sash === "jeweled" ? R(120, 350) : R(40, 120)) });
      if (g.bouquet !== "none") lines.push({ label: "Bouquet (florist)", ...BOUQUET_COST[g.bouquet] });
      return lines;
    }
    case "suit": {
      const s = room.suit;
      const lines: CostLine[] = [{ label: room.buy === "rent" ? "Suit rental" : room.buy === "buy" ? "Suit" : "Made-to-measure suit", ...SUIT_PRICE[room.buy] }];
      if (room.buy !== "rent") lines.push({ label: "Tailoring", ...R(80, 250) });
      if (room.buy !== "rent") lines.push({ label: "Shirt, tie and accessories", ...R(120, 300) });
      lines.push({ label: "Shoes", ...(room.buy === "rent" ? R(0, 40) : R(120, 300)) });
      if (s.bout !== "none") lines.push({ label: "Boutonniere (florist)", ...R(15, 35) });
      return lines;
    }
    case "bridesmaids": {
      const n = room.members.length;
      const dresses = room.members.map((_, i) => DRESS_BASE[memberLook(room, i).fabric]).reduce(add, R(0, 0));
      const lines: CostLine[] = [{ label: `${n} dresses (usually paid by each bridesmaid)`, ...dresses }];
      if (room.base.bouquet !== "none") lines.push({ label: `${n} bouquets (florist)`, ...times(BOUQUET_COST[room.base.bouquet], n) });
      return lines;
    }
    case "groomsmen": {
      const n = room.members.length;
      const lines: CostLine[] = [{ label: `${n} ${room.buy === "rent" ? "rentals" : "suits"} (often paid by each groomsman)`, ...times(SUIT_PRICE[room.buy], n) }];
      if (room.base.bout !== "none") lines.push({ label: `${n} boutonnieres (florist)`, ...times(R(15, 35), n) });
      return lines;
    }
  }
}

export function costRange(room: Room): Range {
  return sum(costLines(room));
}

/** What the couple themselves usually pay (party attire is usually paid by the party). */
export function coupleCost(room: Room): Range {
  const lines = costLines(room);
  if (room.kind === "bridesmaids" || room.kind === "groomsmen") return sum(lines.slice(1));
  return sum(lines);
}

export function money(n: number) {
  return n >= 1000 ? `$${(Math.round(n / 50) * 50).toLocaleString("en-US")}` : `$${Math.round(n / 5) * 5}`;
}
export const moneyRange = (r: Range) => (r.high === 0 ? "$0" : `${money(r.low)}–${money(r.high)}`);

// ---------- Into the plan ----------
// Play in Explore, keep in Plan: a look becomes to-dos with dates counted back from the wedding.

export type PlanTask = { key: string; title: string; offsetDays: number; notes: string };

export function planTasks(room: Room): PlanTask[] {
  switch (room.kind) {
    case "gown": {
      const spec = describeGown(room.gown);
      return [
        { key: "gown-shop", title: "Try on gowns like the one you designed", offsetDays: -300, notes: `Your design: ${spec}.` },
        { key: "gown-order", title: "Order the gown", offsetDays: -270, notes: "Most gowns take 4 to 8 months to arrive, before alterations." },
        { key: "gown-fit1", title: "First gown fitting", offsetDays: -90, notes: "Bring the shoes and undergarments you'll wear on the day." },
        { key: "gown-fit2", title: "Final gown fitting", offsetDays: -14, notes: "Practice bustling the train with whoever will help on the day." },
      ];
    }
    case "suit": {
      const spec = describeSuit(room.suit);
      return room.buy === "rent"
        ? [
            { key: "suit-reserve", title: "Reserve the rental suit", offsetDays: -120, notes: `Your design: ${spec}.` },
            { key: "suit-measure", title: "Get measured for the suit", offsetDays: -75, notes: "Most rental shops want measurements about two months out." },
            { key: "suit-pickup", title: "Pick up and try on the suit", offsetDays: -3, notes: "Try everything on in the shop so swaps can happen before the day." },
          ]
        : [
            { key: "suit-order", title: room.buy === "custom" ? "Order the made-to-measure suit" : "Buy the suit", offsetDays: room.buy === "custom" ? -180 : -150, notes: `Your design: ${spec}.` },
            { key: "suit-tailor", title: "Suit tailoring", offsetDays: -45, notes: "Sleeves, trouser length and waist, with your wedding shoes on." },
          ];
    }
    case "bridesmaids": {
      const spec = describeGown(room.base, false);
      const how = room.colorMode === "ombre" ? " in an ombre from light to dark" : room.colorMode === "palette" ? " in a mix of your palette colors" : "";
      return [
        { key: "bm-share", title: "Send bridesmaids the dress plan", offsetDays: -240, notes: `${spec}${how}. Include sizes, budget and the order deadline.` },
        { key: "bm-order", title: "Bridesmaid dresses ordered", offsetDays: -180, notes: `${room.members.length} dresses. Dresses often take 3 to 4 months.` },
        { key: "bm-fit", title: "Bridesmaid fittings done", offsetDays: -45, notes: "" },
      ];
    }
    case "groomsmen": {
      const spec = describeSuit(room.base);
      return [
        { key: "gm-share", title: "Send groomsmen the suit plan", offsetDays: -150, notes: `${spec}. ${room.buy === "rent" ? "Rental" : "Buy"} for ${room.members.length}.` },
        { key: "gm-measure", title: "Groomsmen measurements in", offsetDays: -90, notes: "Out-of-town groomsmen can get measured at any partner shop." },
        { key: "gm-pickup", title: "Groomsmen pick up suits", offsetDays: -3, notes: "" },
      ];
    }
  }
}

/** Due date for a task, or null when the wedding has no date yet. Never in the past. */
export function dueDate(weddingDate: string | null, offsetDays: number, today: string): string | null {
  if (!weddingDate) return null;
  const d = new Date(`${weddingDate}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + offsetDays);
  const iso = d.toISOString().slice(0, 10);
  return iso < today ? today : iso;
}

// ---------- History ----------

export type History<T> = { past: T[]; present: T; future: T[] };
export const startHistory = <T,>(d: T): History<T> => ({ past: [], present: d, future: [] });
export function commit<T>(h: History<T>, next: T, coalesce?: string, lastKey?: string): History<T> {
  if (next === h.present) return h;
  if (coalesce && coalesce === lastKey) return { ...h, present: next, future: [] };
  return { past: [...h.past.slice(-79), h.present], present: next, future: [] };
}
export const undo = <T,>(h: History<T>): History<T> =>
  h.past.length ? { past: h.past.slice(0, -1), present: h.past[h.past.length - 1], future: [h.present, ...h.future] } : h;
export const redo = <T,>(h: History<T>): History<T> =>
  h.future.length ? { past: [...h.past, h.present], present: h.future[0], future: h.future.slice(1) } : h;

// ---------- Surprise me ----------

const pick = <T,>(xs: readonly T[], r: () => number) => xs[Math.floor(r() * xs.length)];
export function surpriseGown(seed: number, bridal: boolean): Gown {
  let s = seed >>> 0;
  const r = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  const g: Gown = {
    ...(bridal ? GOWN_DEFAULT : BRIDESMAID_DEFAULT),
    silhouette: pick(SILHOUETTES, r).key, neckline: pick(NECKLINES, r).key,
    sleeves: r() < 0.6 ? "none" : pick(SLEEVES, r).key, back: pick(BACKS, r).key,
    waist: 0.3 + r() * 0.5, volume: 0.25 + r() * 0.7,
    fabric: pick(bridal ? GOWN_FABRICS.filter((f) => f.key !== "velvet") : GOWN_FABRICS, r).key,
    color: bridal ? (r() < 0.85 ? pick(BRIDAL_WHITES, r).hex : pick(BOLD_BRIDAL, r).hex) : pick(PARTY_COLORS, r).hex,
    overlay: bridal ? pick(OVERLAYS, r).key : "none",
    train: bridal ? r() * 0.9 : 0, slit: !bridal && r() < 0.5 ? 0.3 + r() * 0.4 : 0,
    length: bridal ? "floor" : pick(LENGTHS, r).key,
    blooms: pick(BLOOM_PALETTES, r).blooms,
    veil: bridal ? pick(VEILS, r).key : "none",
  };
  return tidyGown(g);
}
export function surpriseSuit(seed: number): Suit {
  let s = seed >>> 0;
  const r = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  const base = suitStyle(SUIT_DEFAULT, pick(SUIT_STYLES, r).key);
  return {
    ...base, color: base.style === "dinner" ? base.color : pick(SUIT_COLORS, r).hex,
    lapel: pick(LAPELS, r).key, lapelWidth: r(), fabric: pick(SUIT_FABRICS, r).key,
    pattern: r() < 0.7 ? "solid" : pick(PATTERNS, r).key, neckColor: pick(ACCENT_COLORS, r).hex,
    square: pick(SQUARES, r).key, squareColor: pick(ACCENT_COLORS, r).hex, socks: pick(SOCK_COLORS, r).hex,
  };
}
