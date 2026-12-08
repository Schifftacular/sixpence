import Link from "next/link";
import { brand } from "@/lib/brand";

/** The cloth band for screens outside a wedding (start, help, invite): the same cover, just the name on it. */
export function BookBand({ href = "/", children }: { href?: string; children?: React.ReactNode }) {
  return (
    <header className="cloth relative shadow-[0_2px_6px_rgb(30_36_48/0.22)]">
      <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-3 px-4 sm:px-6">
        <Link href={href} aria-label={`${brand.name} home`} className="block rounded-sm leading-none">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/sixpence-horizontal-reversed.svg" alt={brand.name} className="h-7 w-auto" />
        </Link>
        {children}
      </div>
      <span aria-hidden className="pointer-events-none absolute inset-x-0 bottom-[3px] border-b-2 border-dashed border-[rgb(244_237_223/0.4)]" />
    </header>
  );
}

/** A thin strip of the cover for pages guests see. */
export function ClothEdge() {
  return <div aria-hidden className="cloth h-3" />;
}
