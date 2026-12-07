import type { CSSProperties, ReactNode } from "react";
import s from "./classes";

export type Fabric = "twill" | "ribbon" | "dot" | "check" | "ticking" | "linenSw";

type Place = {
  /** Wide screens: where the item is pinned on its page (px) and its size. */
  x: number;
  y: number;
  w: number;
  h?: number;
  /** Phone: swatch height in the two-column flow. */
  hs?: number;
  /** Rotation of the item, degrees. */
  r?: number;
  /** Wide screens: where the tag hangs, relative to the item (px). */
  tx?: number;
  ty?: number;
  /** Tag rotation, degrees. */
  tr?: number;
  /** Pin position across the item, percent. */
  px?: number;
  /** Phone: take the full row. */
  wide?: boolean;
  /** Entrance delay, ms. */
  d?: number;
};

function vars(p: Place): CSSProperties {
  return {
    "--x": `${p.x}px`,
    "--y": `${p.y}px`,
    "--w": `${p.w}px`,
    "--h": p.h ? `${p.h}px` : undefined,
    "--hs": p.hs ? `${p.hs}px` : undefined,
    "--r": `${p.r ?? 0}deg`,
    "--tx": `${p.tx ?? 0}px`,
    "--ty": `${p.ty ?? 0}px`,
    "--tr": `${p.tr ?? 0}deg`,
    "--px": `${p.px ?? 50}%`,
    "--d": `${p.d ?? 0}ms`,
  } as CSSProperties;
}

function cx(...c: (string | false | undefined)[]) {
  return c.filter(Boolean).join(" ");
}

/** A tag on string. Pass `swingKey` to make it swing whenever that value changes. */
export function Tag({ children, swingKey, live }: { children: ReactNode; swingKey?: string | number; live?: boolean }) {
  return (
    <div key={swingKey} className={cx(s.tag, swingKey !== undefined && s.swing)} aria-live={live ? "polite" : undefined}>
      {children}
    </div>
  );
}

/** A pinked fabric swatch with a pin and an optional tag. */
export function Swatch({ fabric, tag, ...p }: Place & { fabric: Fabric; tag?: ReactNode }) {
  return (
    <div className={cx(s.item, p.wide && s.itemWide, s.settle)} style={vars(p)}>
      <span className={s.pin} aria-hidden />
      <div className={cx(s.swatch, s.pinked, s[fabric])} aria-hidden />
      {tag}
    </div>
  );
}

/** A strip of paint-chip colors, pinned. */
export function Chips({ colors, tag, ...p }: Place & { colors: string[]; tag?: ReactNode }) {
  return (
    <div className={cx(s.item, p.wide && s.itemWide, s.settle)} style={vars(p)}>
      <span className={s.pin} aria-hidden />
      <div className={s.chips} aria-hidden>
        {colors.map((c) => (
          <i key={c} style={{ background: c }} />
        ))}
      </div>
      {tag}
    </div>
  );
}

/** A printed photo (a real screen from the app), pinned. */
export function Print({ src, alt, caption, tag, ...p }: Place & { src: string; alt: string; caption: string; tag?: ReactNode }) {
  return (
    <div className={cx(s.item, p.wide && s.itemWide, s.settle)} style={vars(p)}>
      <span className={s.pin} aria-hidden />
      <figure className={s.print}>
        {/* eslint-disable-next-line @next/next/no-img-element -- small static prints; next/image adds nothing here */}
        <img src={src} alt={alt} />
        <figcaption>{caption}</figcaption>
      </figure>
      {tag}
    </div>
  );
}
