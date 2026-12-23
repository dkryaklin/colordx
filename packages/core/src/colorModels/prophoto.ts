import { isLinearInGamut, toGamutRgb } from '../gamut.js';
import { alphaAlias, clamp, isAnyNumber, isObject, sanitize } from '../helpers.js';
import { SC, scanColorRgb } from '../scan.js';
import { byteToLinear, linearToStoredRgb, prophotoFromLinear, prophotoToLinear } from '../transfer.js';
import type { ProPhotoColor, RgbColor } from '../types.js';
import { linearSrgbToOklab, oklabToLinear } from './oklab.js';

const SPP_RR = 0.52927697762261172,
  SPP_RG = 0.330154501978493,
  SPP_RB = 0.14056852039889559;
const SPP_GR = 0.098365859540449255,
  SPP_GG = 0.87347071290696165,
  SPP_GB = 0.028163427552589011;
const SPP_BR = 0.016875340921386848,
  SPP_BG = 0.11765941425612084,
  SPP_BB = 0.86546524482249232;
const PPS_RR = 2.0343808495169959,
  PPS_RG = -0.7276357899341348,
  PPS_RB = -0.30674505958286158;
const PPS_GR = -0.22882573163305051,
  PPS_GG = 1.2317425411901051,
  PPS_GB = -0.0029168095570545408;
const PPS_BR = -0.008558828783917425,
  PPS_BG = -0.15326670213803723,
  PPS_BB = 1.1618255309219545;

export const srgbLinearToProphotoLinearInto = (out: Float64Array | number[], r: number, g: number, b: number): void => {
  out[0] = SPP_RR * r + SPP_RG * g + SPP_RB * b;
  out[1] = SPP_GR * r + SPP_GG * g + SPP_GB * b;
  out[2] = SPP_BR * r + SPP_BG * g + SPP_BB * b;
};

export const srgbLinearToProphotoLinear = (r: number, g: number, b: number): [number, number, number] => [
  SPP_RR * r + SPP_RG * g + SPP_RB * b,
  SPP_GR * r + SPP_GG * g + SPP_GB * b,
  SPP_BR * r + SPP_BG * g + SPP_BB * b,
];

export const linearProphotoToSrgb = (r: number, g: number, b: number): [number, number, number] => [
  PPS_RR * r + PPS_RG * g + PPS_RB * b,
  PPS_GR * r + PPS_GG * g + PPS_GB * b,
  PPS_BR * r + PPS_BG * g + PPS_BB * b,
];

export const rgbToProphotoRaw = ({ r, g, b, alpha }: RgbColor): ProPhotoColor => {
  const [pr, pg, pb] = srgbLinearToProphotoLinear(byteToLinear(r), byteToLinear(g), byteToLinear(b));
  return {
    r: prophotoFromLinear(pr),
    g: prophotoFromLinear(pg),
    b: prophotoFromLinear(pb),
    alpha,
    colorSpace: 'prophoto-rgb',
  };
};

const prophotoToRgbUnclamped = ({ r, g, b, alpha }: ProPhotoColor): RgbColor => {
  const [sr, sg, sb] = linearProphotoToSrgb(prophotoToLinear(r), prophotoToLinear(g), prophotoToLinear(b));
  return linearToStoredRgb(sr, sg, sb, alpha);
};

export const parseProphotoObject = (input: unknown): RgbColor | null => {
  if (!isObject(input)) return null;
  if ((input as { colorSpace?: unknown }).colorSpace !== 'prophoto-rgb') return null;
  if (!('r' in input && 'g' in input && 'b' in input)) return null;
  const { r, g, b, alpha = alphaAlias(input) } = input as { r: unknown; g: unknown; b: unknown; alpha?: unknown };
  if (!isAnyNumber(r) || !isAnyNumber(g) || !isAnyNumber(b) || !isAnyNumber(alpha)) return null;
  return prophotoToRgbUnclamped({
    r: sanitize(r),
    g: sanitize(g),
    b: sanitize(b),
    alpha: clamp(sanitize(alpha), 0, 1),
    colorSpace: 'prophoto-rgb',
  });
};

export const parseProphotoString = (input: unknown): RgbColor | null =>
  scanColorRgb(input, 'color(prophoto-rgb ')
    ? prophotoToRgbUnclamped({ r: SC[0]!, g: SC[1]!, b: SC[2]!, alpha: SC[3]!, colorSpace: 'prophoto-rgb' })
    : null;

export const oklabToLinearProphoto = (l: number, a: number, b: number): [number, number, number] =>
  srgbLinearToProphotoLinear(...oklabToLinear(l, a, b));

const linearProphotoToOklab = (r: number, g: number, b: number): [number, number, number] =>
  linearSrgbToOklab(...linearProphotoToSrgb(r, g, b));

/** True when an RGB color is inside ProPhoto, reading its channels as they are. */
export const inGamutProphoto = ({ r, g, b }: RgbColor): boolean =>
  isLinearInGamut(...srgbLinearToProphotoLinear(byteToLinear(r), byteToLinear(g), byteToLinear(b)));

/** Maps an RGB color into ProPhoto with CSS Color 4 gamut mapping, keeping lightness and hue. Returns `rgb` itself when it already fits. */
export const toGamutProphoto = (rgb: RgbColor): RgbColor =>
  toGamutRgb(rgb, oklabToLinearProphoto, linearProphotoToOklab, linearProphotoToSrgb);
