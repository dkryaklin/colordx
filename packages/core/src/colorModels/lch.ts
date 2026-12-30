import { alphaAlias, clamp, isAnyNumber, isObject, normalizeHue, sanitize } from '../helpers.js';
import { SC, scanFunc, scanPctMask } from '../scan.js';
import type { LchColor, RgbColor } from '../types.js';
import { labToRgb, rgbToLab } from './lab.js';

const clampLch = (lch: Omit<LchColor, 'colorSpace'>): LchColor => ({
  l: clamp(lch.l, 0, 100),
  c: Math.max(0, lch.c),
  h: normalizeHue(lch.h),
  alpha: clamp(lch.alpha, 0, 1),
  colorSpace: 'lch',
});

export const rgbToLch = (rgb: RgbColor): LchColor => {
  const lab = rgbToLab(rgb);
  const c = Math.sqrt(lab.a ** 2 + lab.b ** 2);
  const angle = (Math.atan2(lab.b, lab.a) / Math.PI) * 180;
  const h = angle < 0 ? angle + 360 : angle;
  return {
    l: lab.l,
    c,
    h: c < 0.0015 || h === 360 ? 0 : h,
    alpha: lab.alpha,
    colorSpace: 'lch',
  };
};

export const lchToRgb = ({ l, c, h, alpha }: LchColor): RgbColor =>
  labToRgb({
    l,
    a: c * Math.cos((h * Math.PI) / 180),
    b: c * Math.sin((h * Math.PI) / 180),
    alpha,
    colorSpace: 'lab',
  });

export const parseLchObject = (input: unknown): RgbColor | null => {
  if (!isObject(input)) return null;
  if ((input as { colorSpace?: unknown }).colorSpace !== 'lch') return null;
  if (!('l' in input && 'c' in input && 'h' in input)) return null;
  const { l, c, h, alpha = alphaAlias(input) } = input as { l: unknown; c: unknown; h: unknown; alpha?: unknown };
  if (!isAnyNumber(l) || !isAnyNumber(c) || !isAnyNumber(h) || !isAnyNumber(alpha)) return null;
  return lchToRgb(
    clampLch({
      l: sanitize(l),
      c: sanitize(c),
      h: sanitize(h),
      alpha: sanitize(alpha),
    })
  );
};

export const parseLchString = (input: unknown): RgbColor | null => {
  if (typeof input !== 'string' || !scanFunc(input, 'lch(', 2)) return null;
  const c = scanPctMask() & 2 ? SC[1]! * 1.5 : SC[1]!;
  return lchToRgb(clampLch({ l: SC[0]!, c, h: SC[2]!, alpha: SC[3]! }));
};
