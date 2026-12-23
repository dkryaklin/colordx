import { parseCmykObject, parseCmykString, rgbToCmyk } from '../colorModels/cmyk.js';
import type { Plugin } from '../colordx.js';
import { fixedNotation, round } from '../helpers.js';
import type { CmykColor, ColorParser } from '../types.js';

declare module '@colordx/core' {
  interface Colordx {
    toCmyk(precision?: number): CmykColor;
    toCmykString(precision?: number): string;
  }
}

const cmyk: Plugin = (ColordxClass, parsers, formatParsers) => {
  ColordxClass.prototype.toCmyk = function (precision = 2) {
    const { c, m, y, k, alpha } = rgbToCmyk(this._srgbRgb());
    return { c: round(c, precision), m: round(m, precision), y: round(y, precision), k: round(k, precision), alpha };
  };
  ColordxClass.prototype.toCmykString = function (precision = 2) {
    const { c, m, y, k, alpha } = this.toCmyk(precision);
    return fixedNotation(
      alpha < 1 ? `device-cmyk(${c}% ${m}% ${y}% ${k}% / ${alpha})` : `device-cmyk(${c}% ${m}% ${y}% ${k}%)`,
      precision
    );
  };
  (parseCmykObject as ColorParser).inputKind = 'object';
  (parseCmykString as ColorParser).inputKind = 'string';
  parsers.push(parseCmykObject, parseCmykString);
  formatParsers.push([parseCmykObject, 'cmyk'], [parseCmykString, 'cmyk']);
};

export default cmyk;
