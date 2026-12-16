import { labToLinearSrgbInto } from '../channels.js';
import { deltaE2000, parseLabObject, parseLabString, rgbToLab, rgbToLabD65 } from '../colorModels/lab.js';
import {
  parseXyzD50String,
  parseXyzD65Object,
  parseXyzD65String,
  parseXyzObject,
  rgbToXyz,
  rgbToXyzD65,
} from '../colorModels/xyz.js';
import type { Colordx, Plugin } from '../colordx.js';
import { clamp, fixedNotation, invalidColorError, precisionOf, round } from '../helpers.js';
import { mixIn, spaces } from '../interp.js';
import type { ResolvedMix, SpaceAdapter } from '../interp.js';
import type { AnyColor, ColorParser, LabColor, XyzColor, XyzD65Color } from '../types.js';

declare module '@colordx/core' {
  interface Colordx {
    toLab(precision?: number): LabColor;
    toLabString(precision?: number): string;
    toXyz(precision?: number): XyzColor;
    toXyzString(precision?: number): string;
    toXyzD65(precision?: number): XyzD65Color;
    toXyzD65String(precision?: number): string;
    mixLab(color: AnyColor | Colordx, ratio?: number): Colordx;
    delta(color?: AnyColor | Colordx, precision?: number | { precision?: number | undefined }): number;
  }
}

const LIN = new Float64Array(3);

const labSpace: SpaceAdapter = {
  polar: 0,
  to: (out, rgb) => {
    const { l, a, b } = rgbToLab(rgb);
    out[0] = l;
    out[1] = a;
    out[2] = b;
  },
  from: (cls, l, a, b, alpha) => {
    labToLinearSrgbInto(LIN, l, a, b);
    return cls._makeFromLinearSrgb(LIN[0]!, LIN[1]!, LIN[2]!, alpha, false);
  },
};

const LAB_MIX: ResolvedMix = { space: labSpace, hue: 'shorter' };

const lab: Plugin = (ColordxClass, parsers, formatParsers) => {
  spaces.lab = labSpace;
  ColordxClass.prototype.toLab = function (precision = 2) {
    const { l, a, b, alpha } = rgbToLab(this._rawRgb());
    return {
      l: round(l, precision),
      a: round(a, precision),
      b: round(b, precision),
      alpha,
      colorSpace: 'lab' as const,
    };
  };
  ColordxClass.prototype.toLabString = function (this: Colordx, precision = 2) {
    const { l, a, b, alpha } = this.toLab(precision);
    return fixedNotation(alpha < 1 ? `lab(${l} ${a} ${b} / ${alpha})` : `lab(${l} ${a} ${b})`, precision);
  };
  ColordxClass.prototype.toXyz = function (precision = 2) {
    const { x, y, z, alpha } = rgbToXyz(this._rawRgb());
    return { x: round(x, precision), y: round(y, precision), z: round(z, precision), alpha };
  };
  ColordxClass.prototype.toXyzString = function (this: Colordx, precision = 5) {
    const { x, y, z, alpha } = rgbToXyz(this._rawRgb());
    const cx = round(x / 100, precision),
      cy = round(y / 100, precision),
      cz = round(z / 100, precision);
    return fixedNotation(
      alpha < 1 ? `color(xyz-d50 ${cx} ${cy} ${cz} / ${alpha})` : `color(xyz-d50 ${cx} ${cy} ${cz})`,
      precision
    );
  };
  ColordxClass.prototype.toXyzD65 = function (precision = 2) {
    const { x, y, z, alpha } = rgbToXyzD65(this._rawRgb());
    return {
      x: round(x, precision),
      y: round(y, precision),
      z: round(z, precision),
      alpha,
      colorSpace: 'xyz-d65' as const,
    };
  };
  ColordxClass.prototype.toXyzD65String = function (this: Colordx, precision = 5) {
    const { x, y, z, alpha } = rgbToXyzD65(this._rawRgb());
    const cx = round(x / 100, precision),
      cy = round(y / 100, precision),
      cz = round(z / 100, precision);
    return fixedNotation(
      alpha < 1 ? `color(xyz-d65 ${cx} ${cy} ${cz} / ${alpha})` : `color(xyz-d65 ${cx} ${cy} ${cz})`,
      precision
    );
  };
  const pair = (method: string, self: Colordx, input: AnyColor | Colordx): Colordx => {
    if (!self.isValid()) throw invalidColorError(method, self, true);
    const other = new ColordxClass(input);
    if (!other.isValid()) throw invalidColorError(method, input);
    return other;
  };
  ColordxClass.prototype.mixLab = function (this: Colordx, color: AnyColor | Colordx, ratio = 0.5): Colordx {
    const other = pair('mixLab', this, color);
    return mixIn(ColordxClass, LAB_MIX, this._rawRgb(), other._rawRgb(), clamp(ratio, 0, 1));
  };
  ColordxClass.prototype.delta = function (
    color: AnyColor | Colordx = '#fff',
    precision?: number | { precision?: number | undefined }
  ) {
    const other = pair('delta', this, color);
    const p = precisionOf('delta', precision, 3);
    return round(deltaE2000(rgbToLabD65(this._rawRgb()), rgbToLabD65(other._rawRgb())) / 100, p);
  };
  (parseLabString as ColorParser).inputKind = 'string';
  (parseLabObject as ColorParser).inputKind = 'object';
  (parseXyzD65String as ColorParser).inputKind = 'string';
  (parseXyzD65Object as ColorParser).inputKind = 'object';
  (parseXyzD50String as ColorParser).inputKind = 'string';
  (parseXyzObject as ColorParser).inputKind = 'object';
  parsers.push(parseLabString, parseLabObject, parseXyzD65String, parseXyzD65Object, parseXyzD50String, parseXyzObject);
  formatParsers.push(
    [parseLabString, 'lab'],
    [parseLabObject, 'lab'],
    [parseXyzD65String, 'xyz-d65'],
    [parseXyzD65Object, 'xyz-d65'],
    [parseXyzD50String, 'xyz'],
    [parseXyzObject, 'xyz']
  );
};

export default lab;
