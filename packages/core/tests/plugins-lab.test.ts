import { beforeAll, describe, expect, it } from 'vitest';
import { labDeltaE2000 as deltaE2000, rgbToLabD65 } from '../src/colorModels/lab.js';
import type { LabColor } from '../src/types.js';
import { colordx, extend, getFormat, inGamutSrgb } from '../src/index.js';
import cmyk from '../src/plugins/cmyk.js';
import lab from '../src/plugins/lab.js';
import lch from '../src/plugins/lch.js';

beforeAll(() => {
  extend([lab, lch, cmyk]);
});

const inputs = ['#ff0000', '#00ff00', '#0000ff', '#ffffff', '#000000', '#c06060'];

describe('D50 white point', () => {
  it('white is exactly lab(100 0 0)', () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    expect((colordx('#fff') as any).toLab(12)).toEqual({ l: 100, a: 0, b: 0, alpha: 1, colorSpace: 'lab' });
  });
});

describe('toLab round-trip', () => {
  it.each(inputs)('%s', (input) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const lab = (colordx(input) as any).toLab();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const result = (colordx(lab) as any).toHex();
    expect(result).toBe(colordx(input).toHex());
  });
});

describe('toXyz round-trip', () => {
  it.each(inputs)('%s', (input) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const xyz = (colordx(input) as any).toXyz();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const result = (colordx(xyz) as any).toHex();
    expect(result).toBe(colordx(input).toHex());
  });
});

describe('toLch round-trip', () => {
  it.each(inputs)('%s', (input) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const lch = (colordx(input) as any).toLch();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const result = (colordx(lch) as any).toHex();
    expect(result).toBe(colordx(input).toHex());
  });
});

describe('LCH string parsing', () => {
  it('round-trips through toLchString', () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    expect(colordx((colordx('#ff0000') as any).toLchString()).toHex()).toBe('#ff0000');
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    expect(colordx((colordx('#0000ff') as any).toLchString()).toHex()).toBe('#0000ff');
  });

  it('toLchString hue is none for achromatic colors', () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    expect((colordx('#ffffff') as any).toLchString()).toMatch(/lch\([\d.]+ [\d.]+ none\)/);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    expect((colordx('#000000') as any).toLchString()).toMatch(/lch\([\d.]+ [\d.]+ none\)/);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    expect((colordx('#808080') as any).toLchString()).toMatch(/lch\([\d.]+ [\d.]+ none\)/);
  });

  it('toLchString chromatic colors output real hue, not none', () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    expect((colordx('#ff0000') as any).toLchString()).not.toMatch(/none/);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    expect((colordx('#0000ff') as any).toLchString()).not.toMatch(/none/);
  });

  it('achromatic toLchString round-trips via none hue', () => {
    for (const hex of ['#ffffff', '#000000', '#808080']) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const str = (colordx(hex) as any).toLchString();
      expect(str).toMatch(/none/);
      expect(colordx(str).toHex()).toBe(hex);
    }
  });

  it('parses lch string with alpha as percentage', () => {
    expect(colordx('lch(50% 50 180 / 50%)').alpha()).toBeCloseTo(0.5, 2);
  });

  it('parses lch string with alpha decimal', () => {
    expect(colordx('lch(50% 50 180 / 0.5)').alpha()).toBeCloseTo(0.5, 2);
  });
});

describe('Lab string parsing', () => {
  it('round-trips through toLabString', () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    expect(colordx((colordx('#ff0000') as any).toLabString()).toHex()).toBe('#ff0000');
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    expect(colordx((colordx('#0000ff') as any).toLabString()).toHex()).toBe('#0000ff');
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    expect(colordx((colordx('#000000') as any).toLabString()).toHex()).toBe('#000000');
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    expect(colordx((colordx('#ffffff') as any).toLabString()).toHex()).toBe('#ffffff');
  });

  it('parses known lab string directly', () => {
    expect(colordx('lab(54.29% 80.8 69.89)').toHex()).toBe('#ff0000');
  });

  it('parses lab string with alpha as decimal', () => {
    expect(colordx('lab(54.29% 80.8 69.89 / 0.5)').alpha()).toBeCloseTo(0.5, 2);
  });

  it('parses lab string with alpha as percentage', () => {
    expect(colordx('lab(54.29% 80.8 69.89 / 50%)').alpha()).toBeCloseTo(0.5, 2);
  });

  it('toLabString produces a parseable string for all primaries', () => {
    for (const hex of inputs) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const str = (colordx(hex) as any).toLabString();
      expect(colordx(str).isValid()).toBe(true);
      expect(colordx(str).toHex()).toBe(colordx(hex).toHex());
    }
  });
});

describe('toCmyk round-trip', () => {
  it.each(inputs)('%s', (input) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    expect(colordx((colordx(input) as any).toCmyk()).toHex()).toBe(colordx(input).toHex());
  });
});

describe('CMYK black (k=100 edge case)', () => {
  it('pure black has c=m=y=0, k=100', () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    expect((colordx('#000000') as any).toCmyk()).toEqual({ c: 0, m: 0, y: 0, k: 100, alpha: 1 });
  });
});

describe('CMYK string parsing', () => {
  it('parses device-cmyk string with percentages', () => {
    expect(colordx('device-cmyk(0% 100% 100% 0%)').toHex()).toBe('#ff0000');
    expect(colordx('device-cmyk(100% 0% 100% 0%)').toHex()).toBe('#00ff00');
    expect(colordx('device-cmyk(100% 100% 0% 0%)').toHex()).toBe('#0000ff');
  });

  it('parses device-cmyk string with fractional values', () => {
    expect(colordx('device-cmyk(0 1 1 0)').toHex()).toBe('#ff0000');
  });

  it('parses device-cmyk string with alpha', () => {
    expect(colordx('device-cmyk(0% 100% 100% 0% / 0.5)').alpha()).toBe(0.5);
    expect(colordx('device-cmyk(0% 100% 100% 0% / 50%)').alpha()).toBeCloseTo(0.5, 2);
  });

  it('round-trips through toCmykString', () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    expect(colordx((colordx('#ff0000') as any).toCmykString()).toHex()).toBe('#ff0000');
  });
});

describe('delta', () => {
  it('same color returns 0', () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    expect((colordx('#ff0000') as any).delta('#ff0000')).toBe(0);
  });

  it('defaults to white', () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const d = colordx('#000000') as any;
    expect(d.delta()).toBeCloseTo(d.delta('#fff'), 5);
  });

  it('black vs white is max distance', () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    expect((colordx('#000000') as any).delta('#ffffff')).toBeGreaterThan(0.9);
  });

  it('different colors have non-zero delta', () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    expect((colordx('#ff0000') as any).delta('#0000ff')).toBeGreaterThan(0);
  });

  it('achromatic color1 covers h1p=0 branch (a1p=0 && b1=0)', () => {
    // Gray has a=0, b=0 in Lab → h1p short-circuits to 0
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    expect((colordx('#808080') as any).delta('#ff0000')).toBeGreaterThan(0);
  });

  it('blue color1 covers negative hue angle branch', () => {
    // Blue has negative Lab b → atan2 returns negative angle → h1p < 0 → h1p + 360
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    expect((colordx('#0000ff') as any).delta('#ff0000')).toBeGreaterThan(0);
  });

  it('blue vs yellow covers absDh > 180 && h2 <= h1 branch', () => {
    // Blue h≈306°, yellow h≈100° → |306-100|=206>180, h2(100)<=h1(306) → dhp+=360
    // Also h1+h2=406>=360 → Hm-360 branch
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    expect((colordx('#0000ff') as any).delta('#ffff00')).toBeGreaterThan(0);
  });
});

describe('Lab object parsing edge cases', () => {
  it('rejects {l,a,b,r} — "r" key disqualifies both OKLab and Lab parsers', () => {
    // parseOklabObject checks 'r' in input → null; parseLabObject checks colorSpace → null
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    expect(colordx({ l: 50, a: 25, b: -10, alpha: 1, r: 255 } as any).isValid()).toBe(false);
  });

  it('clamps branded Lab object with NaN alpha to 0', () => {
    // colorSpace:'lab' routes to parseLabObject; NaN alpha → sanitize → 0 → clamp → 0
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const c = colordx({ l: 50, a: 25, b: -10, alpha: NaN, colorSpace: 'lab' } as any);
    expect(c.isValid()).toBe(true);
    expect(c.alpha()).toBe(0);
  });
});

describe('LCH object parsing edge cases', () => {
  it('clamps branded LCH object with NaN alpha to 0', () => {
    // colorSpace:'lch' routes to parseLchObject; NaN alpha → sanitize → 0 → clamp → 0
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const c = colordx({ l: 50, c: 30, h: 180, alpha: NaN, colorSpace: 'lch' } as any);
    expect(c.isValid()).toBe(true);
    expect(c.alpha()).toBe(0);
  });

  it('clamps negative chroma to 0 (achromatic)', () => {
    // clampLch applies Math.max(0, c); negative C → 0 → Lab a=b=0 → achromatic gray
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const neg = colordx({ l: 50, c: -30, h: 180, alpha: 1, colorSpace: 'lch' } as any);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const zero = colordx({ l: 50, c: 0, h: 0, alpha: 1, colorSpace: 'lch' } as any);
    expect(neg.toHex()).toBe(zero.toHex());
  });
});

describe('Lab colorSpace branding', () => {
  it('branded { colorSpace: "lab" } round-trips white and black', () => {
    // CIE Lab: L*=100 is white, L*=0 is black
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    expect(colordx({ l: 100, a: 0, b: 0, alpha: 1, colorSpace: 'lab' } as any).toHex()).toBe('#ffffff');
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    expect(colordx({ l: 0, a: 0, b: 0, alpha: 1, colorSpace: 'lab' } as any).toHex()).toBe('#000000');
  });

  it('L* is clamped to [0, 100] — L=150 maps to white', () => {
    // Old clamp was 0–400 (incorrect); now 0–100 per the CIE Lab spec
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const c = colordx({ l: 150, a: 0, b: 0, alpha: 1, colorSpace: 'lab' } as any);
    expect(c.toHex()).toBe('#ffffff');
  });

  it('unbranded { l, a, b } without colorSpace is parsed as OKLab, not CIE Lab', () => {
    // parseLabObject now requires colorSpace:'lab'; plain objects fall through to parseOklabObject
    // OKLab L=0.5 ≠ CIE Lab L=0.5 — they produce different grays
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const asOklab = colordx({ l: 0.5, a: 0, b: 0, alpha: 1 } as any);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const asCieLab = colordx({ l: 0.5, a: 0, b: 0, alpha: 1, colorSpace: 'lab' } as any);
    expect(asOklab.isValid()).toBe(true);
    // OKLab (0.5,0,0) is a much darker gray than CIE Lab (0.5,0,0)
    expect(asOklab.toHex()).not.toBe(asCieLab.toHex());
  });
});

describe('LCH colorSpace branding', () => {
  it('branded { colorSpace: "lch" } round-trips primary colors', () => {
    for (const hex of ['#ff0000', '#00ff00', '#0000ff', '#ffffff', '#000000']) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const lchObj = (colordx(hex) as any).toLch();
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      expect((colordx(lchObj) as any).toHex()).toBe(colordx(hex).toHex());
    }
  });

  it('unbranded { l, c, h } without colorSpace is parsed as OKLCH, not CIE LCH', () => {
    // parseLchObject requires colorSpace:'lch'; plain {l,c,h} routes to parseOklchObject
    // OKLCH l=0.5 ≠ CIE LCH l=50 — different color spaces, different output
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const asOklch = colordx({ l: 0.5, c: 0.1, h: 180, alpha: 1 } as any);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const asCieLch = colordx({ l: 50, c: 10, h: 180, alpha: 1, colorSpace: 'lch' } as any);
    expect(asOklch.isValid()).toBe(true);
    expect(asOklch.toHex()).not.toBe(asCieLch.toHex());
  });
});

describe('toCmykString with alpha', () => {
  it('includes alpha in output when color has alpha < 1', () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const str = (colordx({ r: 255, g: 0, b: 0, alpha: 0.5 }) as any).toCmykString();
    expect(str).toMatch(/\/ 0\.5/);
  });
});

const extendedInputs = ['#ff8800', '#8800ff', '#00ffff', '#ff00ff', '#808080'];

describe('toLab: extended inputs round-trip', () => {
  it.each(extendedInputs)('%s', (input) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const lab = (colordx(input) as any).toLab();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    expect((colordx(lab) as any).toHex()).toBe(colordx(input).toHex());
  });
});

describe('Lab value properties', () => {
  it('L* for white is near 100', () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    expect((colordx('#ffffff') as any).toLab().l).toBeCloseTo(100, 0);
  });

  it('L* for black is near 0', () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    expect((colordx('#000000') as any).toLab().l).toBeCloseTo(0, 0);
  });

  it('L* increases from dark to light grays', () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const lDark = (colordx('#333333') as any).toLab().l;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const lMid = (colordx('#808080') as any).toLab().l;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const lLight = (colordx('#cccccc') as any).toLab().l;
    expect(lMid).toBeGreaterThan(lDark);
    expect(lLight).toBeGreaterThan(lMid);
  });

  it('a* and b* are near 0 for achromatic colors', () => {
    for (const c of ['#000000', '#808080', '#ffffff']) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const lab = (colordx(c) as any).toLab();
      expect(Math.abs(lab.a)).toBeLessThan(1);
      expect(Math.abs(lab.b)).toBeLessThan(1);
    }
  });
});

describe('toLch: extended inputs round-trip', () => {
  it.each(extendedInputs)('%s', (input) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const lch = (colordx(input) as any).toLch();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    expect((colordx(lch) as any).toHex()).toBe(colordx(input).toHex());
  });
});

describe('LCH value properties', () => {
  it('C* for achromatic grays is near 0', () => {
    for (const c of ['#000000', '#808080', '#ffffff']) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      expect((colordx(c) as any).toLch().c).toBeCloseTo(0, 0);
    }
  });

  it('H for LCH is in [0, 360) for chromatic colors', () => {
    for (const c of [...inputs, ...extendedInputs]) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const lch = (colordx(c) as any).toLch();
      if (lch.c > 1) {
        expect(lch.h).toBeGreaterThanOrEqual(0);
        expect(lch.h).toBeLessThan(360);
      }
    }
  });
});

describe('CMYK: extended inputs round-trip', () => {
  it.each(extendedInputs)('%s', (input) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    expect(colordx((colordx(input) as any).toCmyk()).toHex()).toBe(colordx(input).toHex());
  });
});

describe('CMYK: known primary values', () => {
  it('white has c=m=y=k=0', () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const cmyk = (colordx('#ffffff') as any).toCmyk();
    expect(cmyk.c).toBe(0);
    expect(cmyk.m).toBe(0);
    expect(cmyk.y).toBe(0);
    expect(cmyk.k).toBe(0);
  });

  it('pure red is c=0, m=100, y=100, k=0', () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const cmyk = (colordx('#ff0000') as any).toCmyk();
    expect(cmyk.c).toBe(0);
    expect(cmyk.m).toBe(100);
    expect(cmyk.y).toBe(100);
    expect(cmyk.k).toBe(0);
  });

  it('pure green (#00ff00) is c=100, m=0, y=100, k=0', () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const cmyk = (colordx('#00ff00') as any).toCmyk();
    expect(cmyk.c).toBe(100);
    expect(cmyk.m).toBe(0);
    expect(cmyk.y).toBe(100);
    expect(cmyk.k).toBe(0);
  });

  it('pure blue is c=100, m=100, y=0, k=0', () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const cmyk = (colordx('#0000ff') as any).toCmyk();
    expect(cmyk.c).toBe(100);
    expect(cmyk.m).toBe(100);
    expect(cmyk.y).toBe(0);
    expect(cmyk.k).toBe(0);
  });
});

describe('delta: additional cases', () => {
  it('is approximately symmetric (delta(a,b) ≈ delta(b,a))', () => {
    const ab = (colordx('#ff0000') as any).delta('#0000ff');
    const ba = (colordx('#0000ff') as any).delta('#ff0000');
    expect(Math.abs(ab - ba)).toBeLessThan(0.01);
  });

  it('returns 0 for same color', () => {
    expect((colordx('#00ff00') as any).delta('#00ff00')).toBe(0);
    expect((colordx('#808080') as any).delta('#808080')).toBe(0);
  });

  it('is very small for barely-different colors', () => {
    expect((colordx('#ff0000') as any).delta('#fe0000')).toBeLessThan(0.05);
  });

  it('is large for black vs white', () => {
    expect((colordx('#ffffff') as any).delta('#000000')).toBeGreaterThan(0.5);
  });

  it('delta is non-negative for all color pairs', () => {
    const pairs: [string, string][] = [
      ['#ff0000', '#0000ff'],
      ['#ffffff', '#000000'],
      ['#808080', '#ffffff'],
      ['#ff8800', '#0000ff'],
    ];
    for (const [a, b] of pairs) {
      expect((colordx(a) as any).delta(b)).toBeGreaterThanOrEqual(0);
    }
  });
});

describe('mixLab', () => {
  it('black + white at 50% gives Lab mid-gray (#777777)', () => {
    expect((colordx('#000000') as any).mixLab('#ffffff').toHex()).toBe('#777777');
  });

  it('differs from sRGB mix (#808080)', () => {
    expect((colordx('#000000') as any).mixLab('#ffffff').toHex()).not.toBe('#808080');
  });

  it('at weight=0 returns original color', () => {
    expect((colordx('#ff0000') as any).mixLab('#0000ff', 0).toHex()).toBe('#ff0000');
  });

  it('at weight=1 returns target color', () => {
    expect((colordx('#ff0000') as any).mixLab('#0000ff', 1).toHex()).toBe('#0000ff');
  });

  it('blends alpha channels', () => {
    const mixed = (colordx({ r: 255, g: 0, b: 0, alpha: 1 }) as any).mixLab({ r: 0, g: 0, b: 255, alpha: 0 }, 0.5);
    expect(mixed.alpha()).toBe(0.5);
  });
});

describe('Lab white/black ground truth (CSS Color 4 D50)', () => {
  it('white is Lab(100, 0, 0)', () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const lab = (colordx('#ffffff') as any).toLab();
    expect(lab.l).toBeCloseTo(100, 1);
    expect(Math.abs(lab.a)).toBeLessThan(0.05);
    expect(Math.abs(lab.b)).toBeLessThan(0.05);
  });

  it('black is Lab(0, 0, 0)', () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const lab = (colordx('#000000') as any).toLab();
    expect(lab.l).toBeCloseTo(0, 1);
    expect(Math.abs(lab.a)).toBeLessThan(0.05);
    expect(Math.abs(lab.b)).toBeLessThan(0.05);
  });

  it('neutral grays have a*≈0, b*≈0', () => {
    for (const hex of ['#1a1a1a', '#333333', '#808080', '#cccccc']) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const lab = (colordx(hex) as any).toLab();
      expect(Math.abs(lab.a)).toBeLessThan(0.1);
      expect(Math.abs(lab.b)).toBeLessThan(0.1);
    }
  });

  it('sRGB red has L*≈53, strongly positive a* and b*', () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const lab = (colordx('#ff0000') as any).toLab();
    expect(lab.l).toBeCloseTo(54.3, 0); // D50-adapted (D65 would be ~53.2)
    expect(lab.a).toBeGreaterThan(70);
    expect(lab.b).toBeGreaterThan(40);
  });

  it('sRGB blue has strongly negative b*', () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const lab = (colordx('#0000ff') as any).toLab();
    expect(lab.b).toBeLessThan(-80);
  });
});

// Sharma (2005) CIEDE2000 reference test vectors
// https://www.ece.rochester.edu/~gsharma/ciede2000/ciede2000noteCRNA.pdf
describe('deltaE2000 Sharma 2005 reference vectors', () => {
  const mkLab = (l: number, a: number, b: number): LabColor => ({ l, a, b, alpha: 1, colorSpace: 'lab' });

  const cases: [LabColor, LabColor, number][] = [
    [mkLab(50.0000,  2.6772, -79.7751), mkLab(50.0000,  0.0000, -82.7485), 2.0425],
    [mkLab(50.0000,  3.1571, -77.2803), mkLab(50.0000,  0.0000, -82.7485), 2.8615],
    [mkLab(50.0000,  2.8361, -74.0200), mkLab(50.0000,  0.0000, -82.7485), 3.4412],
    [mkLab(50.0000, -1.3802, -84.2814), mkLab(50.0000,  0.0000, -82.7485), 1.0000],
    [mkLab(50.0000, -1.1848, -84.8006), mkLab(50.0000,  0.0000, -82.7485), 1.0000],
    [mkLab(50.0000, -0.9009, -85.5211), mkLab(50.0000,  0.0000, -82.7485), 1.0000],
    [mkLab(50.0000,  0.0000,   0.0000), mkLab(50.0000, -1.0000,  2.0000),  2.3669],
    [mkLab(50.0000, -1.0000,   2.0000), mkLab(50.0000,  0.0000,  0.0000),  2.3669],
    [mkLab(50.0000,  2.4900,  -0.0010), mkLab(50.0000, -2.4900,  0.0009),  7.1792],
    [mkLab(50.0000,  2.4900,  -0.0010), mkLab(50.0000, -2.4900,  0.0010),  7.1792],
    [mkLab(50.0000,  2.4900,  -0.0010), mkLab(50.0000, -2.4900,  0.0011),  7.2195],
    [mkLab(50.0000,  2.4900,  -0.0010), mkLab(50.0000, -2.4900,  0.0012),  7.2195],
    [mkLab(50.0000, -0.0010,   2.4900), mkLab(50.0000,  0.0009, -2.4900),  4.8045],
    [mkLab(50.0000, -0.0010,   2.4900), mkLab(50.0000,  0.0010, -2.4900),  4.8045],
    [mkLab(50.0000, -0.0010,   2.4900), mkLab(50.0000,  0.0011, -2.4900),  4.7461],
    [mkLab(50.0000,  2.5000,   0.0000), mkLab(50.0000,  0.0000, -2.5000),  4.3065],
    [mkLab(50.0000,  2.5000,   0.0000), mkLab(73.0000,  25.0000, -18.0000), 27.1492],
    [mkLab(50.0000,  2.5000,   0.0000), mkLab(61.0000, -5.0000,  29.0000), 22.8977],
    [mkLab(50.0000,  2.5000,   0.0000), mkLab(56.0000, -27.0000, -3.0000), 31.9030],
    [mkLab(50.0000,  2.5000,   0.0000), mkLab(58.0000, 24.0000,  15.0000), 19.4535],
    [mkLab(50.0000,  2.5000,   0.0000), mkLab(50.0000,  3.1736,  0.5854),   1.0000],
    [mkLab(50.0000,  2.5000,   0.0000), mkLab(50.0000,  3.2972,  0.0000),   1.0000],
    [mkLab(50.0000,  2.5000,   0.0000), mkLab(50.0000,  1.8634,  0.5757),   1.0000],
    [mkLab(50.0000,  2.5000,   0.0000), mkLab(50.0000,  3.2592,  0.3350),   1.0000],
    [mkLab(60.2574, -34.0099,  36.2677), mkLab(60.4626, -34.1751, 39.4387), 1.2644],
    [mkLab(63.0109, -31.0961,  -5.8663), mkLab(62.8187, -29.7946, -4.0864), 1.2630],
    [mkLab(61.2901,  3.7196,  -5.3901), mkLab(61.4292,  2.2480,  -4.9620),  1.8731],
    [mkLab(35.0831, -44.1164,   3.7933), mkLab(35.0232, -40.0716,  1.5901), 1.8645],
    [mkLab(22.7233,  20.0904, -46.6940), mkLab(23.0331, 14.9730, -42.5619), 2.0373],
    [mkLab(36.4612,  47.8580,  18.3852), mkLab(36.2715, 50.5065,  21.2231), 1.4146],
    [mkLab(90.8027,  -2.0831,   1.4410), mkLab(91.1528, -1.6435,   0.0447), 1.4441],
    [mkLab(90.9257,  -0.5406,  -0.9208), mkLab(88.6381, -0.8985, -0.7239),  1.5381],
    [mkLab( 6.7747,  -0.2908,  -2.4247), mkLab( 5.8714,  -0.0985, -2.2286), 0.6377],
    [mkLab( 2.0776,   0.0795,  -1.1350), mkLab( 0.9033,  -0.0636, -0.5514), 0.9082],
  ];

  it.each(cases.map((c, i) => [i + 1, ...c] as [number, LabColor, LabColor, number]))(
    'pair %i: ΔE2000 ≈ %f',
    (_i, lab1, lab2, expected) => {
      expect(deltaE2000(lab1, lab2)).toBeCloseTo(expected, 4);
    },
  );
});

describe('XYZ D50 white point (CSS Color 4)', () => {
  it('white maps to XYZ D50 ≈ (96.43, 100, 82.51)', () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const xyz = (colordx('#ffffff') as any).toXyz();
    expect(xyz.x).toBeCloseTo(96.43, 0);
    expect(xyz.y).toBeCloseTo(100, 0);
    expect(xyz.z).toBeCloseTo(82.51, 0);
  });

  it('toXyzString emits xyz-d50 (not xyz-d65)', () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    expect((colordx('#ff0000') as any).toXyzString()).toMatch(/^color\(xyz-d50 /);
  });

  it('toXyzString emits CSS 0–1 channels while toXyz stays on the 0–100 object scale', () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const c = colordx('#ffffff') as any;
    expect(c.toXyz()).toEqual({ x: 96.43, y: 100, z: 82.51, alpha: 1 });
    expect(c.toXyzString()).toBe('color(xyz-d50 0.9643 1 0.8251)');
    expect(c.toXyzString(2)).toBe('color(xyz-d50 0.96 1 0.83)');
  });

  it('parses CSS-scale color(xyz-d50 …) numbers and percentages', () => {
    expect(colordx('color(xyz-d50 0.9643 1 0.8251)').toHex()).toBe('#ffffff');
    expect(colordx('color(xyz-d50 96.43% 100% 82.51%)').toHex()).toBe('#ffffff');
    expect(colordx('color(xyz-d50 0.4361 0.2225 0.0139)').toHex()).toBe('#ff0000');
    expect(colordx('color(xyz-d50 0 0 0)').toHex()).toBe('#000000');
    expect(colordx('color(xyz-d50 none none none)').toHex()).toBe('#000000');
  });

  it('XYZ D50 string round-trip preserves RGB exactly', () => {
    for (const hex of ['#ff0000', '#00ff00', '#0000ff', '#ffffff', '#3b82f6', '#c06060']) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      expect(colordx((colordx(hex) as any).toXyzString(6)).toHex()).toBe(hex);
    }
  });

  it('XYZ round-trip preserves RGB within ±1', () => {
    for (const hex of ['#ff0000', '#00ff00', '#0000ff', '#c06060', '#3b82f6']) {
      const orig = colordx(hex).toRgb();
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const xyz = (colordx(hex) as any).toXyz();
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const back = (colordx(xyz) as any).toRgb();
      expect(Math.abs(orig.r - back.r)).toBeLessThanOrEqual(1);
      expect(Math.abs(orig.g - back.g)).toBeLessThanOrEqual(1);
      expect(Math.abs(orig.b - back.b)).toBeLessThanOrEqual(1);
    }
  });
});

describe('XYZ D65 (CSS Color 4, screen-native, no Bradford adaptation)', () => {
  it('white maps to XYZ D65 ≈ (95.05, 100, 108.88)', () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const xyz = (colordx('#ffffff') as any).toXyzD65();
    expect(xyz.x).toBeCloseTo(95.05, 0);
    expect(xyz.y).toBeCloseTo(100, 0);
    expect(xyz.z).toBeCloseTo(108.88, 0);
  });

  it('red maps to XYZ D65 ≈ (41.24, 21.26, 1.93)', () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const xyz = (colordx('#ff0000') as any).toXyzD65();
    expect(xyz.x).toBeCloseTo(41.24, 1);
    expect(xyz.y).toBeCloseTo(21.26, 1);
    expect(xyz.z).toBeCloseTo(1.93, 1);
    expect(xyz.colorSpace).toBe('xyz-d65');
  });

  it('object return carries colorSpace discriminant', () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    expect((colordx('#00ff00') as any).toXyzD65().colorSpace).toBe('xyz-d65');
  });

  it('toXyzD65String emits color(xyz-d65 ...)', () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    expect((colordx('#ff0000') as any).toXyzD65String()).toMatch(/^color\(xyz-d65 /);
  });

  it('toXyzD65String includes alpha when < 1', () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const str = (colordx('rgb(255 0 0 / 0.5)') as any).toXyzD65String();
    expect(str).toMatch(/ \/ 0\.5\)$/);
  });

  it('toXyzD65String emits CSS 0–1 channels (white ≈ 0.95046 1 1.08906)', () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    expect((colordx('#ffffff') as any).toXyzD65String()).toBe('color(xyz-d65 0.95046 1 1.08906)');
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    expect((colordx('#ff0000') as any).toXyzD65String()).toBe('color(xyz-d65 0.41239 0.21264 0.01933)');
  });

  it('parses CSS-scale color(xyz-d65 …) numbers and percentages', () => {
    expect(colordx('color(xyz-d65 0.9505 1 1.089)').toHex()).toBe('#ffffff');
    expect(colordx('color(xyz-d65 95.05% 100% 108.9%)').toHex()).toBe('#ffffff');
    expect(colordx('color(xyz-d65 0.4124 0.2126 0.0193)').toHex()).toBe('#ff0000');
    // Legacy 0–100 numbers are 100× too bright and must not parse as white.
    expect(inGamutSrgb('color(xyz-d65 95.05 100 108.9)')).toBe(false);
  });

  it('XYZ D65 round-trip (object) preserves RGB within ±1', () => {
    for (const hex of ['#ff0000', '#00ff00', '#0000ff', '#ffffff', '#000000', '#c06060', '#3b82f6']) {
      const orig = colordx(hex).toRgb();
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const xyz = (colordx(hex) as any).toXyzD65();
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const back = (colordx(xyz) as any).toRgb();
      expect(Math.abs(orig.r - back.r)).toBeLessThanOrEqual(1);
      expect(Math.abs(orig.g - back.g)).toBeLessThanOrEqual(1);
      expect(Math.abs(orig.b - back.b)).toBeLessThanOrEqual(1);
    }
  });

  it('XYZ D65 round-trip (string) preserves RGB within ±1', () => {
    for (const hex of ['#ff0000', '#00ff00', '#0000ff', '#ffffff', '#3b82f6']) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const str = (colordx(hex) as any).toXyzD65String(6);
      expect(colordx(str).toHex()).toBe(hex);
    }
  });

  it('XYZ D65 and D50 produce different values for chromatic colors', () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const d50 = (colordx('#ff0000') as any).toXyz();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const d65 = (colordx('#ff0000') as any).toXyzD65();
    expect(Math.abs(d50.x - d65.x)).toBeGreaterThan(0.5);
    expect(Math.abs(d50.z - d65.z)).toBeGreaterThan(0.3);
  });

  it('object without colorSpace parses as D50 (not D65)', () => {
    // { x, y, z } without discriminant keeps backward-compat as D50
    // D65 object parser requires explicit colorSpace: 'xyz-d65'
    // So D50 red values should give red, D65 red values should NOT.
    expect(colordx({ x: 43.61, y: 22.25, z: 1.39 }).toHex()).toBe('#ff0000');
    expect(colordx({ x: 41.24, y: 21.26, z: 1.93 }).toHex()).not.toBe('#ff0000');
  });
});

describe('color(xyz) alias of xyz-d65', () => {
  it('parses the same as xyz-d65', () => {
    expect(colordx('color(xyz 0.4124 0.2126 0.0193)').toHex()).toBe('#ff0000');
    expect(colordx('color(xyz 0.4124 0.2126 0.0193)').toRgb()).toEqual(
      colordx('color(xyz-d65 0.4124 0.2126 0.0193)').toRgb()
    );
    expect(colordx('color(XYZ 0.4124 0.2126 0.0193 / 0.5)').toHex8()).toBe('#ff000080');
  });

  it('reports xyz-d65 format', () => {
    expect(getFormat('color(xyz 0.4124 0.2126 0.0193)')).toBe('xyz-d65');
  });

  it('inGamutSrgb sees the alias', () => {
    expect(inGamutSrgb('color(xyz 0.4124 0.2126 0.0193)')).toBe(true);
    expect(inGamutSrgb('color(xyz 0.8 0.2126 0.0193)')).toBe(false);
  });

  it('rejects near-misses', () => {
    expect(colordx('color(xyz1 0 0)').isValid()).toBe(false);
    expect(colordx('color(xyz-d 1 0 0)').isValid()).toBe(false);
  });
});
