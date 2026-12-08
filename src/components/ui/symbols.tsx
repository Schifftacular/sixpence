import {
  ArrowLeft, ArrowRight, Cake, CalendarDays, Camera, Car, ClipboardList, Landmark, Flower2, Gem, Gift, Mail, MapPin, Music, PiggyBank, Scissors, Shirt,
  Sparkles, Tag, Tent, Users, UtensilsCrossed, Video, Armchair, type LucideIcon,
} from "lucide-react";
import Link from "next/link";

// Symbols that stand in for repeated words. Every one keeps a spoken name (sr-only text or aria-label),
// so nothing is lost for a screen reader. One stroke weight everywhere: 1.75.
export const STROKE = 1.75;

/** "← Guests": the way back up one level. */
export function Back({ href, label, className = "" }: { href: string; label: string; className?: string }) {
  return (
    <Link href={href} className={`btn btn-quiet mb-2 ${className}`}>
      <ArrowLeft size={16} strokeWidth={STROKE} aria-hidden />
      {label}
    </Link>
  );
}

/** The arrow at the end of a "go there" link. */
export function Go() {
  return <ArrowRight size={14} strokeWidth={STROKE} aria-hidden className="ml-1 inline align-[-2px]" />;
}

/** A symbol and its value: a date, a place, a headcount. `label` is what a screen reader says first. */
export function Meta({ icon: Icon, label, children, className = "" }: { icon: LucideIcon; label: string; children: React.ReactNode; className?: string }) {
  return (
    <span className={`meta ${className}`}>
      <Icon size={14} strokeWidth={STROKE} aria-hidden />
      <span className="sr-only">{label}: </span>
      {children}
    </span>
  );
}
export const When = (p: { children: React.ReactNode; label?: string; className?: string }) => <Meta icon={CalendarDays} label={p.label ?? "Date"} className={p.className}>{p.children}</Meta>;
export const Where = (p: { children: React.ReactNode; className?: string }) => <Meta icon={MapPin} label="Place" className={p.className}>{p.children}</Meta>;
export const HowMany = (p: { children: React.ReactNode; label?: string; className?: string }) => <Meta icon={Users} label={p.label ?? "Guests"} className={p.className}>{p.children}</Meta>;

const CATEGORY_ICONS: Record<string, LucideIcon> = {
  venue: Landmark, catering: UtensilsCrossed, photo: Camera, video: Video, music: Music, flowers: Flower2, attire: Shirt, beauty: Scissors,
  cake: Cake, stationery: Mail, rings: Gem, officiant: Sparkles, transport: Car, favors: Gift, rentals: Armchair, planner: ClipboardList,
  other: PiggyBank, guests: Users, tent: Tent,
};
/** The small picture for a budget or vendor category. Falls back to a plain tag. */
export function CategoryIcon({ k, size = 16, className = "" }: { k: string | null | undefined; size?: number; className?: string }) {
  const Icon = (k && CATEGORY_ICONS[k]) || Tag;
  return <Icon size={size} strokeWidth={STROKE} aria-hidden className={`shrink-0 ${className}`} />;
}
