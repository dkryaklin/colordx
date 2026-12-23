import { round3 } from './helpers.js';
import { parse as parseAny } from './parse.js';
import type { AnyColor, RgbColor } from './types.js';

export const parse = (input: AnyColor): RgbColor | null => {
  const rgb = parseAny(input);
  if (rgb) rgb.alpha = round3(rgb.alpha);
  return rgb;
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
export { toGamutSrgb } from './gamut.js';
export { NAMES, parseNameString } from './plugins/names.js';
export { deltaE2000, labToRgb, parseLabObject, parseLabString, rgbToLab } from './colorModels/lab.js';
export { lchToRgb, parseLchObject, parseLchString, rgbToLch } from './colorModels/lch.js';
export {
  parseXyzD50String,
  parseXyzD65Object,
  parseXyzD65String,
  parseXyzObject,
  rgbToXyz,
  rgbToXyzD65,
  xyzD65ToRgb,
  xyzToRgb,
} from './colorModels/xyz.js';
export { cmykToRgb, parseCmykObject, parseCmykString, rgbToCmyk } from './colorModels/cmyk.js';
export {
  inGamutSrgb,
  parseSrgbLinearObject,
  parseSrgbLinearString,
  rgbToSrgbLinear,
  srgbLinearToRgb,
} from './colorModels/srgb-linear.js';
export { inGamutP3, p3ToRgb, parseP3Object, parseP3String, rgbToP3, toGamutP3 } from './colorModels/p3.js';
export { a98ToRgb, inGamutA98, parseA98Object, parseA98String, rgbToA98, toGamutA98 } from './colorModels/a98rgb.js';
export {
  inGamutProphoto,
  parseProphotoObject,
  parseProphotoString,
  prophotoToRgb,
  rgbToProphoto,
  toGamutProphoto,
} from './colorModels/prophoto.js';
export {
  inGamutRec2020,
  parseRec2020Object,
  parseRec2020String,
  rec2020ToRgb,
  rgbToRec2020,
  toGamutRec2020,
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
