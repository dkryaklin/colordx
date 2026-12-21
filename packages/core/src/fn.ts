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
export { NAMES, parseNameString } from './plugins/names.js';
export { parseLabObject, parseLabString } from './colorModels/lab.js';
export { parseLchObject, parseLchString } from './colorModels/lch.js';
export { parseXyzD50String, parseXyzD65Object, parseXyzD65String, parseXyzObject } from './colorModels/xyz.js';
export { parseCmykObject, parseCmykString } from './colorModels/cmyk.js';
export { parseSrgbLinearObject, parseSrgbLinearString } from './colorModels/srgb-linear.js';
export { parseP3Object, parseP3String } from './colorModels/p3.js';
export { parseA98Object, parseA98String } from './colorModels/a98rgb.js';
export { parseProphotoObject, parseProphotoString } from './colorModels/prophoto.js';
export { parseRec2020Object, parseRec2020String } from './colorModels/rec2020.js';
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
