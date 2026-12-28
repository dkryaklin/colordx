import { parseOklabObjectRaw, parseOklabStringRaw, rgbToOklab } from './colorModels/oklab.js';
import { parseOklchObjectRaw, parseOklchStringRaw } from './colorModels/oklch.js';
import { isObject, round3 } from './helpers.js';
import { parse as parseAny } from './parse.js';
import type { AnyColor, OklabColor, RgbColor } from './types.js';

export const parse = (input: AnyColor): RgbColor | null => {
  const rgb = parseAny(input);
  if (rgb) rgb.alpha = round3(rgb.alpha);
  return rgb;
};

/** Reads any color `parse` does, as OKLab. An OKLab or OKLCh color skips RGB, so an extreme chroma survives. */
export const parseToOklab = (input: AnyColor): OklabColor | null => {
  let oklab: OklabColor | null = null;
  if (typeof input === 'string') {
    // Only these can start `oklch(` or `oklab(`: an "o", or whitespace before one.
    const c = input.charCodeAt(0);
    if ((c | 32) === 111 || c <= 32) oklab = parseOklchStringRaw(input) ?? parseOklabStringRaw(input);
  } else if (isObject(input) && (input as { l?: unknown }).l !== undefined)
    oklab = parseOklchObjectRaw(input) ?? parseOklabObjectRaw(input);
  if (oklab) return oklab;
  const rgb = parseAny(input);
  return rgb && rgbToOklab(rgb);
};

export { parseHex, rgbToHex, rgbToHex8 } from './colorModels/hex.js';
export { parseRgbObject, parseRgbString, parseSrgbColorString } from './colorModels/rgb.js';
export { hslToRgb, parseHslObject, parseHslString, rgbToHsl } from './colorModels/hsl.js';
export { hsvToRgb, parseHsvObject, parseHsvString, rgbToHsv } from './colorModels/hsv.js';
export { hwbToRgb, parseHwbObject, parseHwbString, rgbToHwb } from './colorModels/hwb.js';
export { oklabToRgb, parseOklabObject, parseOklabString, rgbToOklab } from './colorModels/oklab.js';
export { oklchToRgb, parseOklchObject, parseOklchString, rgbToOklch } from './colorModels/oklch.js';
export { okhslToRgb, parseOkhslObject, parseOkhslString, rgbToOkhsl } from './colorModels/okhsl.js';
export { okhsvToRgb, parseOkhsvObject, parseOkhsvString, rgbToOkhsv } from './colorModels/okhsv.js';
export {
  oklabInGamutSrgb,
  oklabToGamutSrgb,
  oklchInGamutSrgb,
  oklchToGamutSrgb,
  rgbInGamutSrgb,
  rgbToGamutSrgb,
} from './gamut.js';
export { NAMES, parseNameString } from './plugins/names.js';
export { rgbDeltaE2000 as deltaE2000, labToRgb, parseLabObject, parseLabString, rgbToLab } from './colorModels/lab.js';
export { lchToRgb, parseLchObject, parseLchString, rgbToLch } from './colorModels/lch.js';
export {
  parseXyzObject as parseXyzD50Object,
  parseXyzD50String,
  parseXyzD65Object,
  parseXyzD65String,
  rgbToXyz as rgbToXyzD50,
  rgbToXyzD65,
  xyzToRgb as xyzD50ToRgb,
  xyzD65ToRgb,
} from './colorModels/xyz.js';
export { cmykToRgbRaw as cmykToRgb, parseCmykObject, parseCmykString, rgbToCmyk } from './colorModels/cmyk.js';
export {
  parseSrgbLinearObject,
  parseSrgbLinearString,
  rgbToSrgbLinear,
  srgbLinearToRgb,
} from './colorModels/srgb-linear.js';
export {
  oklabInGamutP3,
  oklabToGamutP3,
  oklchInGamutP3,
  oklchToGamutP3,
  p3ToRgb,
  parseP3Object,
  parseP3String,
  rgbInGamutP3,
  rgbToGamutP3,
  rgbToP3,
} from './colorModels/p3.js';
export {
  a98ToRgb,
  oklabInGamutA98,
  oklabToGamutA98,
  oklchInGamutA98,
  oklchToGamutA98,
  parseA98Object,
  parseA98String,
  rgbInGamutA98,
  rgbToA98,
  rgbToGamutA98,
} from './colorModels/a98rgb.js';
export {
  oklabInGamutProphoto,
  oklabToGamutProphoto,
  oklchInGamutProphoto,
  oklchToGamutProphoto,
  parseProphotoObject,
  parseProphotoString,
  prophotoToRgb,
  rgbInGamutProphoto,
  rgbToGamutProphoto,
  rgbToProphoto,
} from './colorModels/prophoto.js';
export {
  oklabInGamutRec2020,
  oklabToGamutRec2020,
  oklchInGamutRec2020,
  oklchToGamutRec2020,
  parseRec2020Object,
  parseRec2020String,
  rec2020ToRgb,
  rgbInGamutRec2020,
  rgbToGamutRec2020,
  rgbToRec2020,
} from './colorModels/rec2020.js';
export type { DeltaE2000Options } from './colorModels/lab.js';
export type {
  A98Color,
  AnyColor,
  CmykColor,
  ColorParser,
  HslColor,
  HsvColor,
  HwbColor,
  LabColor,
  LchColor,
  OkhslColor,
  OkhsvColor,
  OklabColor,
  OklchColor,
  P3Color,
  ProPhotoColor,
  Rec2020Color,
  RgbColor,
  SrgbLinearColor,
  XyzColor,
  XyzD65Color,
} from './types.js';
