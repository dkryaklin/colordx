import { lchToLinearSrgbInto } from '../channels.js';
import { parseLchObject, parseLchString, rgbToLchRaw } from '../colorModels/lch.js';
import type { Plugin } from '../colordx.js';
import { fixedNotation, round } from '../helpers.js';
import { spaces } from '../interp.js';
import type { SpaceAdapter } from '../interp.js';
import type { ColorParser, LchColor } from '../types.js';

declare module '@colordx/core' {
  interface Colordx {
    toLch(precision?: number): LchColor;
    toLchString(precision?: number): string;
  }
}

const LIN = new Float64Array(3);

const lchSpace: SpaceAdapter = {
  polar: 0.0015,
  to: (out, rgb) => {
    const { l, c, h } = rgbToLchRaw(rgb);
    out[0] = l;
    out[1] = c;
    out[2] = h;
  },
  from: (cls, l, c, h, alpha) => {
    lchToLinearSrgbInto(LIN, l, c, h);
    return cls._makeFromLinearSrgb(LIN[0]!, LIN[1]!, LIN[2]!, alpha, false);
  },
};

const lch: Plugin = (ColordxClass, parsers, formatParsers) => {
  spaces.lch = lchSpace;
  ColordxClass.prototype.toLch = function (precision = 2) {
    const { l, c, h, alpha } = rgbToLchRaw(this._rawRgb());
    const cR = round(c, precision);
    const hR = round(h, precision);
    return {
      l: round(l, precision),
      c: cR,
      h: c < 0.0015 || hR >= 360 ? 0 : hR,
      alpha,
      colorSpace: 'lch' as const,
    };
  };
  ColordxClass.prototype.toLchString = function (precision = 2) {
    const { l, c, h, alpha } = this.toLch(precision);
    const H = c === 0 || (h === 0 && rgbToLchRaw(this._rawRgb()).c < 0.0015) ? 'none' : h;
    return fixedNotation(alpha < 1 ? `lch(${l} ${c} ${H} / ${alpha})` : `lch(${l} ${c} ${H})`, precision);
  };
  (parseLchObject as ColorParser).inputKind = 'object';
  (parseLchString as ColorParser).inputKind = 'string';
  parsers.push(parseLchObject, parseLchString);
  formatParsers.push([parseLchObject, 'lch'], [parseLchString, 'lch']);
};

export default lch;
