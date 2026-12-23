import { isLinearInGamut, toGamutRgb } from '../gamut.js';
import { alphaAlias, clamp, isAnyNumber, isObject, round, sanitize } from '../helpers.js';
import { SC, scanColorRgb } from '../scan.js';
import { byteToLinear, linearToStoredRgb, rec2020FromLinear, rec2020ToLinear, srgbFromLinear } from '../transfer.js';
import type { Rec2020Color, RgbColor } from '../types.js';
import { linearSrgbToOklab, oklabToLinear, oklabToLinearInto } from './oklab.js';
import { clampRgb } from './rgb.js';

const SR2_RR = 0.627403895934699,
  SR2_RG = 0.3292830383778836,
  SR2_RB = 0.043313065687417246;
const SR2_GR = 0.06909728935823205,
  SR2_GG = 0.9195403950754587,
  SR2_GB = 0.011362315566309173;
const SR2_BR = 0.01639143887515028,
  SR2_BG = 0.08801330787722576,
  SR2_BB = 0.895595253247624;
const R2S_RR = 1.6604910021084345,
  R2S_RG = -0.58764113878854951,
  R2S_RB = -0.072849863319884883;
const R2S_GR = -0.12455047452159074,
  R2S_GG = 1.1328998971259603,
  R2S_GB = -0.0083494226043694768;
const R2S_BR = -0.018150763354905303,
  R2S_BG = -0.10057889800800739,
  R2S_BB = 1.1187296613629127;

export const srgbLinearToRec2020LinearInto = (out: Float64Array | number[], r: number, g: number, b: number): void => {
  out[0] = SR2_RR * r + SR2_RG * g + SR2_RB * b;
  out[1] = SR2_GR * r + SR2_GG * g + SR2_GB * b;
  out[2] = SR2_BR * r + SR2_BG * g + SR2_BB * b;
};

export const srgbLinearToRec2020Linear = (r: number, g: number, b: number): [number, number, number] => [
  SR2_RR * r + SR2_RG * g + SR2_RB * b,
  SR2_GR * r + SR2_GG * g + SR2_GB * b,
  SR2_BR * r + SR2_BG * g + SR2_BB * b,
];

export const linearRec2020ToSrgbInto = (out: Float64Array | number[], r: number, g: number, b: number): void => {
  out[0] = R2S_RR * r + R2S_RG * g + R2S_RB * b;
  out[1] = R2S_GR * r + R2S_GG * g + R2S_GB * b;
  out[2] = R2S_BR * r + R2S_BG * g + R2S_BB * b;
};

export const linearRec2020ToSrgb = (r: number, g: number, b: number): [number, number, number] => [
  R2S_RR * r + R2S_RG * g + R2S_RB * b,
  R2S_GR * r + R2S_GG * g + R2S_GB * b,
  R2S_BR * r + R2S_BG * g + R2S_BB * b,
];

export const rgbToRec2020Raw = ({ r, g, b, alpha }: RgbColor): Rec2020Color => {
  const [rr, rg, rb] = srgbLinearToRec2020Linear(byteToLinear(r), byteToLinear(g), byteToLinear(b));
  return {
    r: rec2020FromLinear(rr),
    g: rec2020FromLinear(rg),
    b: rec2020FromLinear(rb),
    alpha,
    colorSpace: 'rec2020',
  };
};

export const rgbToRec2020 = (rgb: RgbColor): Rec2020Color => {
  const { r, g, b, alpha } = rgbToRec2020Raw(rgb);
  return { r: round(r, 5), g: round(g, 5), b: round(b, 5), alpha, colorSpace: 'rec2020' };
};

export const rec2020ToRgb = ({ r, g, b, alpha }: Rec2020Color): RgbColor => {
  const [sr, sg, sb] = linearRec2020ToSrgb(rec2020ToLinear(r), rec2020ToLinear(g), rec2020ToLinear(b));
  return clampRgb({
    r: srgbFromLinear(clamp(sr, 0, 1)) * 255,
    g: srgbFromLinear(clamp(sg, 0, 1)) * 255,
    b: srgbFromLinear(clamp(sb, 0, 1)) * 255,
    alpha,
  });
};

const rec2020ToRgbUnclamped = ({ r, g, b, alpha }: Rec2020Color): RgbColor => {
  const [sr, sg, sb] = linearRec2020ToSrgb(rec2020ToLinear(r), rec2020ToLinear(g), rec2020ToLinear(b));
  return linearToStoredRgb(sr, sg, sb, alpha);
};

export const parseRec2020Object = (input: unknown): RgbColor | null => {
  if (!isObject(input)) return null;
  if ((input as { colorSpace?: unknown }).colorSpace !== 'rec2020') return null;
  if (!('r' in input && 'g' in input && 'b' in input)) return null;
  const { r, g, b, alpha = alphaAlias(input) } = input as { r: unknown; g: unknown; b: unknown; alpha?: unknown };
  if (!isAnyNumber(r) || !isAnyNumber(g) || !isAnyNumber(b) || !isAnyNumber(alpha)) return null;
  return rec2020ToRgbUnclamped({
    r: sanitize(r),
    g: sanitize(g),
    b: sanitize(b),
    alpha: clamp(sanitize(alpha), 0, 1),
    colorSpace: 'rec2020',
  });
};

export const parseRec2020String = (input: unknown): RgbColor | null =>
  scanColorRgb(input, 'color(rec2020 ')
    ? rec2020ToRgbUnclamped({ r: SC[0]!, g: SC[1]!, b: SC[2]!, alpha: SC[3]!, colorSpace: 'rec2020' })
    : null;

export const oklabToLinearRec2020 = (l: number, a: number, b: number): [number, number, number] =>
  srgbLinearToRec2020Linear(...oklabToLinear(l, a, b));

export const oklabToLinearRec2020Into = (out: Float64Array | number[], l: number, a: number, b: number): void => {
  oklabToLinearInto(out, l, a, b);
  srgbLinearToRec2020LinearInto(out, out[0]!, out[1]!, out[2]!);
};

const linearRec2020ToOklab = (r: number, g: number, b: number): [number, number, number] =>
  linearSrgbToOklab(...linearRec2020ToSrgb(r, g, b));

/** True when an RGB color is inside Rec.2020, reading its channels as they are. */
export const inGamutRec2020 = ({ r, g, b }: RgbColor): boolean =>
  isLinearInGamut(...srgbLinearToRec2020Linear(byteToLinear(r), byteToLinear(g), byteToLinear(b)));

/** Maps an RGB color into Rec.2020 with CSS Color 4 gamut mapping, keeping lightness and hue. Returns `rgb` itself when it already fits. */
export const toGamutRec2020 = (rgb: RgbColor): RgbColor =>
  toGamutRgb(rgb, oklabToLinearRec2020, linearRec2020ToOklab, linearRec2020ToSrgb);
