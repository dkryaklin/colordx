import { colord, extend as colordExtend } from 'colord';
import colordA11y from 'colord/plugins/a11y';
import tinycolor2 from 'tinycolor2';
import { beforeAll, describe, expect, it } from 'vitest';
import { colordx, extend } from '../src/index.js';
import a11y from '../src/plugins/a11y.js';
import harmonies from '../src/plugins/harmonies.js';
import hsv from '../src/plugins/hsv.js';
import lab from '../src/plugins/lab.js';

beforeAll(() => {
  extend([a11y, harmonies, hsv, lab]);
  colordExtend([colordA11y]);
});

let seed = 11;
const rnd = (): number => (seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) / 2 ** 32;
const hex = (): string =>
  `#${Array.from({ length: 3 }, () =>
    Math.floor(rnd() * 256)
      .toString(16)
      .padStart(2, '0')
  ).join('')}`;
const COLORS = Array.from({ length: 300 }, hex).concat([
  '#538336',
  '#e50c7b',
  '#907240',
  '#d54418',
  '#d200d2',
  '#777777',
]);

describe('space option on the manipulators', () => {
  const c = colordx('#11aa77');
  const ADJUST = ['lighten', 'darken', 'saturate', 'desaturate'] as const;

  it('takes the space as a string, same as the object form', () => {
    for (const m of ADJUST) {
      expect(c[m](0.1, 'oklch').toHex8()).toBe(c[m](0.1, { space: 'oklch' }).toHex8());
      expect(c[m](0.1, 'hsl').toHex8()).toBe(c[m](0.1).toHex8());
    }
    expect(c.rotate(30, 'oklch').toHex8()).toBe(c.rotate(30, { space: 'oklch' }).toHex8());
    expect(c.rotate(30, 'oklch').toHex()).toBe('#00aaa7');
    expect(c.grayscale('oklch').toHex8()).toBe(c.grayscale({ space: 'oklch' }).toHex8());
    expect(c.harmonies('triadic', 'oklch').map((x) => x.toHex8())).toEqual(
      c.harmonies('triadic', { space: 'oklch' }).map((x) => x.toHex8())
    );
  });

  it('throws on an unknown space or option instead of falling back to HSL', () => {
    for (const m of ADJUST) {
      expect(() => c[m](0.1, { space: 'lab' as never })).toThrow(new RangeError(`${m}: unknown space "lab"`));
      expect(() => c[m](0.1, 'OKLCH' as never)).toThrow(new RangeError(`${m}: unknown space "OKLCH"`));
      expect(() => c[m](0.1, { spce: 'oklch' } as never)).toThrow(new TypeError(`${m}: unknown option "spce"`));
      expect(() => c[m](0.1, 5 as never)).toThrow(TypeError);
    }
    expect(() => c.rotate(30, 'lab' as never)).toThrow(new RangeError('rotate: unknown space "lab"'));
    expect(() => c.rotate(0, 'lab' as never)).toThrow(RangeError);
    expect(() => c.rotate(30, { space: 'oklch', relative: true } as never)).toThrow(
      new TypeError('rotate: unknown option "relative"')
    );
    expect(() => c.grayscale('lab' as never)).toThrow(new RangeError('grayscale: unknown space "lab"'));
    expect(() => c.harmonies('triadic', 'lab' as never)).toThrow(new RangeError('harmonies: unknown space "lab"'));
    expect(() => c.harmonies('complementary', { space: 'oklch', x: 1 } as never)).toThrow(TypeError);
  });

  it('keeps relative truthy and undefined options as before', () => {
    expect(c.lighten(0.2, { relative: 1 as never }).toHex8()).toBe(c.lighten(0.2, { relative: true }).toHex8());
    expect(c.lighten(0.2, { space: undefined }).toHex8()).toBe(c.lighten(0.2).toHex8());
    expect(c.saturate(0.2, {}).toHex8()).toBe(c.saturate(0.2).toHex8());
  });

  it('HSL defaults still match colord, within the byte colord loses by rounding HSL to integers', () => {
    const near = (a: string, b: string) => {
      const x = colordx(a).toRgb(),
        y = colordx(b).toRgb();
      return Math.max(Math.abs(x.r - y.r), Math.abs(x.g - y.g), Math.abs(x.b - y.b));
    };
    for (const x of COLORS.slice(0, 60)) {
      expect(near(colordx(x).lighten(0.15).toHex(), colord(x).lighten(0.15).toHex()), x).toBeLessThanOrEqual(1);
      expect(near(colordx(x).desaturate(0.3).toHex(), colord(x).desaturate(0.3).toHex()), x).toBeLessThanOrEqual(1);
      expect(near(colordx(x).rotate(45).toHex(), colord(x).rotate(45).toHex()), x).toBeLessThanOrEqual(1);
    }
  });
});

describe('contrast() never rounds a ratio up', () => {
  it('matches colord, which floors to 2 decimals', () => {
    for (let i = 0; i < COLORS.length; i++) {
      const a = COLORS[i]!,
        b = COLORS[(i * 7 + 3) % COLORS.length]!;
      expect(colordx(a).contrast(b), `${a}/${b}`).toBe(colord(a).contrast(b));
      expect(colordx(a).contrast('#fff'), a).toBe(colord(a).contrast('#fff'));
    }
  });

  it('matches the floored tinycolor2 readability at any precision', () => {
    for (const a of COLORS.slice(0, 100)) {
      const ref = tinycolor2.readability(a, '#fff');
      for (const d of [0, 1, 2, 4, 6]) {
        expect(colordx(a).contrast('#fff', d)).toBe(Math.floor(ref * 10 ** d) / 10 ** d);
      }
    }
  });

  it('agrees with isReadable at the AA line', () => {
    for (const a of COLORS) {
      expect(colordx(a).contrast('#fff') >= 4.5, a).toBe(colordx(a).isReadable('#fff'));
    }
    expect(colordx('#538336').contrast('#fff')).toBe(4.49);
    expect(colordx('#000').contrast('#fff')).toBe(21);
    expect(colordx('#fff').contrast('#fff')).toBe(1);
  });
});

describe('a11y precision takes a number or an object', () => {
  it('contrast and apcaContrast accept both forms', () => {
    const c = colordx('#3b82f6');
    expect(c.contrast('#fff', { precision: 4 })).toBe(c.contrast('#fff', 4));
    expect(c.contrast('#fff', {})).toBe(c.contrast('#fff'));
    expect(c.apcaContrast('#fff', 3)).toBe(c.apcaContrast('#fff', { precision: 3 }));
    expect(c.apcaContrast('#fff', 3)).not.toBe(c.apcaContrast('#fff'));
  });

  it('throws on anything else', () => {
    const c = colordx('#3b82f6');
    expect(() => c.contrast('#fff', { precison: 4 } as never)).toThrow(
      new TypeError('contrast: unknown option "precison"')
    );
    expect(() => c.contrast('#fff', '4' as never)).toThrow(TypeError);
    expect(() => c.contrast('#fff', { precision: '4' } as never)).toThrow(TypeError);
    expect(() => c.apcaContrast('#fff', { space: 'rec2020' } as never)).toThrow(
      new RangeError('apcaContrast: unknown space "rec2020"')
    );
    expect(() => c.apcaContrast('#fff', { size: 'large' } as never)).toThrow(TypeError);
  });
});

describe('readability options', () => {
  const LEVELS = ['AA', 'aa', 'AAA', 'aaa', 'Aaa'];
  const SIZES = ['normal', 'large', 'Large', 'NORMAL'];

  it('read level and size in any case, matching tinycolor2', () => {
    for (const a of COLORS.slice(0, 80)) {
      for (const level of LEVELS) {
        for (const size of SIZES) {
          const ref = tinycolor2.isReadable(a, '#fff', {
            level: level as 'AA',
            size: size === 'normal' ? 'small' : (size as 'large'),
          });
          expect(
            colordx(a).isReadable('#fff', { level: level as 'AA', size: size as 'large' }),
            `${a} ${level} ${size}`
          ).toBe(ref);
        }
      }
    }
  });

  it('isReadableApca reads size and space in any case', () => {
    const c = colordx('#767676');
    expect(c.isReadableApca('#fff', { size: 'Large' })).toBe(c.isReadableApca('#fff', { size: 'large' }));
    expect(c.isReadableApca('#fff', { space: 'P3' as never })).toBe(c.isReadableApca('#fff', { space: 'p3' }));
  });

  it('throws on unknown values and keys', () => {
    const c = colordx('#767676');
    expect(() => c.isReadable('#fff', { level: 'A' as never })).toThrow(
      new RangeError('isReadable: unknown level "A"')
    );
    expect(() => c.isReadable('#fff', { size: 'tiny' as never })).toThrow(
      new RangeError('isReadable: unknown size "tiny"')
    );
    expect(() => c.isReadable('#fff', { level: 'constructor' as never })).toThrow(RangeError);
    expect(() => c.isReadable('#fff', 5 as never)).toThrow(TypeError);
    expect(() => c.isReadable('#fff', true as never)).toThrow(TypeError);
    expect(() => c.isReadable('#fff', [] as never)).toThrow(TypeError);
    expect(() => c.isReadable('#fff', { lvl: 'AAA' } as never)).toThrow(
      new TypeError('isReadable: unknown option "lvl"')
    );
    expect(() => c.isReadable('#fff', 'AAA' as never)).toThrow(TypeError);
    expect(() => c.isReadableApca('#fff', { level: 'AAA' } as never)).toThrow(TypeError);
    expect(() => c.isReadableApca('#fff', { size: 'huge' as never })).toThrow(RangeError);
  });

  it('fixContrast rejects options it would ignore', () => {
    const c = colordx('#3b82f6');
    expect(() => c.fixContrast('#fff', { level: 'AAA' } as never)).toThrow(
      new TypeError('fixContrast: unknown option "level"')
    );
    expect(() => c.fixContrast('#fff', { wcag: -1 })).toThrow(RangeError);
    expect(() => c.fixContrast('#fff', { wcag: '7' } as never)).toThrow(RangeError);
    expect(() => c.fixContrast('#fff', { apca: Infinity })).toThrow(RangeError);
    expect(() => c.fixContrast('#fff', { space: 'rec2020' } as never)).toThrow(RangeError);
    expect(c.fixContrast('#fff', { wcag: 7 })!.contrast('#fff')).toBeGreaterThanOrEqual(7);
    expect(c.fixContrast('#fff', { space: 'P3' as never })!.toHex()).toBe(
      c.fixContrast('#fff', { space: 'p3' })!.toHex()
    );
  });
});

describe('review regressions', () => {
  it('never shows 4.5 for a ratio a hair under it', () => {
    for (const [a, b] of [
      ['#2671e5', '#060201'],
      ['#c83cc1', '#1b0322'],
      ['#0ea951', '#012e52'],
    ]) {
      const c = colordx(a);
      expect(c.contrast(b) >= 4.5, `${a}/${b}`).toBe(c.isReadable(b));
      expect(c.contrast(b, 4)).toBeLessThan(4.5);
    }
  });

  it('reads size "small" as normal, like tinycolor2', () => {
    const c = colordx('#767676');
    expect(c.isReadable('#fff', { level: 'AAA', size: 'small' as never })).toBe(c.isReadable('#fff', { level: 'AAA' }));
    expect(c.isReadableApca('#fff', { size: 'Small' as never })).toBe(c.isReadableApca('#fff'));
  });

  it('treats null options as the default', () => {
    const c = colordx('#3b82f6');
    expect(c.lighten(0.1, null as never).toHex()).toBe(c.lighten(0.1).toHex());
    expect(c.rotate(30, null as never).toHex()).toBe(c.rotate(30).toHex());
    expect(c.harmonies('triadic', null as never).map((x) => x.toHex())).toEqual(
      c.harmonies('triadic').map((x) => x.toHex())
    );
    expect(c.contrast('#fff', null as never)).toBe(c.contrast('#fff'));
    expect(c.apcaContrast('#fff', null as never)).toBe(c.apcaContrast('#fff'));
    expect(c.isReadable('#fff', null as never)).toBe(c.isReadable('#fff'));
  });

  it('rejects arrays as space options', () => {
    expect(() => colordx('#3b82f6').lighten(0.1, [] as never)).toThrow(TypeError);
    expect(() => colordx('#3b82f6').rotate(30, ['oklch'] as never)).toThrow(TypeError);
  });

  it('accepts a zero target in fixContrast', () => {
    expect(colordx('#3b82f6').fixContrast('#fff', { wcag: 0 })!.toHex()).toBe('#3b82f6');
  });

  it('luminance and delta take { precision } like contrast', () => {
    const c = colordx('#3b82f6');
    expect(c.luminance({ precision: 6 })).toBe(c.luminance(6));
    expect(c.delta('#fff', { precision: 5 })).toBe(c.delta('#fff', 5));
    expect(() => c.luminance({ digits: 2 } as never)).toThrow(TypeError);
  });
});

describe('a fractional precision is truncated', () => {
  it('rounds like the integer below it', () => {
    const c = colordx('#3b82f6');
    expect(c.toOklch(2.7)).toEqual(c.toOklch(2));
    expect(c.toHsl(1.5)).toEqual(c.toHsl(1));
    expect(c.toHsv(0.5)).toEqual(c.toHsv(0));
    expect(c.luminance(0.5)).toBe(c.luminance(0));
    expect(c.contrast('#fff', 2.9)).toBe(c.contrast('#fff', 2));
    expect(c.toRgb(-1)).toEqual(c.toRgb(0));
    expect(c.toOklch(NaN)).toEqual(c.toOklch(0));
  });
});
