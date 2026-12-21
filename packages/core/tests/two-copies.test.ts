import { beforeAll, describe, expect, it, vi } from 'vitest';
import { Colordx, colordx, nearest } from '../src/index.js';
import tinycolor from '../src/tinycolor.js';

let other: typeof import('../src/index.js');

beforeAll(async () => {
  vi.resetModules();
  other = await import('../src/index.js');
});

describe('an instance from another copy of the library', () => {
  it('is read with its unclamped channels and alpha', () => {
    const foreign = other.colordx('oklch(0.7 0.3 150 / 0.4)');
    expect(foreign).not.toBeInstanceOf(Colordx);
    const own = colordx(foreign);
    expect(own).toBeInstanceOf(Colordx);
    expect(own.toOklchString()).toBe(foreign.toOklchString());
    expect(own.isEqual(foreign)).toBe(true);
  });

  it('stays invalid when it was invalid', () => {
    expect(colordx(other.colordx('nope')).isValid()).toBe(false);
  });

  it('works as an argument', () => {
    expect(colordx('#ff000080').over(other.colordx('#fff')).toHex()).toBe(colordx('#ff000080').over('#fff').toHex());
    const blue = other.colordx('#00f');
    expect(nearest('#0000ee', [other.colordx('#f00'), blue])).toBe(blue);
  });

  it('is accepted by the tinycolor shim', () => {
    expect(tinycolor(other.colordx('#3498db') as never).toHexString()).toBe('#3498db');
  });

  it('is accepted by the tinycolor shim from a version without _srgbRgb', () => {
    const c = other.colordx('#3498db80');
    const old = { _rawRgb: () => c._rawRgb(), isValid: () => true, alpha: () => c.alpha() };
    expect(tinycolor(old as never).toHex8String()).toBe('#3498db80');
  });

  it.each([
    ['no isValid', { _rawRgb: () => ({ r: 1, g: 2, b: 3 }) }],
    ['no alpha', { _rawRgb: () => ({ r: 1, g: 2, b: 3 }), isValid: () => true }],
    ['no channels', { _rawRgb: () => undefined, isValid: () => true, alpha: () => 1 }],
    ['string channels', { _rawRgb: () => ({ r: '1', g: '2', b: '3' }), isValid: () => true, alpha: () => 1 }],
  ])('does not throw on an object that only looks like one: %s', (_label, input) => {
    expect(colordx(input as never).isValid()).toBe(false);
    expect(tinycolor(input as never).isValid()).toBe(false);
  });
});
