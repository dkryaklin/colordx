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
