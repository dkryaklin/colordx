import { linearSrgbToOklab } from '../colorModels/oklab.js';
import { rgbToOklch } from '../colorModels/oklch.js';
import { linearP3ToSrgb, oklabToLinearP3, srgbLinearToP3Linear } from '../colorModels/p3.js';
import type { Colordx, Plugin } from '../colordx.js';
import { toGamutCustom } from '../gamut.js';
import { floorTo, invalidColorError, optionsOf, precisionOf, round, toByte } from '../helpers.js';
import { byteToLinear, srgbFromLinear, srgbToLinear } from '../transfer.js';
import type { AnyColor } from '../types.js';

export type ApcaSpace = 'srgb' | 'p3';
export type WcagLevel = 'AA' | 'AAA' | 'aa' | 'aaa';
export type TextSize = 'normal' | 'large';
export interface FixContrastOptions {
  wcag?: number | undefined;
  apca?: number | undefined;
  space?: ApcaSpace | undefined;
}
export interface ReadableOptions {
  level?: WcagLevel | undefined;
  size?: TextSize | 'Normal' | 'Large' | undefined;
}
export interface ApcaOptions {
  precision?: number | undefined;
  space?: ApcaSpace | undefined;
}
export interface ReadableApcaOptions {
  size?: TextSize | 'Normal' | 'Large' | undefined;
  space?: ApcaSpace | undefined;
}

declare module '@colordx/core' {
  interface Colordx {
    luminance(precision?: number | { precision?: number | undefined }): number;
    contrast(color?: AnyColor | Colordx, precision?: number | { precision?: number | undefined }): number;
    isReadable(background?: AnyColor | Colordx, options?: ReadableOptions): boolean;
    readableScore(background?: AnyColor | Colordx): 'AAA' | 'AA' | 'AA large' | 'fail';
    minReadable(background?: AnyColor | Colordx): Colordx;
    fixContrast(background?: AnyColor | Colordx, options?: FixContrastOptions): Colordx | null;
    apcaContrast(background?: AnyColor | Colordx, options?: number | ApcaOptions): number;
    isReadableApca(background?: AnyColor | Colordx, options?: ReadableApcaOptions): boolean;
  }
}

const APCA_COEF: Record<ApcaSpace, readonly [number, number, number]> = {
  srgb: [0.2126729, 0.7151522, 0.072175],
  p3: [0.228982959480578, 0.691749262585238, 0.0792677779341829],
};
const APCA = {
  normBG: 0.56,
  normTXT: 0.57,
  revBG: 0.65,
  revTXT: 0.62,
  scale: 1.14,
  loClip: 0.1,
  offset: 0.027,
  blkThrs: 0.022,
  blkClmp: 1.414,
  deltaYmin: 0.0005,
};

const DEG = Math.PI / 180;
const clamp01 = (n: number): number => (n < 0 ? 0 : n > 1 ? 1 : n);
const p3FromLinear = (r: number, g: number, b: number): [number, number, number] =>
  linearSrgbToOklab(...linearP3ToSrgb(r, g, b));

const wcagY = (c: Colordx): number => {
  const { r, g, b } = c._mapSrgb(false)._rawRgb();
  return 0.2126 * byteToLinear(r) + 0.7152 * byteToLinear(g) + 0.0722 * byteToLinear(b);
};

const wcagRatio = (fg: Colordx, bg: Colordx): number => {
  const l1 = wcagY(fg.over(bg));
  const l2 = wcagY(bg);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
};

const apcaChannels = (c: Colordx, space: ApcaSpace): [number, number, number] => {
  if (space === 'srgb') {
    const { r, g, b } = c._mapSrgb(false)._rawRgb();
    return [r / 255, g / 255, b / 255];
  }
  const { r, g, b, alpha } = c._rawRgb();
  const lr = byteToLinear(r);
  const lg = byteToLinear(g);
  const lb = byteToLinear(b);
  let p3 = srgbLinearToP3Linear(lr, lg, lb);
  if (p3.some((v) => v < 0 || v > 1)) {
    const [l, a, bb] = linearSrgbToOklab(lr, lg, lb);
    const lc = l > 1 - 1e-7 ? 1 : l < 1e-7 ? 0 : l;
    p3 = toGamutCustom({ l: lc, a, b: bb, alpha }, oklabToLinearP3, p3FromLinear)!.linear as [number, number, number];
  }
  return [srgbFromLinear(p3[0]), srgbFromLinear(p3[1]), srgbFromLinear(p3[2])];
};

const apcaY = (c: Colordx, space: ApcaSpace): number => {
  const [r, g, b] = apcaChannels(c, space);
  const [kr, kg, kb] = APCA_COEF[space];
  const Y = kr * clamp01(r) ** 2.4 + kg * clamp01(g) ** 2.4 + kb * clamp01(b) ** 2.4;
  return Y > APCA.blkThrs ? Y : Y + (APCA.blkThrs - Y) ** APCA.blkClmp;
};

const apcaLc = (fg: Colordx, bg: Colordx, space: ApcaSpace): number => {
  const Yt = apcaY(fg.over(bg), space);
  const Ys = apcaY(bg, space);
  if (Math.abs(Ys - Yt) < APCA.deltaYmin) return 0;
  if (Ys > Yt) {
    const c = (Ys ** APCA.normBG - Yt ** APCA.normTXT) * APCA.scale;
    return c < APCA.loClip ? 0 : (c - APCA.offset) * 100;
  }
  const c = (Ys ** APCA.revBG - Yt ** APCA.revTXT) * APCA.scale;
  return c > -APCA.loClip ? 0 : (c + APCA.offset) * 100;
};

const quantized = (C: typeof Colordx, l: number, c: number, h: number, alpha: number, space: ApcaSpace): Colordx => {
  if (space === 'srgb') {
    const { r, g, b } = C.toGamutSrgb({ l, c, h, alpha })._rawRgb();
    return new C({ r: toByte(r), g: toByte(g), b: toByte(b), alpha });
  }
  const lab = { l, a: c * Math.cos(h * DEG), b: c * Math.sin(h * DEG), alpha };
  const [pr, pg, pb] = toGamutCustom(lab, oklabToLinearP3, p3FromLinear)!.linear.map((v) =>
    srgbToLinear(round(srgbFromLinear(v), 4))
  );
  return C._makeFromLinearSrgb(...linearP3ToSrgb(pr!, pg!, pb!), alpha, false);
};

const fixContrast = (
  C: typeof Colordx,
  fg: Colordx,
  bg: Colordx,
  wcag: number | undefined,
  apca: number | undefined,
  space: ApcaSpace
): Colordx | null => {
  const passes = (x: Colordx): boolean =>
    (wcag === undefined || wcagRatio(x, bg) >= wcag) && (apca === undefined || Math.abs(apcaLc(x, bg, space)) >= apca);
  if (passes(fg)) return fg;
  const { l, c, h, alpha } = rgbToOklch(fg._rawRgb());
  const search = (extreme: number): Colordx | null => {
    let best = quantized(C, extreme, c, h, alpha, space);
    if (!passes(best)) return null;
    let lo = l;
    let hi = extreme;
    for (let i = 0; i < 24; i++) {
      const mid = (lo + hi) / 2;
      const cand = quantized(C, mid, c, h, alpha, space);
      if (passes(cand)) {
        hi = mid;
        best = cand;
      } else lo = mid;
    }
    return best;
  };
  const darker = wcagY(fg) <= wcagY(bg);
  return search(darker ? 0 : 1) ?? search(darker ? 1 : 0);
};

const pick = <A extends string, B extends string>(method: string, name: string, value: unknown, a: A, b: B): A | B => {
  if (value === undefined || value === a) return a;
  if (value === b) return b;
  const v = typeof value === 'string' ? value.toLowerCase() : value;
  if (v === a.toLowerCase()) return a;
  if (v === b.toLowerCase()) return b;
  throw new RangeError(`${method}: unknown ${name} "${typeof value === 'string' ? value : typeof value}"`);
};

const sizeOf = (method: string, value: unknown): 'normal' | 'large' =>
  typeof value === 'string' && value.toLowerCase() === 'small'
    ? 'normal'
    : pick(method, 'size', value, 'normal', 'large');

const target = (name: string, v: unknown): number | undefined => {
  if (v === undefined || (typeof v === 'number' && v >= 0 && v < Infinity)) return v;
  throw new RangeError(
    `fixContrast: ${name} must be a finite non-negative number, got ${typeof v === 'string' ? `"${v}"` : typeof v === 'number' ? v : typeof v}`
  );
};

const a11y: Plugin = (ColordxClass) => {
  ColordxClass.prototype.luminance = function (this: Colordx, precision?: number | { precision?: number }): number {
    return round(wcagY(this), precisionOf('luminance', precision, 4));
  };

  const pair = (method: string, fg: Colordx, input: AnyColor | Colordx): Colordx => {
    if (!fg.isValid()) throw invalidColorError(method, fg, true);
    const bg = new ColordxClass(input);
    if (!bg.isValid()) throw invalidColorError(method, input);
    return bg;
  };

  ColordxClass.prototype.contrast = function (
    this: Colordx,
    color: AnyColor | Colordx = '#fff',
    precision?: number | { precision?: number | undefined }
  ): number {
    const p = precisionOf('contrast', precision, 2);
    return floorTo(wcagRatio(this, pair('contrast', this, color)), p);
  };

  ColordxClass.prototype.apcaContrast = function (
    this: Colordx,
    background: AnyColor | Colordx = '#fff',
    options?: number | ApcaOptions
  ): number {
    const p = precisionOf('apcaContrast', options, 1, 'space');
    const space =
      options != null && typeof options === 'object'
        ? pick('apcaContrast', 'space', options.space, 'srgb', 'p3')
        : 'srgb';
    return round(apcaLc(this, pair('apcaContrast', this, background), space), p);
  };

  ColordxClass.prototype.isReadableApca = function (
    this: Colordx,
    background: AnyColor | Colordx = '#fff',
    options?: ReadableApcaOptions
  ): boolean {
    const o = optionsOf<ReadableApcaOptions>('isReadableApca', options, 'size', 'space');
    const size = sizeOf('isReadableApca', o.size);
    const space = pick('isReadableApca', 'space', o.space, 'srgb', 'p3');
    const lc = Math.abs(apcaLc(this, pair('isReadableApca', this, background), space));
    return size === 'large' ? lc >= 60 : lc >= 75;
  };

  ColordxClass.prototype.readableScore = function (
    this: Colordx,
    background: AnyColor | Colordx = '#fff'
  ): 'AAA' | 'AA' | 'AA large' | 'fail' {
    const ratio = wcagRatio(this, pair('readableScore', this, background));
    if (ratio >= 7) return 'AAA';
    if (ratio >= 4.5) return 'AA';
    if (ratio >= 3) return 'AA large';
    return 'fail';
  };

  ColordxClass.prototype.isReadable = function (
    this: Colordx,
    background: AnyColor | Colordx = '#fff',
    options?: ReadableOptions
  ): boolean {
    const o = optionsOf<ReadableOptions>('isReadable', options, 'level', 'size');
    const level = pick('isReadable', 'level', o.level, 'AA', 'AAA');
    const size = sizeOf('isReadable', o.size);
    const ratio = wcagRatio(this, pair('isReadable', this, background));
    if (level === 'AAA') return size === 'large' ? ratio >= 4.5 : ratio >= 7;
    return size === 'large' ? ratio >= 3 : ratio >= 4.5;
  };

  ColordxClass.prototype.fixContrast = function (
    this: Colordx,
    background: AnyColor | Colordx = '#fff',
    options?: FixContrastOptions
  ): Colordx | null {
    const o = optionsOf<FixContrastOptions>('fixContrast', options, 'wcag', 'apca', 'space');
    const apca = target('apca', o.apca);
    const wcag = target('wcag', o.wcag) ?? (apca === undefined ? 4.5 : undefined);
    const space = pick('fixContrast', 'space', o.space, 'srgb', 'p3');
    return fixContrast(ColordxClass, this, pair('fixContrast', this, background), wcag, apca, space);
  };

  ColordxClass.prototype.minReadable = function (this: Colordx, background: AnyColor | Colordx = '#fff'): Colordx {
    return this.fixContrast(pair('minReadable', this, background)) ?? this;
  };
};

export default a11y;
