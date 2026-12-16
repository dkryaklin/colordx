import { Colordx, colordx, extend, getFormat, inGamutSrgb, nearest, random } from '@colordx/core';
import a11y from '@colordx/core/plugins/a11y';
import a98rgb, { inGamutA98 } from '@colordx/core/plugins/a98rgb';
import cmyk from '@colordx/core/plugins/cmyk';
import cvd from '@colordx/core/plugins/cvd';
import harmonies from '@colordx/core/plugins/harmonies';
import hsv from '@colordx/core/plugins/hsv';
import hwb from '@colordx/core/plugins/hwb';
import lab from '@colordx/core/plugins/lab';
import lch from '@colordx/core/plugins/lch';
import minify from '@colordx/core/plugins/minify';
import mix, { average } from '@colordx/core/plugins/mix';
import names from '@colordx/core/plugins/names';
import okhsl from '@colordx/core/plugins/okhsl';
import okhsv from '@colordx/core/plugins/okhsv';
import p3, { inGamutP3 } from '@colordx/core/plugins/p3';
import prophoto, { inGamutProphoto } from '@colordx/core/plugins/prophoto';
import rec2020, { inGamutRec2020 } from '@colordx/core/plugins/rec2020';
import srgbLinear from '@colordx/core/plugins/srgb-linear';

export const PLUGINS = {
  a11y,
  a98rgb,
  cmyk,
  cvd,
  harmonies,
  hsv,
  hwb,
  lab,
  lch,
  minify,
  mix,
  names,
  okhsl,
  okhsv,
  p3,
  prophoto,
  rec2020,
  'srgb-linear': srgbLinear,
};

extend(Object.values(PLUGINS));

type Format = {
  string: (c: Colordx, precision?: number) => string;
  object?: (c: Colordx, precision?: number) => unknown;
};

export const FORMATS: Record<string, Format> = {
  hex: { string: (c) => c.toHex() },
  hex8: { string: (c) => c.toHex8() },
  number: { string: (c) => String(c.toNumber()), object: (c) => c.toNumber() },
  number32: { string: (c) => String(c.toNumber32()), object: (c) => c.toNumber32() },
  rgb: { string: (c) => c.toRgbString(), object: (c, p) => c.toRgb(p) },
  hsl: { string: (c, p) => c.toHslString(p), object: (c, p) => c.toHsl(p) },
  hsv: { string: (c, p) => c.toHsvString(p), object: (c, p) => c.toHsv(p) },
  hwb: { string: (c, p) => c.toHwbString(p), object: (c, p) => c.toHwb(p) },
  cmyk: { string: (c, p) => c.toCmykString(p), object: (c, p) => c.toCmyk(p) },
  lab: { string: (c, p) => c.toLabString(p), object: (c, p) => c.toLab(p) },
  lch: { string: (c, p) => c.toLchString(p), object: (c, p) => c.toLch(p) },
  oklab: { string: (c, p) => c.toOklabString(p), object: (c, p) => c.toOklab(p) },
  oklch: { string: (c, p) => c.toOklchString(p), object: (c, p) => c.toOklch(p) },
  okhsl: { string: (c, p) => c.toOkhslString(p), object: (c, p) => c.toOkhsl(p) },
  okhsv: { string: (c, p) => c.toOkhsvString(p), object: (c, p) => c.toOkhsv(p) },
  p3: { string: (c, p) => c.toP3String(p), object: (c, p) => c.toP3(p) },
  rec2020: { string: (c, p) => c.toRec2020String(p), object: (c, p) => c.toRec2020(p) },
  a98: { string: (c, p) => c.toA98String(p), object: (c, p) => c.toA98(p) },
  prophoto: { string: (c, p) => c.toProphotoString(p), object: (c, p) => c.toProphoto(p) },
  'srgb-linear': { string: (c, p) => c.toSrgbLinearString(p), object: (c, p) => c.toSrgbLinear(p) },
  xyz: { string: (c, p) => c.toXyzString(p), object: (c, p) => c.toXyz(p) },
  'xyz-d65': { string: (c, p) => c.toXyzD65String(p), object: (c, p) => c.toXyzD65(p) },
};

type Gamut = { has: (c: Colordx) => boolean; map: (c: Colordx) => Colordx };

export const GAMUTS: Record<string, Gamut> = {
  srgb: { has: inGamutSrgb, map: (c) => Colordx.toGamutSrgb(c) },
  p3: { has: inGamutP3, map: (c) => Colordx.toGamutP3(c) },
  rec2020: { has: inGamutRec2020, map: (c) => Colordx.toGamutRec2020(c) },
  a98: { has: inGamutA98, map: (c) => Colordx.toGamutA98(c) },
  prophoto: { has: inGamutProphoto, map: (c) => Colordx.toGamutProphoto(c) },
};

export { Colordx, average, colordx, getFormat, inGamutSrgb, nearest, random };
