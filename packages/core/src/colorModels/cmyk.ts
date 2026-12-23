import { alphaAlias, clamp, hasBrand, isAnyNumber, isObject } from '../helpers.js';
import { SC, scanFunc, scanPctMask } from '../scan.js';
import type { CmykColor, RgbColor } from '../types.js';

const clampCmyk = (cmyk: CmykColor): CmykColor => ({
  c: clamp(cmyk.c, 0, 100),
  m: clamp(cmyk.m, 0, 100),
  y: clamp(cmyk.y, 0, 100),
  k: clamp(cmyk.k, 0, 100),
  alpha: clamp(cmyk.alpha, 0, 1),
});

export const rgbToCmyk = (rgb: RgbColor): CmykColor => {
  const { alpha } = rgb;
  const r = clamp(rgb.r / 255, 0, 1);
  const g = clamp(rgb.g / 255, 0, 1);
  const b = clamp(rgb.b / 255, 0, 1);
  const k = 1 - Math.max(r, g, b);
  if (k === 1) return { c: 0, m: 0, y: 0, k: 100, alpha };
  return {
    c: ((1 - r - k) / (1 - k)) * 100,
    m: ((1 - g - k) / (1 - k)) * 100,
    y: ((1 - b - k) / (1 - k)) * 100,
    k: k * 100,
    alpha,
  };
};

export const cmykToRgb = (cmyk: CmykColor): RgbColor => {
  const { c, m, y, k, alpha } = clampCmyk(cmyk);
  return {
    r: 255 * (1 - c / 100) * (1 - k / 100),
    g: 255 * (1 - m / 100) * (1 - k / 100),
    b: 255 * (1 - y / 100) * (1 - k / 100),
    alpha,
  };
};

export const parseCmykObject = (input: unknown): RgbColor | null => {
  if (!isObject(input)) return null;
  if (!('c' in input && 'm' in input && 'y' in input && 'k' in input)) return null;
  if (hasBrand(input)) return null;
  const {
    c,
    m,
    y,
    k,
    alpha = alphaAlias(input),
  } = input as { c: unknown; m: unknown; y: unknown; k: unknown; alpha?: unknown };
  if (!isAnyNumber(c) || !isAnyNumber(m) || !isAnyNumber(y) || !isAnyNumber(k) || !isAnyNumber(alpha)) return null;
  return cmykToRgb({ c, m, y, k, alpha });
};

export const parseCmykString = (input: unknown): RgbColor | null => {
  if (typeof input !== 'string' || !scanFunc(input, 'device-cmyk(', -1, 4)) return null;
  const m = scanPctMask();
  const p = (c: number) => SC[c]! * (m & (1 << c) ? 1 : 100);
  return cmykToRgb({ c: p(0), m: p(1), y: p(2), k: p(3), alpha: SC[4]! });
};
