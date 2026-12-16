import chroma from 'chroma-js';
import { colord, extend as colordExtend } from 'colord';
import colordLab from 'colord/plugins/lab';
import colordMix from 'colord/plugins/mix';
import Color from 'colorjs.io';
import { average as culoriAverage, rgb as culoriRgb, interpolate } from 'culori';
import { beforeAll, describe, expect, it } from 'vitest';
import { colordx, extend } from '../src/index.js';
import labPlugin from '../src/plugins/lab.js';
import lchPlugin from '../src/plugins/lch.js';
import mixPlugin, { average } from '../src/plugins/mix.js';
import type { HueMethod, MixSpace } from '../src/plugins/mix.js';

beforeAll(() => {
  extend([mixPlugin, labPlugin, lchPlugin]);
  colordExtend([colordMix, colordLab]);
});

const OPAQUE = [
  '#ff0000',
  '#0000ff',
  '#00ff00',
  '#3498db',
  '#fedcba',
  '#123456',
  '#808080',
  '#ffffff',
  '#000000',
  '#8a2be2',
  '#ffff00',
  '#e74c3c',
];
const TRANSLUCENT = ['#ff000080', '#0000ff33', '#3498dbcc', '#80808040', '#ffffff00', '#00ff00e6'];
const RATIOS = [0, 0.1, 0.25, 0.5, 0.8, 1];

let seed = 7;
const rnd = (): number => (seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) / 2 ** 32;
const RANDOM = Array.from({ length: 40 }, () => {
  const h = (n: number) =>
    Math.floor(n * 256)
      .toString(16)
      .padStart(2, '0');
  return `#${h(rnd())}${h(rnd())}${h(rnd())}${rnd() < 0.3 ? h(rnd()) : ''}`;
});

const SPACES: MixSpace[] = ['srgb', 'srgb-linear', 'oklab', 'oklch', 'lab', 'lch'];
const POLAR: MixSpace[] = ['oklch', 'lch'];
const HUES: HueMethod[] = ['shorter', 'longer', 'increasing', 'decreasing'];
// colordx never turns a full circle between equal hues; color.js follows the spec pseudo-code's `<= 0` and does.
const GRAYS = new Set(['#808080', '#ffffff', '#000000']);

type Rgba = [number, number, number, number];
const ours = (c: ReturnType<typeof colordx>): Rgba => {
  const { r, g, b, alpha } = c._rawRgb();
  return [r / 255, g / 255, b / 255, alpha];
};
const clamped = (c: ReturnType<typeof colordx>): Rgba => {
  const [r, g, b, a] = ours(c);
  const k = (v: number) => Math.min(1, Math.max(0, v));
  return [k(r), k(g), k(b), a];
};
const dist = (a: Rgba, b: Rgba): number =>
  a[3] === 0 && b[3] === 0
    ? 0
    : Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]), Math.abs(a[2] - b[2]), Math.abs(a[3] - b[3]));

const pairs = (list: string[]): [string, string][] => list.flatMap((a) => list.map((b) => [a, b] as [string, string]));

const colorjs = (a: string, b: string, t: number, space: string, hue?: HueMethod): Rgba => {
  const m = Color.mix(a, b, t, { space, outputSpace: 'srgb', premultiplied: true, ...(hue ? { hue } : {}) });
  const [r, g, bl] = m.coords.map((v) => v ?? 0) as [number, number, number];
  return [r, g, bl, m.alpha ?? 1];
};

// Opaque results agree to float noise. Translucent ones drift by the library's 3-decimal alpha rounding, most at tiny alphas.
const OPAQUE_TOL = 1e-9;
const ALPHA_TOL = 5e-3;
const OPAQUE_PAIRS = pairs(OPAQUE).concat(
  RANDOM.filter((c) => c.length === 7)
    .slice(0, 20)
    .map((c, i, l) => [c, l[(i + 7) % l.length]!] as [string, string])
);
const TRANSLUCENT_PAIRS = pairs([...OPAQUE.slice(0, 6), ...TRANSLUCENT]).filter(
  ([a, b]) => a.length > 7 || b.length > 7
);

describe('mix: parity with color.js (CSS color-mix reference)', () => {
  for (const space of SPACES) {
    for (const [label, inputs, tol] of [
      ['opaque', OPAQUE_PAIRS, OPAQUE_TOL],
      ['translucent', TRANSLUCENT_PAIRS, ALPHA_TOL],
    ] as const) {
      it(`${space}, ${label}`, () => {
        let worst = 0;
        for (const [a, b] of inputs) {
          for (const t of RATIOS) {
            worst = Math.max(worst, dist(ours(colordx(a).mix(b, t, space)), colorjs(a, b, t, space)));
          }
        }
        expect(worst).toBeLessThan(tol);
      });
    }
  }

  for (const space of POLAR) {
    for (const hue of HUES) {
      it(`${space} ${hue} hue`, () => {
        let worst = 0;
        for (const [pairsOf, tol] of [
          [OPAQUE_PAIRS, OPAQUE_TOL],
          [TRANSLUCENT_PAIRS, ALPHA_TOL],
        ] as const) {
          for (const [a, b] of pairsOf) {
            if (
              hue === 'longer' &&
              (a.slice(0, 7) === b.slice(0, 7) || GRAYS.has(a.slice(0, 7)) || GRAYS.has(b.slice(0, 7)))
            )
              continue;
            for (const t of RATIOS) {
              const d = dist(ours(colordx(a).mix(b, t, { space, hue })), colorjs(a, b, t, space, hue));
              worst = Math.max(worst, d / tol);
            }
          }
        }
        expect(worst).toBeLessThan(1);
      });
    }
  }
});

// culori's interpolateWithPremultipliedAlpha leaves translucent stops premultiplied (blue at alpha 0.2 comes back as b = 5),
// so translucent cases are checked against color.js only.
// culori's D50 Lab matrices differ from CSS Color 4 by ~5e-6; color.js matches colordx to float noise there.
const culoriTol = (space: MixSpace): number => (space === 'lab' || space === 'lch' ? 1e-5 : OPAQUE_TOL);

describe('mix: parity with culori (opaque)', () => {
  const MODES: Partial<Record<MixSpace, string>> = {
    srgb: 'rgb',
    'srgb-linear': 'lrgb',
    oklab: 'oklab',
    oklch: 'oklch',
    lab: 'lab',
    lch: 'lch',
  };
  for (const space of SPACES) {
    it(`${space}`, () => {
      let worst = 0;
      for (const [a, b] of OPAQUE_PAIRS) {
        for (const t of RATIOS) {
          const ref = culoriRgb(interpolate([a, b], MODES[space] as 'rgb')(t))!;
          const r: Rgba = [ref.r, ref.g, ref.b, ref.alpha ?? 1];
          worst = Math.max(worst, dist(ours(colordx(a).mix(b, t, space)), r));
        }
      }
      expect(worst).toBeLessThan(culoriTol(space));
    });
  }
});

// chroma.js 3.3 gives achromatic colors a hue in oklch (black → blue at 10% comes out #27006e), so grays are skipped there.
describe('mix: parity with chroma.js and colord (opaque)', () => {
  const CHROMA: Partial<Record<MixSpace, string>> = { srgb: 'rgb', oklab: 'oklab', oklch: 'oklch' };
  for (const [space, mode] of Object.entries(CHROMA)) {
    it(`chroma ${mode}`, () => {
      let worst = 0;
      for (const [a, b] of pairs(OPAQUE)) {
        if (mode === 'oklch' && (GRAYS.has(a) || GRAYS.has(b))) continue;
        for (const t of RATIOS) {
          const [r, g, bl] = chroma.mix(a, b, t, mode as 'rgb').gl();
          worst = Math.max(worst, dist(clamped(colordx(a).mix(b, t, space as MixSpace)), [r, g, bl, 1]));
        }
      }
      expect(worst).toBeLessThan(2e-3);
    });
  }

  for (const space of ['rgb', 'lab'] as const) {
    it(`colord ${space} (colord rounds to bytes)`, () => {
      let worst = 0;
      for (const [a, b] of pairs(OPAQUE)) {
        for (const t of RATIOS) {
          const { r, g, b: bl } = colord(a).mix(b, t, space).toRgb();
          worst = Math.max(worst, dist(clamped(colordx(a).mix(b, t, space)), [r / 255, g / 255, bl / 255, 1]));
        }
      }
      expect(worst).toBeLessThan(0.6 / 255 + 1e-6);
    });
  }
});

describe('mix: palette helpers take the space', () => {
  it('tints/shades/tones/palette match mix in the same space', () => {
    for (const space of SPACES) {
      const c = colordx('#3498db');
      const check = (got: ReturnType<typeof colordx>[], to: string) => {
        got.forEach((x, i) => expect(x.toHex8()).toBe(c.mix(to, i / (got.length - 1), space).toHex8()));
      };
      check(c.tints(6, space), '#ffffff');
      check(c.shades(6, { space }), '#000000');
      check(c.tones(6, space), '#808080');
      check(c.palette(6, '#e74c3c', space), '#e74c3c');
    }
  });

  it('colord-style tints in lab match colord', () => {
    const got = colordx('#3498db')
      .tints(5, 'lab')
      .map((x) => x.toHex());
    const ref = colord('#3498db')
      .tints(5, 'lab')
      .map((x) => x.toHex());
    expect(got).toEqual(ref);
  });
});

describe('average: parity', () => {
  const groups = [
    ['#ff0000', '#0000ff'],
    ['#ff0000', '#00ff00', '#0000ff'],
    ['#3498db', '#e74c3c', '#2ecc71', '#f1c40f'],
    ['#808080', '#ff0000', '#ffffff'],
    RANDOM.slice(0, 8).map((c) => c.slice(0, 7)),
    RANDOM.slice(8, 20).map((c) => c.slice(0, 7)),
  ];
  const CULORI: Partial<Record<MixSpace, string>> = {
    srgb: 'rgb',
    'srgb-linear': 'lrgb',
    oklab: 'oklab',
    oklch: 'oklch',
    lab: 'lab',
    lch: 'lch',
  };

  for (const space of SPACES) {
    it(`culori ${space}`, () => {
      let worst = 0;
      for (const g of groups) {
        const ref = culoriRgb(culoriAverage(g, CULORI[space] as 'rgb'))!;
        worst = Math.max(worst, dist(ours(average(g, { space })), [ref.r, ref.g, ref.b, ref.alpha ?? 1]));
        const weights = g.map((_, i) => (i % 3) + 1);
        const repeated = g.flatMap((c, i) => Array<string>(weights[i]!).fill(c));
        const wref = culoriRgb(culoriAverage(repeated, CULORI[space] as 'rgb'))!;
        worst = Math.max(worst, dist(ours(average(g, { space, weights })), [wref.r, wref.g, wref.b, wref.alpha ?? 1]));
      }
      expect(worst).toBeLessThan(culoriTol(space));
    });
  }

  // chroma.js 3.3 averages oklch hue arithmetically (red + blue → green); its unreleased average-oklch-hue changeset fixes it.
  it('chroma.average, weighted and unweighted', () => {
    let worst = 0;
    for (const g of groups) {
      const weights = g.map((_, i) => i + 1);
      for (const [space, mode] of [
        ['oklab', 'oklab'],
        ['srgb', 'rgb'],
      ] as const) {
        for (const w of [undefined, weights]) {
          const [r, gg, b] = chroma.average(g, mode, w).gl();
          worst = Math.max(worst, dist(clamped(average(g, { space, weights: w })), [r, gg, b, 1]));
        }
      }
    }
    expect(worst).toBeLessThan(1e-3);
  });

  it('two colors average to their 50% mix, alpha included', () => {
    for (const space of SPACES) {
      for (const [a, b] of pairs([...OPAQUE.slice(0, 6), ...TRANSLUCENT.slice(0, 4)])) {
        expect(dist(ours(average([a, b], { space })), ours(colordx(a).mix(b, 0.5, space)))).toBeLessThan(1e-9);
      }
    }
  });
});

describe('fully transparent results', () => {
  it('mix falls back to unpremultiplied weights when both sides are transparent', () => {
    for (const space of SPACES) {
      const got = colordx('#ff000000').mix('#0000ff00', 0.25, space);
      expect(got.alpha()).toBe(0);
      expect(
        dist(
          [...ours(got).slice(0, 3), 1] as Rgba,
          [...ours(colordx('#ff0000').mix('#0000ff', 0.25, space)).slice(0, 3), 1] as Rgba
        )
      ).toBeLessThan(1e-9);
    }
  });

  it('average does the same', () => {
    for (const space of SPACES) {
      const got = average(['#ff000000', '#0000ff00'], { space, weights: [3, 1] });
      expect(got.alpha()).toBe(0);
      const ref = average(['#ff0000', '#0000ff'], { space, weights: [3, 1] });
      expect(dist([...ours(got).slice(0, 3), 1] as Rgba, ours(ref))).toBeLessThan(1e-9);
    }
  });

  it('a transparent side does not pull a rectangular mix (hue is not premultiplied, so polar spaces do turn)', () => {
    for (const space of SPACES.filter((x) => !POLAR.includes(x))) {
      expect(colordx('#3498db').mix('#ff000000', 0.7, space).alpha(0.3).toHex()).toBe(
        colordx('#3498db').alpha(0.3).toHex()
      );
    }
  });
});

describe('mix options are validated, never ignored', () => {
  it('throws on unknown spaces, bad hue methods and hue on rectangular spaces', () => {
    const c = colordx('#f00');
    expect(() => c.mix('#00f', 0.5, 'hsl' as never)).toThrow(new RangeError('mix: unknown space "hsl"'));
    expect(() => c.mix('#00f', 0.5, { space: 'oklch', hue: 'short' as never })).toThrow(
      new RangeError('mix: unknown hue method "short"')
    );
    expect(() => c.mix('#00f', 0.5, { space: 'oklab', hue: 'longer' })).toThrow(
      new RangeError('mix: hue method needs a polar space, got "oklab"')
    );
    expect(() => c.tints(3, '#00f' as never)).toThrow(new RangeError('tints: unknown space "#00f"'));
    expect(() => c.mix('#00f', 0.5, 'toString' as never)).toThrow(RangeError);
    expect(() => c.mix('#00f', 0.5, '__proto__' as never)).toThrow(RangeError);
    expect(() => c.tints(3, { r: 0, g: 0, b: 255 } as never)).toThrow(new TypeError('tints: unknown option "r"'));
    expect(() => c.mix('#00f', 0.5, ['oklch'] as never)).toThrow(new TypeError('mix: unknown option "0"'));
    expect(() => c.tints(3, colordx('#00f') as never)).toThrow(TypeError);
    expect(() => c.mix('#00f', 0.5, 5 as never)).toThrow(TypeError);
    expect(() => average(['#f00', '#00f'], { weights: ['1', '3'] as never })).toThrow(RangeError);
    expect(() => average(['#f00', '#00f'], { weights: [1e308, 1e308] })).toThrow(
      new RangeError('average: weights are too large')
    );
    expect(() => average([], {})).toThrow(RangeError);
    expect(() => average(['#f00'], { weights: [1, 2] })).toThrow(RangeError);
    expect(() => average(['#f00', '#00f'], { weights: [0, 0] })).toThrow(RangeError);
    expect(() => average(['#f00', '#00f'], { weights: [1, -1] })).toThrow(RangeError);
    expect(() => average(['#f00', 'nope'])).toThrow(RangeError);
  });

  it('mixOklch still treats a null hue as the default', () => {
    expect(
      colordx('#f00')
        .mixOklch('#00f', 0.5, { hue: null as never })
        .toHex()
    ).toBe(colordx('#f00').mixOklch('#00f', 0.5).toHex());
  });

  it('an empty options object is the default', () => {
    expect(colordx('#f00').mix('#00f', 0.3, {}).toHex8()).toBe(colordx('#f00').mix('#00f', 0.3).toHex8());
  });

  it('average of evenly spread hues has no hue to pick', () => {
    const got = average(['oklch(0.7 0.1 0)', 'oklch(0.7 0.1 120)', 'oklch(0.7 0.1 240)'], { space: 'oklch' });
    expect(got.toOklch(3).h).toBe(0);
  });

  it('rgb is an alias of srgb, matching colord', () => {
    expect(colordx('#f00').mix('#00f', 0.3, 'rgb').toHex8()).toBe(colordx('#f00').mix('#00f', 0.3).toHex8());
  });

  it('the aliases match the space option', () => {
    for (const [a, b] of pairs(OPAQUE.slice(0, 6))) {
      expect(colordx(a).mixOklab(b, 0.3).toHex8()).toBe(colordx(a).mix(b, 0.3, 'oklab').toHex8());
      expect(colordx(a).mixLab(b, 0.3).toHex8()).toBe(colordx(a).mix(b, 0.3, 'lab').toHex8());
      expect(colordx(a).mixOklch(b, 0.3, { hue: 'longer' }).toHex8()).toBe(
        colordx(a).mix(b, 0.3, { space: 'oklch', hue: 'longer' }).toHex8()
      );
    }
  });
});
