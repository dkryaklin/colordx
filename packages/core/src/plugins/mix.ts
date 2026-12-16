import { linearSrgbToOklabInto, oklabToLinearInto } from '../colorModels/oklab.js';
import { OKLCH_ACHROMATIC } from '../colorModels/oklch.js';
import type { Colordx, Plugin } from '../colordx.js';
import { Colordx as ColordxClass } from '../colordx.js';
import { clamp, invalidColorError, mixWeight, normalizeHue, round } from '../helpers.js';
import { A, mixIn, spaces } from '../interp.js';
import type { HueMethod, ResolvedMix, SpaceAdapter } from '../interp.js';
import { byteToLinear } from '../transfer.js';
import type { AnyColor, RgbColor } from '../types.js';

export type { HueMethod };

/** Interpolation spaces. `lab` and `lch` need their plugins; `rgb` is an alias of `srgb`. */
export type MixSpace = 'srgb' | 'rgb' | 'srgb-linear' | 'oklab' | 'oklch' | 'lab' | 'lch';

export interface MixOptions {
  space?: MixSpace | undefined;
  hue?: HueMethod | undefined;
}

const DEG = Math.PI / 180;
const LIN = new Float64Array(3);

const fromLinear = (cls: typeof Colordx, out: Float64Array, alpha: number): Colordx =>
  cls._makeFromLinearSrgb(out[0]!, out[1]!, out[2]!, alpha, false);

const toOklab = (out: Float64Array, { r, g, b }: RgbColor): void =>
  linearSrgbToOklabInto(out, byteToLinear(r), byteToLinear(g), byteToLinear(b));

const CORE: Record<string, SpaceAdapter> = {
  srgb: {
    polar: 0,
    rgb: true,
    to: (out, { r, g, b }) => {
      out[0] = r;
      out[1] = g;
      out[2] = b;
    },
    from: (cls, r, g, b, alpha) => cls._makeFromStoredRgb({ r, g, b, alpha }),
  },
  'srgb-linear': {
    polar: 0,
    to: (out, { r, g, b }) => {
      out[0] = byteToLinear(r);
      out[1] = byteToLinear(g);
      out[2] = byteToLinear(b);
    },
    from: (cls, r, g, b, alpha) => cls._makeFromLinearSrgb(r, g, b, alpha, false),
  },
  oklab: {
    polar: 0,
    to: toOklab,
    from: (cls, l, a, b, alpha) => {
      oklabToLinearInto(LIN, l, a, b);
      return fromLinear(cls, LIN, alpha);
    },
  },
  oklch: {
    polar: OKLCH_ACHROMATIC,
    to: (out, rgb) => {
      toOklab(out, rgb);
      const a = out[1]!,
        b = out[2]!;
      const c = Math.sqrt(a * a + b * b);
      out[1] = c;
      out[2] = c < OKLCH_ACHROMATIC ? 0 : normalizeHue((Math.atan2(b, a) * 180) / Math.PI);
    },
    from: (cls, l, c, h, alpha) => {
      oklabToLinearInto(LIN, l, c * Math.cos(h * DEG), c * Math.sin(h * DEG));
      return fromLinear(cls, LIN, alpha);
    },
  },
};
const SRGB = CORE.srgb!;
CORE.rgb = SRGB;

const own = (o: object, k: string): boolean => Object.prototype.hasOwnProperty.call(o, k);

const HUE_METHODS = { shorter: 1, longer: 1, increasing: 1, decreasing: 1 };

const byDefault = (space: SpaceAdapter): ResolvedMix => (space.m ??= { space, hue: 'shorter' });

const lookup = (method: string, name: string): SpaceAdapter => {
  const space = own(CORE, name) ? CORE[name] : own(spaces, name) ? spaces[name] : undefined;
  if (space) return space;
  if (name === 'lab' || name === 'lch') {
    throw new Error(`${method}: space "${name}" needs the ${name} plugin, add it with extend([${name}])`);
  }
  throw new RangeError(`${method}: unknown space "${String(name)}"`);
};

/** Validates mix options; throws on unknown spaces, missing plugins, bad hue methods or a hue method on a rectangular space. */
const resolveMix = (method: string, options: MixSpace | MixOptions | undefined): ResolvedMix => {
  if (options === undefined) return byDefault(SRGB);
  if (typeof options === 'string') return byDefault(lookup(method, options));
  if (options === null || typeof options !== 'object') {
    throw new TypeError(`${method}: options must be a space name or an object`);
  }
  for (const key in options) {
    if (key !== 'space' && key !== 'hue') throw new TypeError(`${method}: unknown option "${key}"`);
  }
  const name = options.space ?? 'srgb';
  const space = lookup(method, name);
  const hue = options.hue;
  if (hue === undefined) return byDefault(space);
  if (!own(HUE_METHODS, hue)) {
    throw new RangeError(`${method}: unknown hue method "${String(hue)}"`);
  }
  if (!space.polar) throw new RangeError(`${method}: hue method needs a polar space, got "${name}"`);
  return hue === 'shorter' ? byDefault(space) : { space, hue };
};

/** Weighted average of stored colors: premultiplied alpha, circular mean hue over the chromatic colors. */
const averageIn = (cls: typeof Colordx, s: SpaceAdapter, colors: RgbColor[], weights: ArrayLike<number>): Colordx => {
  let sumW = 0,
    sumA = 0,
    p0 = 0,
    p1 = 0,
    p2 = 0,
    u0 = 0,
    u1 = 0,
    u2 = 0,
    hx = 0,
    hy = 0;
  for (let i = 0; i < colors.length; i++) {
    const w = weights[i]!;
    if (w === 0) continue;
    const c = colors[i]!;
    s.to(A, c);
    const wa = w * c.alpha;
    sumW += w;
    sumA += wa;
    p0 += wa * A[0]!;
    p1 += wa * A[1]!;
    u0 += w * A[0]!;
    u1 += w * A[1]!;
    if (!s.polar) {
      p2 += wa * A[2]!;
      u2 += w * A[2]!;
    } else if (A[1]! >= s.polar) {
      hx += w * Math.cos(A[2]! * DEG);
      hy += w * Math.sin(A[2]! * DEG);
    }
  }
  const alpha = round(sumA / sumW, 3);
  const pre = sumA > 0;
  const d = pre ? sumA : sumW;
  const c2 = s.polar
    ? hx * hx + hy * hy < 1e-20 * sumW * sumW
      ? 0
      : normalizeHue(Math.atan2(hy, hx) / DEG)
    : (pre ? p2 : u2) / d;
  return s.from(cls, (pre ? p0 : u0) / d, (pre ? p1 : u1) / d, c2, alpha);
};

declare module '@colordx/core' {
  interface Colordx {
    mix(color: AnyColor | Colordx, ratio?: number, options?: MixSpace | MixOptions): Colordx;
    mixOklab(color: AnyColor | Colordx, ratio?: number): Colordx;
    mixOklch(color: AnyColor | Colordx, ratio?: number, options?: { hue?: HueMethod }): Colordx;
    tints(count?: number, options?: MixSpace | MixOptions): Colordx[];
    shades(count?: number, options?: MixSpace | MixOptions): Colordx[];
    tones(count?: number, options?: MixSpace | MixOptions): Colordx[];
    palette(count: number, target?: AnyColor | Colordx, options?: MixSpace | MixOptions): Colordx[];
  }
}

const other = (method: string, self: Colordx, input: AnyColor | Colordx): Colordx => {
  if (!self.isValid()) throw invalidColorError(method, self, true);
  const c = new ColordxClass(input);
  if (!c.isValid()) throw invalidColorError(method, input);
  return c;
};

const mixWith = (method: string, self: Colordx, input: AnyColor | Colordx, ratio: number, m: ResolvedMix): Colordx =>
  mixIn(ColordxClass, m, self._rawRgb(), other(method, self, input)._rawRgb(), clamp(ratio, 0, 1));

const scale = (
  method: string,
  self: Colordx,
  count: number,
  target: AnyColor | Colordx,
  options: MixSpace | MixOptions | undefined
): Colordx[] => {
  const m = resolveMix(method, options);
  const to = other(method, self, target)._rawRgb();
  if (count === Infinity) throw new RangeError(`${method}: count must be finite, got Infinity`);
  const n = Math.floor(count);
  if (!(n >= 1)) return [];
  if (n === 1) return [self];
  const from = self._rawRgb();
  return Array.from({ length: n }, (_, i) => mixIn(ColordxClass, m, from, to, i / (n - 1)));
};

const OKLAB = resolveMix('mixOklab', 'oklab');
const OKLCH = resolveMix('mixOklch', 'oklch');

const mix: Plugin = (Cls) => {
  Cls.prototype.mix = function (
    this: Colordx,
    color: AnyColor | Colordx,
    ratio = 0.5,
    options?: MixSpace | MixOptions
  ) {
    if (options !== undefined) return mixWith('mix', this, color, ratio, resolveMix('mix', options));
    const b = other('mix', this, color)._rawRgb();
    const a = this._rawRgb();
    const w = clamp(ratio, 0, 1);
    const k = mixWeight(a.alpha, b.alpha, w);
    const j = 1 - k;
    return Cls._makeFromStoredRgb({
      r: a.r * j + b.r * k,
      g: a.g * j + b.g * k,
      b: a.b * j + b.b * k,
      alpha: round(a.alpha * (1 - w) + b.alpha * w, 3),
    });
  };
  Cls.prototype.mixOklab = function (this: Colordx, color: AnyColor | Colordx, ratio = 0.5) {
    return mixWith('mixOklab', this, color, ratio, OKLAB);
  };
  Cls.prototype.mixOklch = function (
    this: Colordx,
    color: AnyColor | Colordx,
    ratio = 0.5,
    options?: { hue?: HueMethod }
  ) {
    const m = options?.hue == null ? OKLCH : resolveMix('mixOklch', { space: 'oklch', hue: options.hue });
    return mixWith('mixOklch', this, color, ratio, m);
  };
  Cls.prototype.tints = function (this: Colordx, count = 5, options?: MixSpace | MixOptions) {
    return scale('tints', this, count, '#ffffff', options);
  };
  Cls.prototype.shades = function (this: Colordx, count = 5, options?: MixSpace | MixOptions) {
    return scale('shades', this, count, '#000000', options);
  };
  Cls.prototype.tones = function (this: Colordx, count = 5, options?: MixSpace | MixOptions) {
    return scale('tones', this, count, '#808080', options);
  };
  Cls.prototype.palette = function (
    this: Colordx,
    count: number,
    target: AnyColor | Colordx = '#ffffff',
    options?: MixSpace | MixOptions
  ) {
    return scale('palette', this, count, target, options);
  };
};

export interface AverageOptions {
  space?: MixSpace | undefined;
  weights?: number[] | undefined;
}

/** Weighted average of colors in one space, like a many-color `color-mix()`. Hue is a circular mean over the chromatic colors. */
export const average = (colors: (AnyColor | Colordx)[], options: AverageOptions = {}): Colordx => {
  const { space } = resolveMix('average', { space: options.space });
  const n = colors.length;
  if (n === 0) throw new RangeError('average: colors must not be empty');
  const weights = options.weights;
  if (weights !== undefined) {
    if (weights.length !== n) throw new RangeError(`average: got ${weights.length} weights for ${n} colors`);
    let sum = 0;
    for (const w of weights) {
      if (typeof w !== 'number' || !(w >= 0) || w === Infinity) {
        throw new RangeError(`average: weights must be finite non-negative numbers, got ${String(w)}`);
      }
      sum += w;
    }
    if (sum === 0) throw new RangeError('average: weights must not all be zero');
    if (sum === Infinity) throw new RangeError('average: weights are too large');
  }
  const rgb = colors.map((c) => {
    const x = new ColordxClass(c);
    if (!x.isValid()) throw invalidColorError('average', c);
    return x._rawRgb();
  });
  return averageIn(ColordxClass, space, rgb, weights ?? new Float64Array(n).fill(1));
};

export default mix;
