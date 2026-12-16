/**
 * README contract tests — every code example in the README is exercised here.
 * If a README example changes, this test must change too (and vice-versa).
 */
import { beforeAll, describe, expect, it } from 'vitest';
import {
  Colordx,
  colordx,
  extend,
  getFormat,
  hslToRgbChannels,
  hslToRgbChannelsInto,
  inGamutSrgb,
  labToLinearSrgb,
  lchToLinearSrgb,
  linearToRgbChannels,
  nearest,
  oklchToLinear,
  oklchToLinearAndSrgbInto,
  oklchToLinearInto,
  oklchToRgbChannels,
  oklchToRgbChannelsInto,
  rgbToHslChannels,
  rgbToHslChannelsInto,
  rgbToLinear,
} from '../src/index.js';
import a11y from '../src/plugins/a11y.js';
import a98rgb, { inGamutA98, oklchToA98Channels } from '../src/plugins/a98rgb.js';
import cmyk from '../src/plugins/cmyk.js';
import cvd from '../src/plugins/cvd.js';
import harmonies from '../src/plugins/harmonies.js';
import hsv, {
  hsvToRgbChannels,
  hsvToRgbChannelsInto,
  rgbToHsvChannels,
  rgbToHsvChannelsInto,
} from '../src/plugins/hsv.js';
import hwb from '../src/plugins/hwb.js';
import okhsl, { okhslToRgbChannelsInto } from '../src/plugins/okhsl.js';
import okhsv from '../src/plugins/okhsv.js';
import lab from '../src/plugins/lab.js';
import lch from '../src/plugins/lch.js';
import minify from '../src/plugins/minify.js';
import mix from '../src/plugins/mix.js';
import names from '../src/plugins/names.js';
import p3, {
  inGamutP3,
  linearToP3Channels,
  linearToP3ChannelsInto,
  oklchToP3Channels,
  oklchToP3ChannelsInto,
} from '../src/plugins/p3.js';
import prophoto, { inGamutProphoto, oklchToProphotoChannels } from '../src/plugins/prophoto.js';
import rec2020, {
  inGamutRec2020,
  linearToRec2020Channels,
  linearToRec2020ChannelsInto,
  oklchToRec2020Channels,
  oklchToRec2020ChannelsInto,
} from '../src/plugins/rec2020.js';
import srgbLinear from '../src/plugins/srgb-linear.js';
import tinycolor from '../src/tinycolor.js';

beforeAll(() => {
  extend([
    a11y,
    cmyk,
    cvd,
    harmonies,
    hsv,
    hwb,
    lab,
    lch,
    minify,
    okhsl,
    okhsv,
    mix,
    names,
    p3,
    rec2020,
    a98rgb,
    prophoto,
    srgbLinear,
  ]);
});

describe('README — Usage', () => {
  it('toOklch', () => {
    expect(colordx('#ff0000').toOklch()).toEqual({ l: 0.62796, c: 0.25768, h: 29.23388, alpha: 1 });
  });
  it('toOklchString', () => {
    expect(colordx('#ff0000').toOklchString()).toBe('oklch(0.62796 0.25768 29.23388)');
  });
  it('lighten then toHex', () => {
    expect(colordx('#ff0000').lighten(0.1).toHex()).toBe('#ff3333');
  });
  it('parse oklch string', () => {
    expect(colordx('oklch(0.5 0.2 240)').toHex()).toBe('#0069c7');
  });
});

describe('README — Parsing (core)', () => {
  it('hex 6-digit', () => expect(colordx('#ff0000').isValid()).toBe(true));
  it('hex 3-digit', () => expect(colordx('#f00').toHex()).toBe('#ff0000'));
  it('rgb string', () => expect(colordx('rgb(255, 0, 0)').toHex()).toBe('#ff0000'));
  it('rgba string', () => expect(colordx('rgba(255, 0, 0, 0.5)').alpha()).toBe(0.5));
  it('hsl string', () => expect(colordx('hsl(0, 100%, 50%)').toHex()).toBe('#ff0000'));
  it('oklab string', () => expect(colordx('oklab(0.6279 0.2249 0.1257)').isValid()).toBe(true));
  it('oklch string', () => expect(colordx('oklch(0.6279 0.2577 29.23)').isValid()).toBe(true));
  it('rgb object', () => expect(colordx({ r: 255, g: 0, b: 0, alpha: 1 }).toHex()).toBe('#ff0000'));
  it('hsl object', () => expect(colordx({ h: 0, s: 100, l: 50, alpha: 1 }).toHex()).toBe('#ff0000'));
  it('oklab object', () => expect(colordx({ l: 0.6279, a: 0.2249, b: 0.1257, alpha: 1 }).isValid()).toBe(true));
  it('oklch object', () => expect(colordx({ l: 0.6279, c: 0.2577, h: 29.23, alpha: 1 }).isValid()).toBe(true));
});

describe('README — Parsing (plugins)', () => {
  it('display-p3 string', () => expect(colordx('color(display-p3 0.9175 0.2003 0.1386)').isValid()).toBe(true));
  it('rec2020 string', () => expect(colordx('color(rec2020 0.82346 0.32843 0.18034)').isValid()).toBe(true));
  it('a98-rgb string', () => expect(colordx('color(a98-rgb 0.8586 0 0)').isValid()).toBe(true));
  it('prophoto-rgb string', () => expect(colordx('color(prophoto-rgb 0.70225 0.27572 0.10355)').isValid()).toBe(true));
  it('srgb-linear string', () => expect(colordx('color(srgb-linear 1 0 0)').isValid()).toBe(true));
  it('color(srgb) string', () => expect(colordx('color(srgb 1 0 0)').toHex()).toBe('#ff0000'));
  it('hwb string', () => expect(colordx('hwb(0 0% 0%)').toHex()).toBe('#ff0000'));
  it('hwb object', () => expect(colordx({ h: 0, w: 0, b: 0, alpha: 1 }).toHex()).toBe('#ff0000'));
  it('hsv object', () => expect(colordx({ h: 0, s: 100, v: 100, alpha: 1 }).toHex()).toBe('#ff0000'));
});

describe('README — Conversion', () => {
  it('toRgb', () => expect(colordx('#ff0000').toRgb()).toEqual({ r: 255, g: 0, b: 0, alpha: 1 }));
  it('toRgbString', () => expect(colordx('#ff0000').toRgbString()).toBe('rgb(255 0 0)'));
  it('toRgbString({ legacy: true }) opaque', () =>
    expect(colordx('#ff0000').toRgbString({ legacy: true })).toBe('rgb(255, 0, 0)'));
  it('toRgbString({ legacy: true }) alpha → rgba()', () =>
    expect(colordx({ r: 255, g: 0, b: 0, alpha: 0.5 }).toRgbString({ legacy: true })).toBe('rgba(255, 0, 0, 0.5)'));
  it('toHex', () => expect(colordx('#ff0000').toHex()).toBe('#ff0000'));
  it('toNumber', () => expect(colordx('#ff0000').toNumber()).toBe(16711680));
  it('toNumber32', () => expect(colordx('#ff0000').toNumber32()).toBe(4278190335));
  it('toHsl', () => expect(colordx('#ff0000').toHsl()).toEqual({ h: 0, s: 100, l: 50, alpha: 1 }));
  it('toHslString', () => expect(colordx('#ff0000').toHslString()).toBe('hsl(0 100% 50%)'));

  it('toHsl precision default (2)', () => {
    expect(colordx('#3d7a9f').toHsl()).toEqual({ h: 202.65, s: 44.55, l: 43.14, alpha: 1 });
  });
  it('toHsl precision 4', () => {
    expect(colordx('#3d7a9f').toHsl(4)).toEqual({ h: 202.6531, s: 44.5455, l: 43.1373, alpha: 1 });
  });
  it('toHsl precision 0 (integers)', () => {
    expect(colordx('#3d7a9f').toHsl(0)).toEqual({ h: 203, s: 45, l: 43, alpha: 1 });
  });
  it('toHslString default', () => {
    expect(colordx('#3d7a9f').toHslString()).toBe('hsl(202.65 44.55% 43.14%)');
  });
  it('toHslString precision 4', () => {
    expect(colordx('#3d7a9f').toHslString(4)).toBe('hsl(202.6531 44.5455% 43.1373%)');
  });

  it('toHwb', () => expect((colordx('#ff0000') as any).toHwb()).toEqual({ h: 0, w: 0, b: 0, alpha: 1 }));
  it('toHwbString', () => expect((colordx('#ff0000') as any).toHwbString()).toBe('hwb(0 0% 0%)'));

  it('toOklab', () => expect(colordx('#ff0000').toOklab()).toEqual({ l: 0.62796, a: 0.22486, b: 0.12585, alpha: 1 }));
  it('toOklabString', () => expect(colordx('#ff0000').toOklabString()).toBe('oklab(0.62796 0.22486 0.12585)'));
  it('toOklch', () => expect(colordx('#ff0000').toOklch()).toEqual({ l: 0.62796, c: 0.25768, h: 29.23388, alpha: 1 }));
  it('toOklchString', () => expect(colordx('#ff0000').toOklchString()).toBe('oklch(0.62796 0.25768 29.23388)'));
  it('toOklchString precision 2', () => expect(colordx('#ff0000').toOklchString(2)).toBe('oklch(0.63 0.26 29.23)'));

  it('toP3', () =>
    expect((colordx('#ff0000') as any).toP3()).toEqual({
      r: 0.9175,
      g: 0.2003,
      b: 0.1386,
      alpha: 1,
      colorSpace: 'display-p3',
    }));
  it('toP3String', () =>
    expect((colordx('#ff0000') as any).toP3String()).toBe('color(display-p3 0.9175 0.2003 0.1386)'));
});

describe('README — Getters', () => {
  it('isValid true', () => expect(colordx('#ff0000').isValid()).toBe(true));
  it('isValid false', () => expect(colordx('notacolor').isValid()).toBe(false));
  it('alpha getter', () => expect(colordx('rgba(255,0,0,0.5)').alpha()).toBe(0.5));
  it('hue getter', () => expect(colordx('#ff0000').hue()).toBe(0));
  it('lightness getter', () => expect(typeof colordx('#ff0000').lightness()).toBe('number'));
  it('chroma getter', () => expect(typeof colordx('#ff0000').chroma()).toBe('number'));
  it('brightness', () => expect(colordx('#ff0000').brightness()).toBeGreaterThan(0));
  it('isDark', () => expect(colordx('#000000').isDark()).toBe(true));
  it('isLight', () => expect(colordx('#ffffff').isLight()).toBe(true));
  it('isEqual', () => expect(colordx('#ff0000').isEqual('#f00')).toBe(true));
  it('luminance (a11y plugin)', () => expect(typeof (colordx('#ff0000') as any).luminance()).toBe('number'));
  it('contrast (a11y plugin)', () => expect(typeof (colordx('#ff0000') as any).contrast('#fff')).toBe('number'));
  it('mix (mix plugin)', () => expect((colordx('#ff0000') as any).mix('#0000ff', 0.5).isValid()).toBe(true));
  it('mixOklab (mix plugin)', () => expect((colordx('#ff0000') as any).mixOklab('#0000ff', 0.5).isValid()).toBe(true));
});

describe('README — getFormat', () => {
  it("hex → 'hex'", () => expect(getFormat('#ff0000')).toBe('hex'));
  it("rgb string → 'rgb'", () => expect(getFormat('rgb(255, 0, 0)')).toBe('rgb'));
  it("hsl string → 'hsl'", () => expect(getFormat('hsl(0, 100%, 50%)')).toBe('hsl'));
  it("oklch string → 'oklch'", () => expect(getFormat('oklch(0.5 0.2 240)')).toBe('oklch'));
  it("oklab string → 'oklab'", () => expect(getFormat('oklab(0.6279 0.2249 0.1257)')).toBe('oklab'));
  it("rgb object → 'rgb'", () => expect(getFormat({ r: 255, g: 0, b: 0, alpha: 1 })).toBe('rgb'));
  it("hsl object → 'hsl'", () => expect(getFormat({ h: 0, s: 100, l: 50, alpha: 1 })).toBe('hsl'));
  it('invalid → undefined', () => expect(getFormat('notacolor')).toBeUndefined());
});

describe('README — nearest', () => {
  it("nearest '#800' → '#f00'", () => expect(nearest('#800', ['#f00', '#ff0', '#00f'])).toBe('#f00'));
  it("nearest '#ffe' → '#ff0'", () => expect(nearest('#ffe', ['#f00', '#ff0', '#00f'])).toBe('#ff0'));
});

describe('README — oklchToRgbChannels / oklchToLinear', () => {
  it('oklchToRgbChannels(0.5, 0.2, 240) → unclamped [-0.29354, 0.41025, 0.78055]', () => {
    const [r, g, b] = oklchToRgbChannels(0.5, 0.2, 240);
    expect(r).toBeCloseTo(-0.29354, 5);
    expect(g).toBeCloseTo(0.41025, 5);
    expect(b).toBeCloseTo(0.78055, 5);
  });
  it('oklchToLinear returns array of 3 numbers', () => {
    const linear = oklchToLinear(0.5, 0.2, 240);
    expect(linear).toHaveLength(3);
  });
});

describe('README — rgbToLinear / linearToRgbChannels / labToLinearSrgb / lchToLinearSrgb', () => {
  it('rgbToLinear(1, 0, 0) → [1, 0, 0]', () => {
    const [lr, lg, lb] = rgbToLinear(1, 0, 0);
    expect(lr).toBeCloseTo(1, 6);
    expect(lg).toBeCloseTo(0, 6);
    expect(lb).toBeCloseTo(0, 6);
  });
  it('linearToRgbChannels(0.5, 0, 0) → [0.73536, 0, 0], the #bc0000 the srgb-linear plugin parses', () => {
    const [r, g, b] = linearToRgbChannels(0.5, 0, 0);
    expect(r).toBeCloseTo(0.73536, 5);
    expect(g).toBe(0);
    expect(b).toBe(0);
    expect(Math.round(r * 255)).toBe(0xbc);
  });
  it('labToLinearSrgb reconstructs red', () => {
    const [lr, lg, lb] = labToLinearSrgb(54.29, 80.8, 69.89);
    expect(lr).toBeCloseTo(1, 1);
    expect(lg).toBeCloseTo(0, 1);
    expect(lb).toBeCloseTo(0, 1);
  });
  it('lchToLinearSrgb reconstructs red', () => {
    const [lr, lg, lb] = lchToLinearSrgb(54.29, 106.84, 40.86);
    expect(lr).toBeCloseTo(1, 1);
    expect(lg).toBeCloseTo(0, 1);
    expect(lb).toBeCloseTo(0, 1);
  });
  it('rgbToLinear via toRgb() divided by 255', () => {
    const { r, g, b } = colordx('#ff0000').toRgb();
    const [lr, lg, lb] = rgbToLinear(r / 255, g / 255, b / 255);
    expect(lr).toBeCloseTo(1, 6);
    expect(lg).toBeCloseTo(0, 6);
    expect(lb).toBeCloseTo(0, 6);
  });
});

describe('README — lab/lch channel helpers (gamma sRGB + P3 + Rec.2020)', () => {
  it('labToRgbChannels returns gamma sRGB in [0, 1] for red', async () => {
    const { labToRgbChannels } = await import('../src/channels.js');
    const [r, g, b] = labToRgbChannels(54.29, 80.8, 69.89);
    expect(r).toBeCloseTo(1, 1);
    expect(g).toBeCloseTo(0, 1);
    expect(b).toBeCloseTo(0, 1);
  });
  it('lchToRgbChannels matches labToRgbChannels after polar→rect', async () => {
    const { labToRgbChannels, lchToRgbChannels } = await import('../src/channels.js');
    const [r, g, b] = lchToRgbChannels(54.29, 106.84, 40.86);
    const [r2, g2, b2] = labToRgbChannels(54.29, 80.8, 69.89);
    expect(r).toBeCloseTo(r2, 1);
    expect(g).toBeCloseTo(g2, 1);
    expect(b).toBeCloseTo(b2, 1);
  });
  it('labToLinearAndSrgb returns both pairs', async () => {
    const { labToLinearAndSrgb } = await import('../src/channels.js');
    const [lin, srgb] = labToLinearAndSrgb(54.29, 80.8, 69.89);
    expect(lin).toHaveLength(3);
    expect(srgb).toHaveLength(3);
  });
  it('labToP3Channels / lchToP3Channels return 3 channels', async () => {
    const { labToP3Channels, lchToP3Channels } = await import('../src/plugins/p3.js');
    expect(labToP3Channels(54.29, 80.8, 69.89)).toHaveLength(3);
    expect(lchToP3Channels(54.29, 106.84, 40.86)).toHaveLength(3);
  });
  it('labToRec2020Channels / lchToRec2020Channels return 3 channels', async () => {
    const { labToRec2020Channels, lchToRec2020Channels } = await import('../src/plugins/rec2020.js');
    expect(labToRec2020Channels(54.29, 80.8, 69.89)).toHaveLength(3);
    expect(lchToRec2020Channels(54.29, 106.84, 40.86)).toHaveLength(3);
  });
});

describe('README — p3/rec2020 channel functions', () => {
  it('oklchToP3Channels returns [r, g, b]', () => {
    const result = oklchToP3Channels(0.5, 0.2, 240);
    expect(result).toHaveLength(3);
  });
  it('oklchToRec2020Channels returns [r, g, b]', () => {
    const result = oklchToRec2020Channels(0.5, 0.2, 240);
    expect(result).toHaveLength(3);
  });
  it('linearToP3Channels', () => {
    const linear = oklchToLinear(0.5, 0.2, 240);
    const result = linearToP3Channels(...linear);
    expect(result).toHaveLength(3);
  });
  it('linearToRec2020Channels', () => {
    const linear = oklchToLinear(0.5, 0.2, 240);
    const result = linearToRec2020Channels(...linear);
    expect(result).toHaveLength(3);
  });
});

describe('README — sRGB ↔ HSL / HSV channel functions', () => {
  it('reports the toHsl() / toHsv() scale', () => {
    expect(rgbToHslChannels(1, 0, 0)).toEqual([0, 100, 50]);
    expect(rgbToHsvChannels(0, 0, 1)).toEqual([240, 100, 100]);
    expect(hslToRgbChannels(120, 100, 50)).toEqual([0, 1, 0]);
  });

  it('hue wraps', () => {
    expect(hsvToRgbChannels(-30, 50, 50)).toEqual(hsvToRgbChannels(330, 50, 50));
  });

  it('greys report h = 0, s = 0', () => {
    expect(rgbToHslChannels(0.5, 0.5, 0.5)).toEqual([0, 0, 50]);
    expect(rgbToHsvChannels(0.5, 0.5, 0.5)).toEqual([0, 0, 50]);
  });

  it('bytes: pass r/255, g/255, b/255 — matches toHsl()', () => {
    const { r, g, b } = colordx('#3498db').toRgb();
    const [h, s, l] = rgbToHslChannels(r / 255, g / 255, b / 255);
    const want = colordx('#3498db').toHsl(4);
    expect(Math.round(h * 1e4) / 1e4).toBe(want.h);
    expect(Math.round(s * 1e4) / 1e4).toBe(want.s);
    expect(Math.round(l * 1e4) / 1e4).toBe(want.l);
  });

  it('*Into siblings match the allocating versions', () => {
    const buf = new Float64Array(3);
    rgbToHslChannelsInto(buf, 0.2, 0.4, 0.6);
    expect([buf[0], buf[1], buf[2]]).toEqual(rgbToHslChannels(0.2, 0.4, 0.6));
    hslToRgbChannelsInto(buf, 204, 70, 53);
    expect([buf[0], buf[1], buf[2]]).toEqual(hslToRgbChannels(204, 70, 53));
    rgbToHsvChannelsInto(buf, 0.2, 0.4, 0.6);
    expect([buf[0], buf[1], buf[2]]).toEqual(rgbToHsvChannels(0.2, 0.4, 0.6));
    hsvToRgbChannelsInto(buf, 204, 70, 53);
    expect([buf[0], buf[1], buf[2]]).toEqual(hsvToRgbChannels(204, 70, 53));
  });
});

describe('README — Zero-allocation *Into variants', () => {
  it('pixel-renderer pattern: reuse one buffer across calls', () => {
    const buf = new Float64Array(3);
    const first: [number, number, number] = [0, 0, 0];
    oklchToP3ChannelsInto(buf, 0.5, 0.15, 30);
    first[0] = buf[0]!;
    first[1] = buf[1]!;
    first[2] = buf[2]!;
    oklchToP3ChannelsInto(buf, 0.7, 0.1, 200);
    // Second call overwrites the buffer (not appends).
    expect([buf[0], buf[1], buf[2]]).not.toEqual(first);
  });

  it('*Into output matches allocating sibling', () => {
    const buf = new Float64Array(3);
    const want = oklchToRgbChannels(0.5, 0.2, 240);
    oklchToRgbChannelsInto(buf, 0.5, 0.2, 240);
    expect(buf[0]).toBe(want[0]);
    expect(buf[1]).toBe(want[1]);
    expect(buf[2]).toBe(want[2]);
  });

  it('oklchToLinearInto writes 3 channels', () => {
    const buf = new Float64Array(3);
    oklchToLinearInto(buf, 0.5, 0.2, 240);
    expect(Number.isFinite(buf[0])).toBe(true);
    expect(Number.isFinite(buf[1])).toBe(true);
    expect(Number.isFinite(buf[2])).toBe(true);
  });

  it('oklchToLinearAndSrgbInto fills two distinct buffers', () => {
    const lin = new Float64Array(3);
    const srgb = new Float64Array(3);
    oklchToLinearAndSrgbInto(lin, srgb, 0.5, 0.15, 120);
    // Linear and gamma-encoded channels differ for mid-range values.
    expect(lin[0]).not.toBe(srgb[0]);
  });

  it('accepts plain number[] as the out buffer', () => {
    const buf: number[] = [0, 0, 0];
    oklchToP3ChannelsInto(buf, 0.5, 0.15, 30);
    expect(buf).toHaveLength(3);
    expect(Number.isFinite(buf[0])).toBe(true);
  });

  it('linearToP3ChannelsInto / linearToRec2020ChannelsInto', () => {
    const linBuf = new Float64Array(3);
    const outBuf = new Float64Array(3);
    oklchToLinearInto(linBuf, 0.6, 0.12, 200);
    linearToP3ChannelsInto(outBuf, linBuf[0]!, linBuf[1]!, linBuf[2]!);
    expect(Number.isFinite(outBuf[0])).toBe(true);
    linearToRec2020ChannelsInto(outBuf, linBuf[0]!, linBuf[1]!, linBuf[2]!);
    expect(Number.isFinite(outBuf[0])).toBe(true);
  });

  it('oklchToRec2020ChannelsInto', () => {
    const buf = new Float64Array(3);
    oklchToRec2020ChannelsInto(buf, 0.5, 0.2, 240);
    expect(Number.isFinite(buf[0])).toBe(true);
    expect(Number.isFinite(buf[1])).toBe(true);
    expect(Number.isFinite(buf[2])).toBe(true);
  });
});

describe('README — Gamut (preserve / map / clamp)', () => {
  const input = 'oklch(0.5 0.4 180)';
  it('preserve', () => {
    expect(colordx(input).toOklchString()).toBe('oklch(0.5 0.4 180)');
    expect(colordx(input).toRgbString()).toBe('rgb(0 152 108)');
  });
  it('map', () => {
    expect(colordx(input).mapSrgb().toOklchString()).toBe('oklch(0.50903 0.09378 177.85846)');
    expect(colordx(input).mapSrgb().toRgbString()).toBe('rgb(0 119 102)');
  });
  it('clamp', () => {
    expect(colordx(input).clampSrgb().toOklchString()).toBe('oklch(0.60125 0.1276 164.29893)');
    expect(colordx(input).clampSrgb().toRgbString()).toBe('rgb(0 152 108)');
  });
});

describe('README — Relative lighten/darken', () => {
  it('lighten absolute vs relative', () => {
    expect(colordx('hsl(0 100% 10%)').lighten(0.1).toHsl().l).toBe(20);
    expect(colordx('hsl(0 100% 10%)').lighten(0.1, { relative: true }).toHsl().l).toBe(11);
  });
  it('saturate absolute vs relative', () => {
    expect(colordx('hsl(0 40% 50%)').saturate(0.1).toHsl().s).toBe(50);
    expect(colordx('hsl(0 40% 50%)').saturate(0.1, { relative: true }).toHsl().s).toBe(44);
  });
});

describe('README — Gamut (sRGB)', () => {
  it('hex is always in sRGB', () => expect(inGamutSrgb('#ff0000')).toBe(true));
  it('red oklch is in sRGB', () => expect(inGamutSrgb('oklch(0.5 0.1 30)')).toBe(true));
  it('out-of-gamut oklch is not in sRGB', () => expect(inGamutSrgb('oklch(0.5 0.4 180)')).toBe(false));
  it('toGamutSrgb out-of-gamut → valid color', () =>
    expect(Colordx.toGamutSrgb('oklch(0.5 0.4 180)').isValid()).toBe(true));
  it('toGamutSrgb already in gamut → unchanged', () => expect(Colordx.toGamutSrgb('#ff0000').toHex()).toBe('#ff0000'));
});

describe('README — Gamut (P3)', () => {
  it('inside P3 but outside sRGB', () => expect(inGamutP3('oklch(0.64 0.27 29)')).toBe(true));
  it('outside P3', () => expect(inGamutP3('oklch(0.5 0.4 180)')).toBe(false));
  it('toGamutP3 → valid color', () => expect(Colordx.toGamutP3('oklch(0.5 0.4 180)').isValid()).toBe(true));
});

describe('README — Gamut (Rec.2020)', () => {
  it('outside Rec.2020', () => expect(inGamutRec2020('oklch(0.5 0.4 180)')).toBe(false));
  it('toGamutRec2020 → valid color', () => expect(Colordx.toGamutRec2020('oklch(0.5 0.4 180)').isValid()).toBe(true));
});

describe('README — lab plugin', () => {
  it('toLab', () => {
    expect((colordx('#ff0000') as any).toLab()).toEqual({ l: 54.29, a: 80.8, b: 69.89, alpha: 1, colorSpace: 'lab' });
  });
  it('toLabString', () => {
    expect((colordx('#ff0000') as any).toLabString()).toBe('lab(54.29 80.8 69.89)');
  });
  it('parse lab string', () => {
    expect(colordx('lab(54.29% 80.8 69.89)').toHex()).toBe('#ff0000');
  });
  it('toXyz', () => {
    expect((colordx('#ff0000') as any).toXyz()).toEqual({ x: 43.61, y: 22.25, z: 1.39, alpha: 1 });
  });
  it('toXyzString', () => {
    expect((colordx('#ff0000') as any).toXyzString()).toBe('color(xyz-d50 0.43607 0.22249 0.01392)');
  });
  it('toXyzD65', () => {
    expect((colordx('#ff0000') as any).toXyzD65()).toEqual({
      x: 41.24,
      y: 21.26,
      z: 1.93,
      alpha: 1,
      colorSpace: 'xyz-d65',
    });
  });
  it('toXyzD65String', () => {
    expect((colordx('#ff0000') as any).toXyzD65String()).toBe('color(xyz-d65 0.41239 0.21264 0.01933)');
  });
  it('parse lab object (colorSpace discriminant)', () => {
    expect(colordx({ l: 54.29, a: 80.82, b: 69.91, alpha: 1, colorSpace: 'lab' as const }).toHex()).toBe('#ff0000');
  });
  it('parse xyz object', () => {
    expect(colordx({ x: 43.61, y: 22.25, z: 1.39, alpha: 1 }).toHex()).toBe('#ff0000');
  });
  it('parse xyz-d65 object', () => {
    expect(colordx({ x: 41.24, y: 21.26, z: 1.93, alpha: 1, colorSpace: 'xyz-d65' as const }).toHex()).toBe('#ff0000');
  });
  it('parse color(xyz-d65 ...) string', () => {
    expect(colordx('color(xyz-d65 0.41239 0.21264 0.01933)').toHex()).toBe('#ff0000');
    expect(colordx('color(xyz 0.4124 0.2126 0.0193)').toHex()).toBe('#ff0000');
  });
  it('parse color(xyz-d50 ...) string', () => {
    expect(colordx('color(xyz-d50 0.43607 0.22249 0.01392)').toHex()).toBe('#ff0000');
  });
  it('mixLab', () => {
    expect((colordx('#000000') as any).mixLab('#ffffff').toHex()).toBe('#777777');
  });
  it('delta precision', () => expect((colordx('#ef4444') as any).delta('#10b981', 5)).toBe(0.71465));
  it('delta identical colors → 0', () => {
    expect((colordx('#ff0000') as any).delta('#ff0000')).toBe(0);
  });
  it('delta black vs white → ~1', () => {
    expect((colordx('#000000') as any).delta('#ffffff')).toBeCloseTo(1, 1);
  });
});

describe('README — lch plugin', () => {
  it('toLch', () => {
    expect((colordx('#ff0000') as any).toLch()).toEqual({
      l: 54.29,
      c: 106.84,
      h: 40.86,
      alpha: 1,
      colorSpace: 'lch',
    });
  });
  it('toLchString', () => {
    expect((colordx('#ff0000') as any).toLchString()).toBe('lch(54.29 106.84 40.86)');
  });
  it('parse lch string round-trip', () => {
    expect(colordx('lch(54.29% 106.84 40.86)').toHex()).toBe('#ff0000');
  });
  it('parse lch object with colorSpace discriminant', () => {
    expect(colordx({ l: 50, c: 50, h: 180, alpha: 1, colorSpace: 'lch' as const }).isValid()).toBe(true);
  });
});

describe('README — cmyk plugin', () => {
  it('toCmyk', () => {
    expect((colordx('#ff0000') as any).toCmyk()).toEqual({ c: 0, m: 100, y: 100, k: 0, alpha: 1 });
  });
  it('toCmykString', () => {
    expect((colordx('#ff0000') as any).toCmykString()).toBe('device-cmyk(0% 100% 100% 0%)');
  });
  it('parse device-cmyk string', () => {
    expect(colordx('device-cmyk(0% 100% 100% 0%)').toHex()).toBe('#ff0000');
  });
  it('parse cmyk object', () => {
    expect(colordx({ c: 0, m: 100, y: 100, k: 0, alpha: 1 }).toHex()).toBe('#ff0000');
  });
});

describe('README — names plugin', () => {
  it("parse 'red'", () => expect(colordx('red').toHex()).toBe('#ff0000'));
  it("parse 'rebeccapurple'", () => expect(colordx('rebeccapurple').toHex()).toBe('#663399'));
  it('toName red', () => expect((colordx('#ff0000') as any).toName()).toBe('red'));
  it('toName unnamed → undefined', () => expect((colordx('#c06060') as any).toName()).toBeUndefined());
  it('toName closest', () => expect(typeof (colordx('#c06060') as any).toName({ closest: true })).toBe('string'));
});

describe('README — hsv plugin', () => {
  it('toHsv', () => {
    expect((colordx('#ff0000') as any).toHsv()).toEqual({ h: 0, s: 100, v: 100, alpha: 1 });
  });
  it('toHsvString', () => {
    expect((colordx('#ff0000') as any).toHsvString()).toBe('hsv(0 100% 100%)');
  });
  it('parse hsv string', () => {
    expect(colordx('hsv(0, 100%, 100%)').toHex()).toBe('#ff0000');
  });
  it('parse hsv object', () => {
    expect(colordx({ h: 0, s: 100, v: 100, alpha: 1 }).toHex()).toBe('#ff0000');
  });
  it('S/V plane with hsvToRgbChannelsInto matches the object API byte for byte', () => {
    const buf = new Float64Array(3);
    const plane = new Uint8ClampedArray(256 * 256 * 4);
    let i = 0;
    for (let y = 0; y < 256; y++) {
      for (let x = 0; x < 256; x++) {
        hsvToRgbChannelsInto(buf, 210, (x / 255) * 100, (1 - y / 255) * 100);
        plane[i++] = buf[0]! * 255;
        plane[i++] = buf[1]! * 255;
        plane[i++] = buf[2]! * 255;
        plane[i++] = 255;
      }
    }
    // Uint8ClampedArray rounds-half-to-even on store; spot-check corners and a mid cell against toRgb().
    for (const [x, y] of [
      [0, 0],
      [255, 0],
      [0, 255],
      [255, 255],
      [128, 64],
    ] as const) {
      const { r, g, b } = colordx({ h: 210, s: (x / 255) * 100, v: (1 - y / 255) * 100 }).toRgb();
      const o = (y * 256 + x) * 4;
      expect(Math.abs(plane[o]! - r)).toBeLessThanOrEqual(1);
      expect(Math.abs(plane[o + 1]! - g)).toBeLessThanOrEqual(1);
      expect(Math.abs(plane[o + 2]! - b)).toBeLessThanOrEqual(1);
      expect(plane[o + 3]).toBe(255);
    }
  });
});

describe('README — okhsl and okhsv plugins', () => {
  it('toOkhsl / toOkhsv', () => {
    expect((colordx('#3d7a9f') as any).toOkhsl()).toEqual({ h: 237.65615, s: 57.92201, l: 48.38305, alpha: 1, colorSpace: 'okhsl' });
    expect((colordx('#3d7a9f') as any).toOkhsv()).toEqual({ h: 237.65615, s: 65.38077, v: 64.31605, alpha: 1, colorSpace: 'okhsv' });
  });
  it('toOkhslString / toOkhsvString', () => {
    expect((colordx('#3d7a9f') as any).toOkhslString()).toBe('okhsl(237.65615 57.92201% 48.38305%)');
    expect((colordx('#3d7a9f') as any).toOkhsvString()).toBe('okhsv(237.65615 65.38077% 64.31605%)');
  });
  it('parse okhsl string and okhsv object', () => {
    expect(colordx('okhsl(237.65615 57.92201% 48.38305%)').toHex()).toBe('#3d7a9f');
    expect(colordx({ colorSpace: 'okhsv', h: 237.65615, s: 65.38077, v: 64.31605 }).toHex()).toBe('#3d7a9f');
  });
  it('precision argument and hue identity with toOklch', () => {
    expect((colordx('#3d7a9f') as any).toOkhsl(2)).toEqual({ h: 237.66, s: 57.92, l: 48.38, alpha: 1, colorSpace: 'okhsl' });
    expect((colordx('#3d7a9f') as any).toOkhsl().h === colordx('#3d7a9f').toOklch().h).toBe(true);
  });
  it('the documented edge cases: 2 dp near the blue face, the pure-blue edge', () => {
    expect(colordx((colordx({ r: 0, g: 42, b: 204 }) as any).toOkhslString(2)).toRgb()).toEqual({ r: 7, g: 53, b: 190, alpha: 1 });
    expect((colordx('#0000ff') as any).toOkhslString()).toBe('okhsl(264.05202 100% 36.65653%)');
    expect(colordx('okhsl(264.05202 100% 36.65653%)').toHex()).toBe('#0134e2');
  });
  it('S/L plane with okhslToRgbChannelsInto is in gamut and matches the object API byte for byte', () => {
    const buf = new Float64Array(3);
    const plane = new Uint8ClampedArray(256 * 256 * 4);
    let i = 0;
    // Range is tracked in the loop and asserted once: 65k cells × 3 expect() calls is too slow for CI.
    let lo = Infinity,
      hi = -Infinity;
    for (let y = 0; y < 256; y++) {
      for (let x = 0; x < 256; x++) {
        okhslToRgbChannelsInto(buf, 210, (x / 255) * 100, (1 - y / 255) * 100);
        lo = Math.min(lo, buf[0]!, buf[1]!, buf[2]!);
        hi = Math.max(hi, buf[0]!, buf[1]!, buf[2]!);
        plane[i++] = buf[0]! * 255;
        plane[i++] = buf[1]! * 255;
        plane[i++] = buf[2]! * 255;
        plane[i++] = 255;
      }
    }
    // The s = 100 column can sit a hair outside [0, 1] (reference cusp fit); the byte store absorbs it.
    expect(lo).toBeGreaterThan(-0.01);
    expect(hi).toBeLessThan(1.01);
    for (const [x, y] of [
      [0, 0],
      [255, 0],
      [0, 255],
      [255, 255],
      [128, 64],
    ] as const) {
      const { r, g, b } = colordx({ colorSpace: 'okhsl', h: 210, s: (x / 255) * 100, l: (1 - y / 255) * 100 }).toRgb();
      const o = (y * 256 + x) * 4;
      expect(Math.abs(plane[o]! - r)).toBeLessThanOrEqual(1);
      expect(Math.abs(plane[o + 1]! - g)).toBeLessThanOrEqual(1);
      expect(Math.abs(plane[o + 2]! - b)).toBeLessThanOrEqual(1);
      expect(plane[o + 3]).toBe(255);
    }
  });
});

describe('README — harmonies plugin', () => {
  it('default (complementary) → 2 colors', () => {
    expect((colordx('#ff0000') as any).harmonies()).toHaveLength(2);
  });
  it('complementary → 2 colors', () => {
    expect((colordx('#ff0000') as any).harmonies('complementary')).toHaveLength(2);
  });
  it('analogous → 3 colors', () => {
    expect((colordx('#ff0000') as any).harmonies('analogous')).toHaveLength(3);
  });
  it('split-complementary → 3 colors', () => {
    expect((colordx('#ff0000') as any).harmonies('split-complementary')).toHaveLength(3);
  });
  it('triadic → 3 colors', () => {
    expect((colordx('#ff0000') as any).harmonies('triadic')).toHaveLength(3);
  });
  it('tetradic → 4 colors', () => {
    expect((colordx('#ff0000') as any).harmonies('tetradic')).toHaveLength(4);
  });
  it('rectangle → 4 colors', () => {
    expect((colordx('#ff0000') as any).harmonies('rectangle')).toHaveLength(4);
  });
  it('double-split-complementary → 5 colors', () => {
    expect((colordx('#ff0000') as any).harmonies('double-split-complementary')).toHaveLength(5);
  });
});

describe('README — hwb plugin', () => {
  it('toHwb', () => {
    expect((colordx('#ff0000') as any).toHwb()).toEqual({ h: 0, w: 0, b: 0, alpha: 1 });
  });
  it('toHwbString', () => {
    expect((colordx('#ff0000') as any).toHwbString()).toBe('hwb(0 0% 0%)');
  });
  it('parse hwb string', () => {
    expect(colordx('hwb(0 0% 0%)').toHex()).toBe('#ff0000');
  });
  it('parse hwb object', () => {
    expect(colordx({ h: 0, w: 0, b: 0, alpha: 1 }).toHex()).toBe('#ff0000');
  });
  it('toHwb default precision (2)', () => {
    expect((colordx('#3d7a9f') as any).toHwb()).toEqual({ h: 202.65, w: 23.92, b: 37.65, alpha: 1 });
  });
  it('toHwb precision 2', () => {
    expect((colordx('#3d7a9f') as any).toHwb(2)).toEqual({ h: 202.65, w: 23.92, b: 37.65, alpha: 1 });
  });
  it('toHwbString default', () => {
    expect((colordx('#3d7a9f') as any).toHwbString()).toBe('hwb(202.65 23.92% 37.65%)');
  });
  it('toHwbString precision 2', () => {
    expect((colordx('#3d7a9f') as any).toHwbString(2)).toBe('hwb(202.65 23.92% 37.65%)');
  });
});

describe('README — mix plugin', () => {
  it('tints(5)', () => {
    const t = (colordx('#ff0000') as any).tints(5).map((c: any) => c.toHex());
    expect(t).toEqual(['#ff0000', '#ff4040', '#ff8080', '#ffbfbf', '#ffffff']);
  });
  it('shades(3)', () => {
    const s = (colordx('#ff0000') as any).shades(3).map((c: any) => c.toHex());
    expect(s).toEqual(['#ff0000', '#800000', '#000000']);
  });
  it('tones(3)', () => {
    const t = (colordx('#ff0000') as any).tones(3).map((c: any) => c.toHex());
    expect(t).toEqual(['#ff0000', '#c04040', '#808080']);
  });
  it('palette(3, target)', () => {
    const p = (colordx('#ff0000') as any).palette(3, '#0000ff').map((c: any) => c.toHex());
    expect(p).toEqual(['#ff0000', '#800080', '#0000ff']);
  });
});

describe('README — minify plugin', () => {
  it('#ff0000 → #f00', () => expect((colordx('#ff0000') as any).minify()).toBe('#f00'));
  it('#ffffff → #fff', () => expect((colordx('#ffffff') as any).minify()).toBe('#fff'));
  it('name: true → red', () => expect((colordx('#ff0000') as any).minify({ name: true })).toBe('red'));
  it('transparent', () => {
    expect(colordx({ r: 0, g: 0, b: 0, alpha: 0 } as any).minify({ transparent: true })).toBe('transparent');
  });
  it('alphaHex', () => {
    expect(colordx({ r: 255, g: 0, b: 0, alpha: 0.5 } as any).minify({ alphaHex: true })).toBe('#ff000080');
  });
  it('hsl: false skips HSL candidates', () => {
    const result = (colordx('#ff0000') as any).minify({ hsl: false });
    expect(result).not.toMatch(/^hsl/);
  });
});

describe('README — a11y plugin (WCAG)', () => {
  it('isReadable AA normal', () => expect((colordx('#000') as any).isReadable('#fff')).toBe(true));
  it('isReadable AAA normal', () => expect((colordx('#000') as any).isReadable('#fff', { level: 'AAA' })).toBe(true));
  it('isReadable AA large', () => expect((colordx('#000') as any).isReadable('#fff', { size: 'large' })).toBe(true));
  it("readableScore black/white → 'AAA'", () => expect((colordx('#000') as any).readableScore('#fff')).toBe('AAA'));
  it("readableScore → 'AA'", () => expect((colordx('#e60000') as any).readableScore('#ffff47')).toBe('AA'));
  it("readableScore → 'AA large'", () => expect((colordx('#949494') as any).readableScore('#fff')).toBe('AA large'));
  it("readableScore → 'fail'", () => expect((colordx('#aaa') as any).readableScore('#fff')).toBe('fail'));
  it('minReadable produces readable color', () => {
    const result = (colordx('#777') as any).minReadable('#fff');
    expect((result as any).contrast('#fff')).toBeGreaterThanOrEqual(4.5);
  });
  it('fixContrast examples', () => {
    expect((colordx('#3b82f6') as any).fixContrast('#fff').toHex()).toBe('#2c72e5');
    expect(
      Math.abs((colordx('#3b82f6') as any).fixContrast('#fff', { apca: 75 }).apcaContrast('#fff'))
    ).toBeGreaterThanOrEqual(75);
    expect((colordx('#3b82f6') as any).fixContrast('#fff', { wcag: 4.5, apca: 75 }).toHex()).toBe('#2168da');
    expect((colordx('#999') as any).fixContrast('#777', { wcag: 7 })).toBeNull();
    expect((colordx('oklch(0.9 0.3 145)') as any).fixContrast('#fff', { space: 'p3' }).isReadable('#fff')).toBe(true);
  });
  it('contrast rounds down: true 4.4959 shows 4.49 and fails the gate', () => {
    expect(colordx('#d200d2').contrast('#fff')).toBe(4.49);
    expect(colordx('#d200d2').contrast('#fff', 4)).toBe(4.4958);
    expect(colordx('#d200d2').isReadable('#fff')).toBe(false);
  });
  it('over() flattens a stack bottom up', () => {
    const surface = colordx('rgba(255, 255, 255, 0.2)').over('#000');
    const flat = colordx('rgba(255, 255, 255, 0.6)').over(surface);
    expect(flat.toHex()).toBe('#adadad');
    expect(flat.contrast('#000')).toBe(9.4);
  });
});

describe('README — a11y plugin (APCA)', () => {
  it('black on white → ~106', () => expect((colordx('#000') as any).apcaContrast('#fff')).toBeCloseTo(106, 0));
  it('white on black → ~ -107.9', () => expect((colordx('#fff') as any).apcaContrast('#000')).toBeCloseTo(-107.9, 0));
  it('dark text on orange', () => expect((colordx('#202122') as any).apcaContrast('#cf674a')).toBeCloseTo(37.2, 0));
  it('white text on orange', () => expect((colordx('#ffffff') as any).apcaContrast('#cf674a')).toBeCloseTo(-69.5, 0));
  it('isReadableApca black/white → true', () => expect((colordx('#000') as any).isReadableApca('#fff')).toBe(true));
  it('isReadableApca #777 normal → false', () => expect((colordx('#777') as any).isReadableApca('#fff')).toBe(false));
  it('apcaContrast precision option', () =>
    expect(colordx('#9900ff').apcaContrast('#fff', { precision: 3 })).toBe(74.956));
  it('apcaContrast space option', () => {
    expect(colordx('oklch(0.8 0.3 145)').apcaContrast('#000', { space: 'p3' })).toBe(-73.3);
    expect(colordx('oklch(0.8 0.3 145)').apcaContrast('#000')).toBe(-74.8);
    expect(colordx('#777').isReadableApca('#fff', { space: 'p3' })).toBe(false);
  });
  it('isReadableApca #777 large → true', () => {
    expect((colordx('#777') as any).isReadableApca('#fff', { size: 'large' })).toBe(true);
  });
});

describe('README — cvd plugin', () => {
  it('protanopia red', () => expect((colordx('#ff0000') as any).simulate('protanopia').toHex()).toBe('#6d5f00'));
  it('deuteranopia red', () => expect((colordx('#ff0000') as any).simulate('deuteranopia').toHex()).toBe('#a39000'));
  it('tritanopia blue', () => expect((colordx('#0000ff') as any).simulate('tritanopia').toHex()).toBe('#006087'));
  it('status colours collapse under deuteranopia', () => {
    const [a, b] = [colordx('#ef4444') as any, colordx('#10b981') as any];
    expect(a.delta(b, 5)).toBe(0.71465);
    expect(a.simulate('deuteranopia').delta(b.simulate('deuteranopia'), 5)).toBeCloseTo(0.14, 1);
  });
});

describe('README — p3 plugin', () => {
  it('toP3', () => {
    expect((colordx('#ff0000') as any).toP3()).toEqual({
      r: 0.9175,
      g: 0.2003,
      b: 0.1386,
      alpha: 1,
      colorSpace: 'display-p3',
    });
  });
  it('toP3String', () => {
    expect((colordx('#ff0000') as any).toP3String()).toBe('color(display-p3 0.9175 0.2003 0.1386)');
  });
  it('parse display-p3 string → toHex', () => {
    expect(colordx('color(display-p3 0.9175 0.2003 0.1386)').toHex()).toBe('#ff0000');
  });
  it('parse display-p3 string with alpha', () => {
    expect(colordx('color(display-p3 0.9175 0.2003 0.1386 / 0.5)').alpha()).toBeCloseTo(0.5, 2);
  });
  it('inGamutP3 inside P3', () => expect(inGamutP3('oklch(0.64 0.27 29)')).toBe(true));
  it('inGamutP3 outside P3', () => expect(inGamutP3('oklch(0.5 0.4 180)')).toBe(false));
  it('toGamutP3 → valid', () => expect(Colordx.toGamutP3('oklch(0.5 0.4 180)').isValid()).toBe(true));
  it('parse p3 object with colorSpace discriminant', () => {
    expect(colordx({ r: 0.9505, g: 0.2856, b: 0.0459, alpha: 1, colorSpace: 'display-p3' as const }).isValid()).toBe(
      true
    );
  });
});

describe('README — rec2020 plugin', () => {
  it('toRec2020', () => {
    expect((colordx('#ff0000') as any).toRec2020()).toEqual({
      r: 0.82346,
      g: 0.32843,
      b: 0.18034,
      alpha: 1,
      colorSpace: 'rec2020',
    });
  });
  it('toRec2020String', () => {
    expect((colordx('#ff0000') as any).toRec2020String()).toBe('color(rec2020 0.82346 0.32843 0.18034)');
  });
  it('parse rec2020 string → toHex', () => {
    expect(colordx('color(rec2020 0.82346 0.32843 0.18034)').toHex()).toBe('#ff0000');
  });
  it('parse rec2020 string with alpha', () => {
    expect(colordx('color(rec2020 0.82346 0.32843 0.18034 / 0.5)').alpha()).toBeCloseTo(0.5, 2);
  });
  it('inGamutRec2020 outside', () => expect(inGamutRec2020('oklch(0.5 0.4 180)')).toBe(false));
  it('toGamutRec2020 → valid', () => expect(Colordx.toGamutRec2020('oklch(0.5 0.4 180)').isValid()).toBe(true));
  it('parse rec2020 object with colorSpace discriminant', () => {
    expect(colordx({ r: 0.82346, g: 0.32843, b: 0.18034, alpha: 1, colorSpace: 'rec2020' as const }).isValid()).toBe(true);
  });
});

describe('README — a98rgb plugin', () => {
  it('toA98', () => {
    expect((colordx('#ff0000') as any).toA98()).toEqual({ r: 0.8586, g: 0, b: 0, alpha: 1, colorSpace: 'a98-rgb' });
  });
  it('toA98String', () => {
    expect((colordx('#ff0000') as any).toA98String()).toBe('color(a98-rgb 0.8586 0 0)');
  });
  it('parse a98-rgb string → toHex', () => {
    expect(colordx('color(a98-rgb 0.8586 0 0)').toHex()).toBe('#ff0000');
  });
  it('parse a98-rgb string with alpha', () => {
    expect(colordx('color(a98-rgb 0.8586 0 0 / 0.5)').toHex()).toBe('#ff000080');
  });
  it('inGamutA98 inside A98', () => expect(inGamutA98('oklch(0.7 0.25 150)')).toBe(true));
  it('inGamutA98 outside A98', () => expect(inGamutA98('oklch(0.5 0.4 180)')).toBe(false));
  it('toGamutA98 → valid', () => expect(Colordx.toGamutA98('oklch(0.5 0.4 180)').isValid()).toBe(true));
  it('oklchToA98Channels returns [r, g, b]', () => expect(oklchToA98Channels(0.5, 0.2, 240)).toHaveLength(3));
  it('parse a98 object with colorSpace discriminant', () => {
    expect(colordx({ r: 0.8586, g: 0, b: 0, alpha: 1, colorSpace: 'a98-rgb' as const }).toHex()).toBe('#ff0000');
  });
});

describe('README — prophoto plugin', () => {
  it('toProphoto', () => {
    expect((colordx('#ff0000') as any).toProphoto()).toEqual({
      r: 0.70225,
      g: 0.27572,
      b: 0.10355,
      alpha: 1,
      colorSpace: 'prophoto-rgb',
    });
  });
  it('toProphotoString', () => {
    expect((colordx('#ff0000') as any).toProphotoString()).toBe('color(prophoto-rgb 0.70225 0.27572 0.10355)');
  });
  it('parse prophoto-rgb string → toHex', () => {
    expect(colordx('color(prophoto-rgb 0.70225 0.27572 0.10355)').toHex()).toBe('#ff0000');
  });
  it('parse prophoto-rgb string with alpha', () => {
    expect(colordx('color(prophoto-rgb 0.70225 0.27572 0.10355 / 0.5)').toHex()).toBe('#ff000080');
  });
  it('inGamutProphoto outside', () => expect(inGamutProphoto('oklch(0.5 0.4 180)')).toBe(false));
  it('toGamutProphoto → valid', () => expect(Colordx.toGamutProphoto('oklch(0.5 0.4 180)').isValid()).toBe(true));
  it('oklchToProphotoChannels returns [r, g, b]', () => expect(oklchToProphotoChannels(0.5, 0.2, 240)).toHaveLength(3));
  it('parse prophoto object with colorSpace discriminant', () => {
    expect(colordx({ r: 0.70225, g: 0.27572, b: 0.10355, alpha: 1, colorSpace: 'prophoto-rgb' as const }).toHex()).toBe(
      '#ff0000'
    );
  });
});

describe('README — srgb-linear plugin', () => {
  it('toSrgbLinear', () => {
    expect((colordx('#3b82f6') as any).toSrgbLinear()).toEqual({
      r: 0.04374,
      g: 0.22323,
      b: 0.92158,
      alpha: 1,
      colorSpace: 'srgb-linear',
    });
  });
  it('toSrgbLinearString', () => {
    expect((colordx('#3b82f6') as any).toSrgbLinearString()).toBe('color(srgb-linear 0.04374 0.22323 0.92158)');
    expect((colordx('#3b82f6') as any).toSrgbLinearString(4)).toBe('color(srgb-linear 0.0437 0.2232 0.9216)');
  });
  it('quick-reference red', () => {
    expect((colordx('#ff0000') as any).toSrgbLinear()).toEqual({
      r: 1,
      g: 0,
      b: 0,
      alpha: 1,
      colorSpace: 'srgb-linear',
    });
    expect((colordx('#ff0000') as any).toSrgbLinearString()).toBe('color(srgb-linear 1 0 0)');
  });
  it('parse srgb-linear string → toHex', () => {
    expect(colordx('color(srgb-linear 1 0 0)').toHex()).toBe('#ff0000');
    expect(colordx('color(srgb-linear 100% none 0 / 0.5)').toHex()).toBe('#ff000080');
  });
  it('out-of-gamut values survive until sRGB output', () => {
    expect((colordx('oklch(0.7 0.3 150)') as any).toSrgbLinearString()).toBe(
      'color(srgb-linear -0.1728 0.59844 -0.00771)'
    );
    expect(inGamutSrgb('color(srgb-linear 1.2 0 0)')).toBe(false);
  });
  it('parse srgb-linear object with colorSpace discriminant', () => {
    expect(colordx({ r: 0.5, g: 0, b: 0, colorSpace: 'srgb-linear' as const }).toHex()).toBe('#bc0000');
  });
});

describe('README — Migrating from tinycolor2', () => {
  it('examples', () => {
    expect(tinycolor('#f00').lighten(20).toHexString()).toBe('#ff6666');
    expect(tinycolor('rgb 255 0 0').toHslString()).toBe('hsl(0, 100%, 50%)');
    expect(tinycolor.mix('#f00', '#00f', 50).toHexString()).toBe('#800080');
    expect(tinycolor.isReadable('#777', '#fff')).toBe(false);
    expect(tinycolor('#f00').toColordx().toOklchString()).toBe('oklch(0.62796 0.25768 29.23388)');
    expect(tinycolor('f00').toHexString()).toBe('#ff0000');
    expect(tinycolor({ h: 0, s: 1, l: 0.5 }).toHexString()).toBe('#ff0000');
    expect(tinycolor('#663399').toName()).toBe('rebeccapurple');
    expect(tinycolor.names.red).toBe('ff0000');
  });
});

describe('README — `a` alias, toRgb precision, functional API', () => {
  it('accepts `a` as an alias for `alpha`', () => {
    expect(colordx({ r: 255, g: 0, b: 0, a: 0.5 }).toHex()).toBe('#ff000080');
    expect(colordx({ r: 255, g: 0, b: 0, a: 0.2, alpha: 0.5 }).alpha()).toBe(0.5);
  });

  it('toRgb(precision) keeps decimals', () => {
    expect(colordx('hsl(210 40% 47%)').toRgb(2)).toEqual({ r: 71.91, g: 119.85, b: 167.79, alpha: 1 });
  });

  it('functional API examples', async () => {
    const { parse, parseHex, parseHsvObject, parseNameString, parseRgbObject, rgbToHex, rgbToOklch } = await import(
      '../src/fn.js'
    );
    expect(rgbToHex(parse('oklch(0.6279 0.2577 29.23)')!)).toBe('#ff0000');
    expect(parseHex('#ff0000')).toEqual({ r: 255, g: 0, b: 0, alpha: 1 });
    expect(rgbToHex({ r: 255, g: 0, b: 0, alpha: 0.5 })).toBe('#ff000080');
    const { l, c, h, alpha } = rgbToOklch(parseHex('#ff0000')!);
    expect([l.toFixed(4), c.toFixed(3), h.toFixed(2), alpha]).toEqual(['0.6280', '0.258', '29.23', 1]);

    const parsers = [parseHex, parseRgbObject, parseHsvObject, parseNameString];
    const parseColor = (input: unknown) => {
      for (const p of parsers) {
        const rgb = p(input);
        if (rgb) return rgb;
      }
      return null;
    };
    expect(parseColor('red')).toEqual({ r: 255, g: 0, b: 0, alpha: 1 });
    expect(parseColor('hsl(0 100% 50%)')).toBeNull();
  });
});
