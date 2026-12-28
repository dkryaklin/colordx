import { clamp, isAnyNumber, isObject, optionsOf, round, sanitize } from '../helpers.js';
import { SC, scanFunc, scanPctMask } from '../scan.js';
import { linearToStoredRgb } from '../transfer.js';
import type { LabColor, RgbColor, XyzColor } from '../types.js';
import {
  D50_WX as WX,
  D50_WY as WY,
  D50_WZ as WZ,
  rgbToXyz,
  rgbToXyzD65,
  xyzD50ToLinearSrgb,
  xyzD50ToLinearSrgbInto,
} from './xyz.js';

const DEG_TO_RAD = Math.PI / 180;
const D65_WX = (0.3127 / 0.329) * 100;
const D65_WY = 100;
const D65_WZ = ((1 - 0.3127 - 0.329) / 0.329) * 100;

const EPSILON = 216 / 24389;
const KAPPA = 24389 / 27;

const f = (t: number) => (t > EPSILON ? Math.cbrt(t) : (KAPPA * t + 16) / 116);

export const xyzToLab = ({ x, y, z, alpha }: XyzColor): LabColor => {
  const fy = f(y / WY);
  return {
    l: 116 * fy - 16,
    a: 500 * (f(x / WX) - fy) || 0,
    b: 200 * (fy - f(z / WZ)) || 0,
    alpha,
    colorSpace: 'lab' as const,
  };
};

const labToXyzValues = (l: number, a: number, b: number): [number, number, number] => {
  const fy = (l + 16) / 116;
  const fx = a / 500 + fy;
  const fz = fy - b / 200;
  return [
    (fx ** 3 > EPSILON ? fx ** 3 : (116 * fx - 16) / KAPPA) * WX,
    (l > 8 ? fy ** 3 : l / KAPPA) * WY,
    (fz ** 3 > EPSILON ? fz ** 3 : (116 * fz - 16) / KAPPA) * WZ,
  ];
};

const labToXyzValuesInto = (out: Float64Array | number[], l: number, a: number, b: number): void => {
  const fy = (l + 16) / 116;
  const fx = a / 500 + fy;
  const fz = fy - b / 200;
  out[0] = (fx ** 3 > EPSILON ? fx ** 3 : (116 * fx - 16) / KAPPA) * WX;
  out[1] = (l > 8 ? fy ** 3 : l / KAPPA) * WY;
  out[2] = (fz ** 3 > EPSILON ? fz ** 3 : (116 * fz - 16) / KAPPA) * WZ;
};

/** CIE Lab (D50) → unclamped linear sRGB `[r, g, b]`. Channels outside [0, 1] are out of gamut. */
export const labToLinearSrgb = (l: number, a: number, b: number): [number, number, number] => {
  const [x, y, z] = labToXyzValues(l, a, b);
  return xyzD50ToLinearSrgb(x, y, z);
};

/** Zero-allocation sibling of `labToLinearSrgb` — writes `[lr, lg, lb]` into `out`. */
export const labToLinearSrgbInto = (out: Float64Array | number[], l: number, a: number, b: number): void => {
  labToXyzValuesInto(out, l, a, b);
  xyzD50ToLinearSrgbInto(out, out[0]!, out[1]!, out[2]!);
};

/** CIE LCh (D50) → unclamped linear sRGB `[r, g, b]`. Channels outside [0, 1] are out of gamut. */
export const lchToLinearSrgb = (l: number, c: number, h: number): [number, number, number] => {
  const hRad = h * DEG_TO_RAD;
  return labToLinearSrgb(l, c * Math.cos(hRad), c * Math.sin(hRad));
};

/** Zero-allocation sibling of `lchToLinearSrgb` — writes `[lr, lg, lb]` into `out`. */
export const lchToLinearSrgbInto = (out: Float64Array | number[], l: number, c: number, h: number): void => {
  const hRad = h * DEG_TO_RAD;
  labToLinearSrgbInto(out, l, c * Math.cos(hRad), c * Math.sin(hRad));
};

export const labToXyz = ({ l, a, b, alpha }: LabColor): XyzColor => {
  const [x, y, z] = labToXyzValues(l, a, b);
  return { x, y, z, alpha };
};

export const rgbToLab = (rgb: RgbColor): LabColor => xyzToLab(rgbToXyz(rgb));

export const rgbToLabD65 = (rgb: RgbColor): LabColor => {
  const { x, y, z } = rgbToXyzD65(rgb);
  const fy = f(y / D65_WY);
  return {
    l: 116 * fy - 16,
    a: 500 * (f(x / D65_WX) - fy) || 0,
    b: 200 * (fy - f(z / D65_WZ)) || 0,
    alpha: round(rgb.alpha, 3),
    colorSpace: 'lab' as const,
  };
};

export const deltaE2000 = (lab1: LabColor, lab2: LabColor, kL = 1, kC = 1, kH = 1): number => {
  const { l: L1, a: a1, b: b1 } = lab1;
  const { l: L2, a: a2, b: b2 } = lab2;
  const rad = Math.PI / 180;
  const deg = 180 / Math.PI;

  const C1 = Math.sqrt(a1 ** 2 + b1 ** 2);
  const C2 = Math.sqrt(a2 ** 2 + b2 ** 2);
  const Cm = (C1 + C2) / 2,
    Cm3 = Cm * Cm * Cm;
  const Cab = Cm3 * Cm3 * Cm;
  const G = 0.5 * (1 - Math.sqrt(Cab / (Cab + 25 ** 7)));
  const a1p = a1 * (1 + G);
  const a2p = a2 * (1 + G);
  const C1p = Math.sqrt(a1p ** 2 + b1 ** 2);
  const C2p = Math.sqrt(a2p ** 2 + b2 ** 2);
  const Cp = (C1p + C2p) / 2;

  const h1p = a1p === 0 && b1 === 0 ? 0 : Math.atan2(b1, a1p) * deg;
  const h2p = a2p === 0 && b2 === 0 ? 0 : Math.atan2(b2, a2p) * deg;
  const h1 = h1p < 0 ? h1p + 360 : h1p;
  const h2 = h2p < 0 ? h2p + 360 : h2p;

  let dhp = h2 - h1;
  const absDh = Math.abs(h2 - h1);
  if (absDh > 180 && h2 <= h1) dhp += 360;
  else if (absDh > 180 && h2 > h1) dhp -= 360;

  const Lm = (L1 + L2) / 2;
  let Hm = h1 + h2;
  if (absDh <= 180) Hm /= 2;
  else Hm = (h1 + h2 < 360 ? Hm + 360 : Hm - 360) / 2;

  const T =
    1 -
    0.17 * Math.cos(rad * (Hm - 30)) +
    0.24 * Math.cos(2 * rad * Hm) +
    0.32 * Math.cos(rad * (3 * Hm + 6)) -
    0.2 * Math.cos(rad * (4 * Hm - 63));

  const dLp = L2 - L1;
  const dCp = C2p - C1p;
  const dHp = 2 * Math.sin((rad * dhp) / 2) * Math.sqrt(C1p * C2p);

  const SL = 1 + (0.015 * (Lm - 50) ** 2) / Math.sqrt(20 + (Lm - 50) ** 2);
  const SC = 1 + 0.045 * Cp;
  const SH = 1 + 0.015 * Cp * T;

  const Cp3 = Cp * Cp * Cp;
  const RC7 = Cp3 * Cp3 * Cp;
  const RC = 2 * Math.sqrt(RC7 / (RC7 + 25 ** 7));
  const dTheta = 30 * Math.exp(-(((Hm - 275) / 25) ** 2));
  const RT = -RC * Math.sin(2 * rad * dTheta);

  const dL = dLp / (kL * SL);
  const dC = dCp / (kC * SC);
  const dH = dHp / (kH * SH);
  return Math.sqrt(dL ** 2 + dC ** 2 + dH ** 2 + RT * dC * dH);
};

export interface DeltaE2000Options {
  /** Lightness weight, default 1. Textile work uses 2. */
  kL?: number | undefined;
  /** Chroma weight, default 1. */
  kC?: number | undefined;
  /** Hue weight, default 1. */
  kH?: number | undefined;
  /** White point of the Lab values compared: `'d65'` (default, as `delta()`) for screens, `'d50'` for print and CSS `lab()`. */
  white?: 'd50' | 'd65' | undefined;
}

/** CIEDE2000 difference: 0 for the same color, about 1 where a difference starts to show, 100 for black and white. Ignores alpha. */
export const rgbDeltaE2000 = (rgb1: RgbColor, rgb2: RgbColor, options?: DeltaE2000Options): number => {
  const { kL, kC, kH, white = 'd65' } = optionsOf<DeltaE2000Options>('deltaE2000', options, 'kL', 'kC', 'kH', 'white');
  if (white !== 'd65' && white !== 'd50')
    throw new RangeError(`deltaE2000: white must be 'd65' or 'd50', got "${String(white)}"`);
  const convert = white === 'd50' ? rgbToLab : rgbToLabD65;
  return deltaE2000(convert(rgb1), convert(rgb2), kL, kC, kH);
};

export const labToRgb = ({ l, a, b, alpha }: LabColor): RgbColor => {
  const [x, y, z] = labToXyzValues(l, a, b);
  const [lr, lg, lb] = xyzD50ToLinearSrgb(x, y, z);
  return linearToStoredRgb(lr, lg, lb, alpha);
};

export const parseLabString = (input: unknown): RgbColor | null => {
  if (typeof input !== 'string' || !scanFunc(input, 'lab(', -1)) return null;
  const m = scanPctMask();
  return labToRgb({
    l: clamp(SC[0]!, 0, 100),
    a: m & 2 ? SC[1]! * 1.25 : SC[1]!,
    b: m & 4 ? SC[2]! * 1.25 : SC[2]!,
    alpha: clamp(SC[3]!, 0, 1),
    colorSpace: 'lab',
  });
};

export const parseLabObject = (input: unknown): RgbColor | null => {
  if (!isObject(input)) return null;
  if ((input as { colorSpace?: unknown }).colorSpace !== 'lab') return null;
  if (!('l' in input && 'a' in input && 'b' in input)) return null;
  const { l, a, b, alpha = 1 } = input as { l: unknown; a: unknown; b: unknown; alpha?: unknown };
  if (!isAnyNumber(l) || !isAnyNumber(a) || !isAnyNumber(b) || !isAnyNumber(alpha)) return null;
  return labToRgb({
    l: clamp(sanitize(l), 0, 100),
    a: sanitize(a),
    b: sanitize(b),
    alpha: clamp(sanitize(alpha), 0, 1),
    colorSpace: 'lab',
  });
};
