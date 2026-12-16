import type { Colordx } from './colordx.js';
import { mixWeight, round } from './helpers.js';
import type { RgbColor } from './types.js';

/** How a polar mix walks the hue circle, as in CSS `color-mix(in oklch <method> hue, …)`. */
export type HueMethod = 'shorter' | 'longer' | 'increasing' | 'decreasing';

export interface SpaceAdapter {
  /** Chroma below which hue is powerless; 0 for rectangular spaces. */
  polar: number;
  /** Set on the sRGB adapter, whose coordinates are the stored channels. */
  rgb?: true;
  /** Cached default-hue resolution. */
  m?: ResolvedMix;
  to(out: Float64Array, rgb: RgbColor): void;
  from(cls: typeof Colordx, c0: number, c1: number, c2: number, alpha: number): Colordx;
}

export interface ResolvedMix {
  space: SpaceAdapter;
  hue: HueMethod;
}

/** Spaces registered by plugins (lab, lch). */
export const spaces: Record<string, SpaceAdapter> = {};

const hueDelta = (h1: number, h2: number, method: HueMethod): number => {
  const d = h2 - h1;
  switch (method) {
    case 'shorter':
      return d > 180 ? d - 360 : d < -180 ? d + 360 : d;
    case 'longer':
      return d > 0 && d < 180 ? d - 360 : d > -180 && d < 0 ? d + 360 : d;
    case 'increasing':
      return d < 0 ? d + 360 : d;
    case 'decreasing':
      return d > 0 ? d - 360 : d;
  }
};

export const A = new Float64Array(3);
const B = new Float64Array(3);

/** Mixes two stored colors like CSS `color-mix()`: premultiplied alpha, hue not premultiplied, powerless hues take the other side's. */
export const mixIn = (cls: typeof Colordx, m: ResolvedMix, a: RgbColor, b: RgbColor, w: number): Colordx => {
  const s = m.space;
  const k = mixWeight(a.alpha, b.alpha, w);
  const alpha = round(a.alpha * (1 - w) + b.alpha * w, 3);
  if (s.rgb) {
    const j = 1 - k;
    return cls._makeFromStoredRgb({ r: a.r * j + b.r * k, g: a.g * j + b.g * k, b: a.b * j + b.b * k, alpha });
  }
  s.to(A, a);
  s.to(B, b);
  let c2: number;
  if (s.polar) {
    const h1 = A[1]! < s.polar ? B[2]! : A[2]!;
    const h2 = B[1]! < s.polar ? A[2]! : B[2]!;
    c2 = h1 + hueDelta(h1, h2, m.hue) * w;
  } else {
    c2 = A[2]! * (1 - k) + B[2]! * k;
  }
  return s.from(cls, A[0]! * (1 - k) + B[0]! * k, A[1]! * (1 - k) + B[1]! * k, c2, alpha);
};
