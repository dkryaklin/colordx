import Color from 'colorjs.io';
import { build } from 'esbuild';
import { describe, expect, it } from 'vitest';
import * as fn from '../src/fn.js';
import * as core from '../src/index.js';
import { Colordx, colordx, extend, inGamutSrgb } from '../src/index.js';
import a98rgb, { inGamutA98 } from '../src/plugins/a98rgb.js';
import lab from '../src/plugins/lab.js';
import names from '../src/plugins/names.js';
import p3, { inGamutP3 } from '../src/plugins/p3.js';
import prophoto, { inGamutProphoto } from '../src/plugins/prophoto.js';
import rec2020, { inGamutRec2020 } from '../src/plugins/rec2020.js';
import type { AnyColor, RgbColor } from '../src/types.js';

const LabColordx = class extends Colordx {};
lab(LabColordx, [], []);
const GamutColordx = class extends Colordx {};
for (const plugin of [p3, rec2020, a98rgb, prophoto]) plugin(GamutColordx, [], []);

const INPUTS = [
  '#f00',
  '#ff000080',
  'rgb(10 20 30 / 0.5)',
  'rgba(10, 20, 30, 0.5)',
  'color(srgb 1 0.5 0)',
  'hsl(120 50% 50%)',
  'oklch(0.7 0.35 140)',
  'oklab(0.5 0.1 0.1 / 30%)',
  'transparent',
  { r: 1, g: 2, b: 3, a: 0.5 },
  { h: 10, s: 20, l: 30 },
  { l: 0.5, a: 0.1, b: 0.1 },
  { l: 0.6, c: 0.1, h: 30, alpha: 0.1 + 0.2 },
] as const;

describe('@colordx/core/fn', () => {
  it.each(INPUTS)('parse(%j) returns what colordx() stores', (input) => {
    expect(fn.parse(input)).toEqual(colordx(input)._rawRgb());
  });

  it('parse returns null for anything that is not a color', () => {
    for (const bad of ['nope', '', 'ff0000', 42, null, undefined, [], {}, { r: 1 }]) {
      expect(fn.parse(bad as never)).toBeNull();
    }
  });

  it('parse rounds alpha to 3 decimals and returns a fresh object', () => {
    expect(fn.parse({ l: 0.6, c: 0.1, h: 30, alpha: 0.1 + 0.2 })!.alpha).toBe(0.3);
    expect(fn.parse('oklab(0.5 0 0 / 0.123456)')!.alpha).toBe(0.123);
    const a = fn.parse('transparent')!;
    a.r = 99;
    expect(fn.parse('transparent')).toEqual({ r: 0, g: 0, b: 0, alpha: 0 });
  });

  it('parse keeps wide-gamut channels unclamped', () => {
    const rgb = fn.parse('oklch(0.7 0.35 140)')!;
    expect(Math.min(rgb.r, rgb.g, rgb.b)).toBeLessThan(0);
    expect(fn.rgbToHex(rgb)).toBe(colordx('oklch(0.7 0.35 140)').toHex());
  });

  it('parse sees parsers registered through extend()', () => {
    extend([names]);
    expect(fn.parse('rebeccapurple')).toEqual({ r: 102, g: 51, b: 153, alpha: 1 });
  });

  it('formats hex', () => {
    expect(fn.rgbToHex({ r: 255, g: 0, b: 0, alpha: 1 })).toBe('#ff0000');
    expect(fn.rgbToHex({ r: 255, g: 0, b: 0, alpha: 0.5 })).toBe('#ff000080');
    expect(fn.rgbToHex8({ r: 255, g: 0, b: 0, alpha: 1 })).toBe('#ff0000ff');
  });

  it('converters agree with the class', () => {
    const rgb = fn.parseHex('#3b82f6')!;
    const c = colordx('#3b82f6');
    expect(fn.rgbToHsl(rgb)).toEqual(c.toHsl());
    expect(fn.rgbToHex(fn.hslToRgb(fn.rgbToHsl(rgb)))).toBe('#3b82f6');
    expect(fn.rgbToHex(fn.hsvToRgb(fn.rgbToHsv(rgb)))).toBe('#3b82f6');
    expect(fn.rgbToHex(fn.hwbToRgb(fn.rgbToHwb(rgb)))).toBe('#3b82f6');
    expect(fn.rgbToHex(fn.oklabToRgb(fn.rgbToOklab(rgb)))).toBe('#3b82f6');
    expect(fn.rgbToHex(fn.oklchToRgb(fn.rgbToOklch(rgb)))).toBe('#3b82f6');
    expect(fn.rgbToOklch(rgb).l).toBeCloseTo(c.toOklch().l, 5);
  });

  it('color-space converters keep channels and alpha unrounded', () => {
    const rgb = { r: 12.3456789, g: 45.6789123, b: 200.123456, alpha: 0.123456 };
    const back = [
      fn.cmykToRgb(fn.rgbToCmyk(rgb)),
      fn.labToRgb(fn.rgbToLab(rgb)),
      fn.lchToRgb(fn.rgbToLch(rgb)),
      fn.xyzD50ToRgb(fn.rgbToXyzD50(rgb)),
      fn.xyzD65ToRgb(fn.rgbToXyzD65(rgb)),
      fn.srgbLinearToRgb(fn.rgbToSrgbLinear(rgb)),
      fn.p3ToRgb(fn.rgbToP3(rgb)),
      fn.a98ToRgb(fn.rgbToA98(rgb)),
      fn.prophotoToRgb(fn.rgbToProphoto(rgb)),
      fn.rec2020ToRgb(fn.rgbToRec2020(rgb)),
    ];
    for (const b of back) {
      expect(b.r).toBeCloseTo(rgb.r, 8);
      expect(b.g).toBeCloseTo(rgb.g, 8);
      expect(b.b).toBeCloseTo(rgb.b, 8);
      expect(b.alpha).toBe(rgb.alpha);
    }
  });

  it('color-space converters round-trip wide-gamut colors', () => {
    const rgb = fn.parse('oklch(0.7 0.35 140)')!;
    const roundTrips = [
      fn.labToRgb(fn.rgbToLab(rgb)),
      fn.lchToRgb(fn.rgbToLch(rgb)),
      fn.xyzD50ToRgb(fn.rgbToXyzD50(rgb)),
      fn.xyzD65ToRgb(fn.rgbToXyzD65(rgb)),
      fn.srgbLinearToRgb(fn.rgbToSrgbLinear(rgb)),
      fn.p3ToRgb(fn.rgbToP3(rgb)),
      fn.a98ToRgb(fn.rgbToA98(rgb)),
      fn.prophotoToRgb(fn.rgbToProphoto(rgb)),
      fn.rec2020ToRgb(fn.rgbToRec2020(rgb)),
    ];
    for (const back of roundTrips) {
      expect(back.r).toBeCloseTo(rgb.r, 8);
      expect(back.g).toBeCloseTo(rgb.g, 8);
      expect(back.b).toBeCloseTo(rgb.b, 8);
    }
  });

  it('xyz converters use the white point they are named for', () => {
    const white = { r: 255, g: 255, b: 255, alpha: 1 };
    expect(fn.rgbToXyzD50(white).x).toBeCloseTo(96.43, 2);
    expect(fn.rgbToXyzD65(white).x).toBeCloseTo(95.05, 2);
  });

  it('cmyk clamps to sRGB in both directions', () => {
    const green = fn.parseP3String('color(display-p3 0 1 0)')!;
    expect(fn.rgbToCmyk({ ...green, alpha: 2 })).toEqual({ c: 100, m: 0, y: 100, k: 0, alpha: 1 });
    expect(fn.cmykToRgb({ c: 150, m: -20, y: 30, k: 0, alpha: 2 })).toEqual(
      fn.cmykToRgb({ c: 100, m: 0, y: 30, k: 0, alpha: 1 })
    );
    expect(fn.rgbToCmyk({ r: 300, g: 0, b: 0, alpha: -1 })).toEqual({ c: 0, m: 100, y: 100, k: 0, alpha: 0 });
    expect(fn.rgbToCmyk({ r: 0, g: -20, b: 300, alpha: 1 })).toEqual(fn.rgbToCmyk({ r: 0, g: 0, b: 255, alpha: 1 }));
  });

  it('converters return a new object on every call', () => {
    const red = fn.rgbToHsl({ r: 255, g: 0, b: 0, alpha: 1 });
    const blue = fn.rgbToHsl({ r: 0, g: 0, b: 255, alpha: 1 });
    expect(red).not.toBe(blue);
    expect(red.h).toBe(0);
    const redV = fn.rgbToHsv({ r: 255, g: 0, b: 0, alpha: 1 });
    fn.rgbToHsv({ r: 0, g: 0, b: 255, alpha: 1 });
    expect(redV.h).toBe(0);
  });

  it('single-format parsers accept their format and reject the rest', () => {
    const cases: [fn.ColorParser, unknown, string][] = [
      [fn.parseHex, '#0f0', '#00ff00'],
      [fn.parseRgbString, 'rgb(0 255 0)', '#00ff00'],
      [fn.parseRgbObject, { r: 0, g: 255, b: 0 }, '#00ff00'],
      [fn.parseSrgbColorString, 'color(srgb 0 1 0)', '#00ff00'],
      [fn.parseHslString, 'hsl(120 100% 50%)', '#00ff00'],
      [fn.parseHslObject, { h: 120, s: 100, l: 50 }, '#00ff00'],
      [fn.parseHsvString, 'hsv(120 100% 100%)', '#00ff00'],
      [fn.parseHsvObject, { h: 120, s: 100, v: 100 }, '#00ff00'],
      [fn.parseHwbString, 'hwb(120 0% 0%)', '#00ff00'],
      [fn.parseHwbObject, { h: 120, w: 0, b: 0 }, '#00ff00'],
      [fn.parseOklabString, 'oklab(1 0 0)', '#ffffff'],
      [fn.parseOklabObject, { l: 1, a: 0, b: 0 }, '#ffffff'],
      [fn.parseOklchString, 'oklch(1 0 0)', '#ffffff'],
      [fn.parseOklchObject, { l: 1, c: 0, h: 0 }, '#ffffff'],
      [fn.parseNameString, 'Lime', '#00ff00'],
      [fn.parseLabString, 'lab(100 0 0)', '#ffffff'],
      [fn.parseLabObject, { l: 100, a: 0, b: 0, colorSpace: 'lab' }, '#ffffff'],
      [fn.parseLchString, 'lch(100 0 0)', '#ffffff'],
      [fn.parseLchObject, { l: 100, c: 0, h: 0, colorSpace: 'lch' }, '#ffffff'],
      [fn.parseXyzD65String, 'color(xyz-d65 0.9505 1 1.089)', '#ffffff'],
      [fn.parseXyzD65Object, { x: 95.047, y: 100, z: 108.883, colorSpace: 'xyz-d65' }, '#ffffff'],
      [fn.parseXyzD50String, 'color(xyz-d50 0.9642 1 0.8251)', '#ffffff'],
      [fn.parseXyzD50Object, { x: 96.422, y: 100, z: 82.521 }, '#ffffff'],
      [fn.parseCmykString, 'device-cmyk(1 0 1 0)', '#00ff00'],
      [fn.parseCmykObject, { c: 100, m: 0, y: 100, k: 0 }, '#00ff00'],
      [fn.parseSrgbLinearString, 'color(srgb-linear 0 1 0)', '#00ff00'],
      [fn.parseSrgbLinearObject, { r: 0, g: 1, b: 0, colorSpace: 'srgb-linear' }, '#00ff00'],
      [fn.parseP3String, 'color(display-p3 1 1 1)', '#ffffff'],
      [fn.parseP3Object, { r: 1, g: 1, b: 1, colorSpace: 'display-p3' }, '#ffffff'],
      [fn.parseA98String, 'color(a98-rgb 1 1 1)', '#ffffff'],
      [fn.parseA98Object, { r: 1, g: 1, b: 1, colorSpace: 'a98-rgb' }, '#ffffff'],
      [fn.parseProphotoString, 'color(prophoto-rgb 1 1 1)', '#ffffff'],
      [fn.parseProphotoObject, { r: 1, g: 1, b: 1, colorSpace: 'prophoto-rgb' }, '#ffffff'],
      [fn.parseRec2020String, 'color(rec2020 1 1 1)', '#ffffff'],
      [fn.parseRec2020Object, { r: 1, g: 1, b: 1, colorSpace: 'rec2020' }, '#ffffff'],
    ];
    for (const [parser, input, hex] of cases) {
      expect(fn.rgbToHex(parser(input)!)).toBe(hex);
      expect(parser('not a color')).toBeNull();
      expect(parser({ x: 1 })).toBeNull();
      expect(parser(null)).toBeNull();
    }
  });

  it('parsers compose into a custom parse', () => {
    const parsers = [fn.parseHex, fn.parseRgbObject, fn.parseHsvObject, fn.parseNameString];
    const parse = (input: unknown) => {
      for (const p of parsers) {
        const rgb = p(input);
        if (rgb) return rgb;
      }
      return null;
    };
    expect(parse('#f00')).toEqual({ r: 255, g: 0, b: 0, alpha: 1 });
    expect(parse('red')).toEqual({ r: 255, g: 0, b: 0, alpha: 1 });
    expect(parse({ h: 0, s: 100, v: 100, a: 0.5 })).toEqual({ r: 255, g: 0, b: 0, alpha: 0.5 });
    expect(parse('oklch(0.5 0.1 30)')).toBeNull();
  });

  it('deltaE2000 matches delta() by default and Color.js on D50 Lab, weights included', () => {
    const hexes = ['#ef4444', '#10b981', '#3b82f6', '#2563eb', '#f8fafc', '#0000ff', '#000000', '#ffffff'];
    const weights = { kL: 2, kC: 1.5, kH: 0.5 };
    for (const a of hexes) {
      for (const b of hexes) {
        const [x, y] = [fn.parseHex(a)!, fn.parseHex(b)!];
        expect(fn.deltaE2000(x, y) / 100).toBeCloseTo(new LabColordx(a).delta(b, 12), 10);
        expect(fn.deltaE2000(x, y, { white: 'd50' })).toBeCloseTo(new Color(a).deltaE2000(b), 2);
        expect(fn.deltaE2000(x, y, { ...weights, white: 'd50' })).toBeCloseTo(new Color(a).deltaE2000(b, weights), 2);
      }
    }
    // @ts-expect-error unknown white point
    expect(() => fn.deltaE2000(fn.parseHex('#000')!, fn.parseHex('#fff')!, { white: 'a' })).toThrow(
      new RangeError(`deltaE2000: white must be 'd65' or 'd50', got "a"`)
    );
    // @ts-expect-error misspelled option
    expect(() => fn.deltaE2000(fn.parseHex('#000')!, fn.parseHex('#fff')!, { kl: 2 })).toThrow(
      'deltaE2000: unknown option "kl"'
    );
    // @ts-expect-error a weight instead of options
    expect(() => fn.deltaE2000(fn.parseHex('#000')!, fn.parseHex('#fff')!, 2)).toThrow('options must be an object');
  });

  it.each([
    ['rgbToGamutSrgb', fn.rgbToSrgbLinear],
    ['rgbToGamutP3', fn.rgbToP3],
    ['rgbToGamutRec2020', fn.rgbToRec2020],
    ['rgbToGamutA98', fn.rgbToA98],
    ['rgbToGamutProphoto', fn.rgbToProphoto],
  ] as const)('%s fits a color into its gamut, unrounded, and returns one that fits as is', (name, toSpace) => {
    for (const css of ['oklch(0.7 0.45 140)', 'oklch(0.5 0.4 180)', 'oklch(0.6 0.45 30)']) {
      const rgb = { ...fn.parse(css)!, alpha: 0.123456789 };
      const before = { ...rgb };
      const mapped = fn[name](rgb);
      expect(rgb).toEqual(before);
      expect(mapped).not.toBe(rgb);
      expect(mapped.alpha).toBe(rgb.alpha);
      expect([mapped.r, mapped.g, mapped.b].some((v) => !Number.isInteger(v))).toBe(true);
      const { r, g, b } = toSpace(mapped);
      for (const v of [r, g, b]) {
        expect(v).toBeGreaterThan(-1e-6);
        expect(v).toBeLessThan(1 + 1e-6);
      }
      expect(fn.rgbToOklch(mapped).l).toBeCloseTo(fn.rgbToOklch(rgb).l, 1);
    }
    // Outside sRGB and inside the four wider gamuts; sRGB's own case is plain red.
    const fits = fn.parse(name === 'rgbToGamutSrgb' ? '#f00' : 'oklch(0.7 0.2 150)')!;
    expect(fn[name](fits)).toBe(fits);
  });

  it.each([
    ['rgbInGamutSrgb', 'rgbToGamutSrgb', fn.rgbToSrgbLinear],
    ['rgbInGamutP3', 'rgbToGamutP3', fn.rgbToP3],
    ['rgbInGamutRec2020', 'rgbToGamutRec2020', fn.rgbToRec2020],
    ['rgbInGamutA98', 'rgbToGamutA98', fn.rgbToA98],
    ['rgbInGamutProphoto', 'rgbToGamutProphoto', fn.rgbToProphoto],
  ] as const)('%s says whether every channel fits, and %s makes it true', (inGamut, toGamut, toSpace) => {
    const seen = new Set<boolean>();
    for (let l = 0.05; l < 1; l += 0.1) {
      for (let c = 0; c <= 0.5; c += 0.05) {
        for (let h = 0; h < 360; h += 15) {
          const rgb = fn.parseOklchObject({ l, c, h })!;
          const { r, g, b } = toSpace(rgb);
          const [lo, hi] = [Math.min(r, g, b), Math.max(r, g, b)];
          const fits = fn[inGamut](rgb);
          seen.add(fits);
          if (lo >= 0 && hi <= 1) expect(fits).toBe(true);
          // The 5e-4 tolerance is in linear light, up to 0.042 once gamma-encoded.
          if (lo < -0.05 || hi > 1.05) expect(fits).toBe(false);
          expect(fn[inGamut](fn[toGamut](rgb))).toBe(true);
        }
      }
    }
    expect(seen.size).toBe(2);
  });

  it('rgbToLch and rgbToOklch keep the hue below 360 when a red-side color lands just under 0', () => {
    for (let l = 10; l < 100; l += 2) {
      for (let c = 2; c <= 100; c += 2) {
        expect(fn.rgbToLch(fn.lchToRgb({ l, c, h: 0, alpha: 1, colorSpace: 'lch' })).h).toBeLessThan(360);
        expect(fn.rgbToOklch(fn.oklchToRgb({ l: l / 100, c: c / 1000, h: 0, alpha: 1 })).h).toBeLessThan(360);
      }
    }
  });

  it('rgbToLch gives a gray a hue of 0', () => {
    expect(fn.rgbToLch({ r: 128, g: 128, b: 128, alpha: 1 }).h).toBe(0);
  });

  it('the rgb gamut functions read channels as they are, while the root ones read an rgb object as sRGB', () => {
    const rgb = { r: 300, g: 0, b: 0, alpha: 1 };
    expect(fn.rgbInGamutSrgb(rgb)).toBe(false);
    expect(inGamutSrgb(rgb)).toBe(true);
    expect(fn.rgbInGamutSrgb({ ...rgb, r: 255.05 })).toBe(true); // within the tolerance
    expect(fn.rgbInGamutSrgb({ ...rgb, r: 256 })).toBe(false);
    expect(fn.rgbToHex(fn.rgbToGamutSrgb(rgb))).not.toBe('#ff0000');
    expect(fn.rgbToGamutSrgb({ ...rgb, r: 0, g: 256 }).g).toBeLessThan(255.5);
    expect(Colordx.toGamutSrgb(rgb).toHex()).toBe('#ff0000');
    const denormal = { r: 0, g: -5e-324, b: 127.5, alpha: 1 };
    expect(fn.rgbToGamutSrgb(denormal)).toBe(denormal);
    // Only a lightness within 1e-7 of an end maps to white or black.
    const atLightness = (l: number) => fn.oklchToGamutSrgb({ l, c: 0.3, h: 90, alpha: 1 });
    expect(atLightness(1 - 1e-6).b).toBeLessThan(250);
    expect(atLightness(1 - 1e-8).b).toBeCloseTo(255, 9);
    expect(atLightness(1e-6).g).toBeGreaterThan(0);
    expect(atLightness(1e-8).g).toBe(0);
  });

  it.each([
    ['Srgb', inGamutSrgb, Colordx],
    ['P3', inGamutP3, GamutColordx],
    ['Rec2020', inGamutRec2020, GamutColordx],
    ['A98', inGamutA98, GamutColordx],
    ['Prophoto', inGamutProphoto, GamutColordx],
  ] as const)('the rgb, oklab and oklch %s gamut functions agree with the class', (space, inGamut, Class) => {
    const mapped = (color: AnyColor) => rounded(Class[`toGamut${space}`](color)._rawRgb());
    // `Colordx.toGamutSrgb` also reads a channel within half a byte of 0 or 255 as that end.
    const rounded = ({ r, g, b, alpha }: RgbColor) =>
      [r, g, b].map((n) => (space === 'Srgb' ? Math.round(n) : Number(n.toFixed(6)) + 0)).concat(alpha);
    const seen = new Set<boolean>();
    for (const c of [0, 0.05, 0.1, 0.2, 0.3, 0.5, 10, 1000]) {
      for (let l = 0; l <= 1; l += 0.125) {
        for (let h = 0; h < 360; h += 30) {
          const rad = (h * Math.PI) / 180;
          const oklch = Object.freeze({ l, c, h, alpha: 0.5 });
          const oklab = Object.freeze({ l, a: c * Math.cos(rad), b: c * Math.sin(rad), alpha: 0.5 });
          const fits = inGamut(oklch);
          seen.add(fits);
          expect(fn[`oklchInGamut${space}`](oklch)).toBe(fits);
          expect(fn[`oklabInGamut${space}`](oklab)).toBe(fits);
          expect(rounded(fn[`oklchToGamut${space}`](oklch))).toEqual(mapped(oklch));
          expect(rounded(fn[`oklabToGamut${space}`](oklab))).toEqual(mapped(oklch));
          for (const css of [`oklch(${l} ${c} ${h} / 0.5)`, `oklab(${l} ${oklab.a} ${oklab.b} / 0.5)`]) {
            expect(rounded(fn[`oklabToGamut${space}`](fn.parseToOklab(css)!))).toEqual(mapped(css));
          }
          if (c > 0.5) continue; // RGB loses digits at 10, and at 1000 its bounded channels lose the color
          const rgb = fn.parseOklchObject(oklch)!;
          expect(fn[`rgbInGamut${space}`](rgb)).toBe(fits);
          expect(rounded(fn[`rgbToGamut${space}`](rgb))).toEqual(mapped(oklch));
        }
      }
    }
    expect(seen.size).toBe(2);
  });

  it('parseToOklab reads every format parse does, and keeps an OKLab or OKLCh color as written', () => {
    for (const input of INPUTS) {
      const { l, a, b, alpha } = fn.parseToOklab(input)!;
      const expected = fn.rgbToOklab(fn.parse(input)!);
      expect(l).toBeCloseTo(expected.l, 6);
      expect(a).toBeCloseTo(expected.a, 6);
      expect(b).toBeCloseTo(expected.b, 6);
      expect(alpha).toBeCloseTo(expected.alpha, 3);
    }
    expect(fn.parseToOklab('color(srgb 1 0 0 / 0.123456789)')!.alpha).toBe(0.123456789);
    const oklab = { l: 0.7, a: -0.1, b: 0.2, alpha: 0.123456789 };
    expect(fn.parseToOklab('oklab(70% -0.1 0.2 / 0.123456789)')).toEqual(oklab);
    expect(fn.parseToOklab(oklab)).toEqual(oklab);
    for (const input of [
      'oklch(0.9 1000 90 / 0.5)',
      'OKLCH(0.9 1000 90 / 0.5)',
      '\toklch(0.9 1000 90 / 0.5)',
      ' oklch(0.9 1000 90 / 0.5)',
      '\noklch(0.9 1000 90 / 0.5)',
      { l: 0.9, c: 1000, h: 90, alpha: 0.5 },
    ]) {
      const { l, a, b, alpha } = fn.parseToOklab(input)!;
      expect([l, b, alpha]).toEqual([0.9, 1000, 0.5]);
      expect(a).toBeCloseTo(0, 9);
    }
    expect(fn.parseToOklab({ l: 0, c: 1000, h: 90 })!.b).toBe(1000);
    for (const invalid of ['', 'nope', 'oklch(0.9 1000)', null, 7]) {
      expect(fn.parseToOklab(invalid as AnyColor)).toBeNull();
    }
  });

  // Stryker's instrumentation has side effects, so nothing tree-shakes under it.
  it.skipIf(process.env.STRYKER_MUTATOR_WORKER)('only a parser bundles a parser', async () => {
    const names = Object.keys(fn).filter((name) => !name.startsWith('parse'));
    const contents = (name: string) => `export { ${name} } from './src/fn.js';`;
    const bundles = await Promise.all(
      names.map((name) =>
        build({
          stdin: { contents: contents(name), resolveDir: `${import.meta.dirname}/..` },
          bundle: true,
          format: 'esm',
          write: false,
        })
      )
    );
    const withParser = names.filter((_, i) => /\bparse\w+ = /.test(bundles[i]!.outputFiles[0]!.text));
    expect(withParser).toEqual([]);
  });

  it('exposes the CSS names table', () => {
    expect(fn.NAMES.rebeccapurple).toBe('#663399');
  });
});

it('the root OKLab functions write into a buffer', () => {
  const out = [0, 0, 0];
  core.oklabToLinearInto(out, 0.7, 0.2, 0.1);
  expect(out).toEqual(core.oklabToLinear(0.7, 0.2, 0.1));
  core.linearSrgbToOklabInto(out, 0.7, 0.2, 0.1);
  expect(out).toEqual(core.linearSrgbToOklab(0.7, 0.2, 0.1));
});

describe('fn — raw OKLab / OKLCh objects of white parse back', () => {
  // White converts to L = 1.0000000000000002; the "L > 1 is an unbranded CIE value" guard must not
  // reject float noise.
  const white = { r: 255, g: 255, b: 255, alpha: 1 };
  it('rgbToOklab → parseOklabObject', () => expect(fn.parseOklabObject(fn.rgbToOklab(white))).not.toBeNull());
  it('rgbToOklch → parseOklchObject', () => expect(fn.parseOklchObject(fn.rgbToOklch(white))).not.toBeNull());
  it('a CIE-sized L is still rejected', () => expect(fn.parseOklabObject({ l: 50, a: 10, b: 10 })).toBeNull());
});
