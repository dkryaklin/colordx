import { describe, expect, it } from 'vitest';
import { Colordx, FORMATS, GAMUTS, average, colordx, inGamutSrgb, nearest } from '../src/colors.js';
import { run } from '../src/run.js';

const BLUE = '#3b82f6';
const WIDE = 'oklch(0.7 0.3 150)';
const b = colordx(BLUE);
const w = colordx(WIDE);

const out = (...argv: string[]) => {
  const r = run(argv);
  expect(r.err).toBe('');
  return r.out;
};
const shown = (c: Colordx) => (inGamutSrgb(c) ? c.toHex() : c.toOklchString());
const lines = (cs: Colordx[]) => cs.map(shown).join('\n');

describe('convert', () => {
  it.each(Object.keys(FORMATS))('prints %s as core does', (format) => {
    expect(out('convert', WIDE, '--to', format)).toBe(FORMATS[format]!.string(w));
    expect(out('convert', WIDE, '--to', format, '--precision', '2')).toBe(FORMATS[format]!.string(w, 2));
    const object = FORMATS[format]!.object;
    expect(JSON.parse(out('convert', BLUE, '--to', format, '--json'))).toEqual(
      object ? object(b) : FORMATS[format]!.string(b)
    );
  });

  it('needs a format, and a known one', () => {
    expect(run(['convert', BLUE])).toMatchObject({ code: 2, err: expect.stringContaining('--to <format>') });
    expect(run(['convert', BLUE, '--to', 'nope'])).toMatchObject({ code: 2, err: expect.stringContaining('oklch') });
  });
});

describe('inspect', () => {
  it('reads a color', () => {
    expect(out('luminance', BLUE)).toBe(String(b.luminance()));
    expect(out('luminance', BLUE, '--precision', '6')).toBe(String(b.luminance(6)));
    expect(out('brightness', BLUE)).toBe(String(b.brightness()));
    expect(out('format', WIDE)).toBe('oklch');
    expect(out('name', 'rgb(255 0 0)')).toBe('red');
    expect(out('name', BLUE, '--closest')).toBe(b.toName({ closest: true }));
    expect(JSON.parse(out('info', BLUE, '--json'))).toMatchObject({
      hex: BLUE,
      srgb: true,
      alpha: 1,
      dark: b.isDark(),
    });
    expect(out('info', WIDE)).toContain('srgb: false');
  });

  it('answers yes or no with the exit code', () => {
    expect(run(['valid', BLUE])).toMatchObject({ out: 'true', code: 0 });
    expect(run(['valid', 'nope'])).toMatchObject({ out: 'false', code: 1 });
    expect(run(['dark', '#000'])).toMatchObject({ out: 'true', code: 0 });
    expect(run(['light', '#000'])).toMatchObject({ out: 'false', code: 1 });
  });

  it('exits 1 when there is nothing to print', () => {
    expect(run(['name', BLUE])).toMatchObject({ out: '', code: 1, err: expect.stringContaining('--closest') });
    expect(run(['format', 'nope'])).toMatchObject({ out: '', code: 1 });
  });
});

describe('adjust', () => {
  it.each(['lighten', 'darken', 'saturate', 'desaturate'] as const)('%s', (m) => {
    expect(out(m, BLUE)).toBe(shown(b[m]()));
    expect(out(m, BLUE, '0.2')).toBe(shown(b[m](0.2)));
    expect(out(m, BLUE, '0.2', '--relative')).toBe(shown(b[m](0.2, { relative: true })));
    expect(out(m, BLUE, '0.05', '--space', 'oklch')).toBe(shown(b[m](0.05, { space: 'oklch' })));
  });

  it('rotate, grayscale, invert', () => {
    expect(out('rotate', BLUE)).toBe(shown(b.rotate()));
    expect(out('rotate', BLUE, '-30')).toBe(shown(b.rotate(-30)));
    expect(out('rotate', BLUE, '90', '--space=oklch')).toBe(shown(b.rotate(90, { space: 'oklch' })));
    expect(out('grayscale', BLUE)).toBe(shown(b.grayscale()));
    expect(out('grayscale', BLUE, '--space', 'oklch')).toBe(shown(b.grayscale({ space: 'oklch' })));
    expect(out('invert', BLUE)).toBe(shown(b.invert()));
  });

  it.each(['alpha', 'hue', 'lightness', 'chroma'] as const)('%s reads without a value and sets with one', (m) => {
    expect(out(m, BLUE)).toBe(String(b[m]()));
    expect(out(m, BLUE, '0.5', '--to', 'oklch')).toBe(b[m](0.5).toOklchString());
  });

  it('keeps a color that left sRGB as oklch', () => {
    expect(out('chroma', BLUE, '0.35')).toBe(b.chroma(0.35).toOklchString());
  });
});

describe('combine and generate', () => {
  it('mixes in each space', () => {
    expect(out('mix', 'red', 'blue')).toBe(shown(colordx('red').mix('blue')));
    expect(out('mix', 'red', 'blue', '0.25')).toBe(shown(colordx('red').mix('blue', 0.25)));
    expect(out('mix', 'red', 'blue', '--in', 'oklab')).toBe(shown(colordx('red').mixOklab('blue')));
    expect(out('mix', 'red', 'blue', '--in', 'lab')).toBe(shown(colordx('red').mixLab('blue')));
    expect(out('mix', 'red', 'blue', '--in', 'oklch')).toBe(shown(colordx('red').mixOklch('blue')));
    expect(out('mix', 'red', 'blue', '0.5', '--in', 'oklch', '--hue', 'longer')).toBe(
      shown(colordx('red').mixOklch('blue', 0.5, { hue: 'longer' }))
    );
    expect(run(['mix', 'red', 'blue', '--hue', 'longer'])).toMatchObject({ code: 2 });
    expect(out('mix', 'red', 'blue', '--in', 'srgb-linear')).toBe(
      shown(colordx('red').mix('blue', 0.5, 'srgb-linear'))
    );
    expect(out('mix', 'red', 'blue', '0.3', '--in', 'lch', '--hue', 'increasing')).toBe(
      shown(colordx('red').mix('blue', 0.3, { space: 'lch', hue: 'increasing' }))
    );
    expect(run(['mix', 'red', 'blue', '--in', 'oklab', '--hue', 'longer'])).toMatchObject({ code: 2 });
    expect(run(['mix', 'red', 'blue', '--in', 'hsl'])).toMatchObject({ code: 2 });
  });

  it('averages', () => {
    expect(out('average', 'red', 'blue', 'lime')).toBe(shown(average(['red', 'blue', 'lime'])));
    expect(out('average', 'red', 'blue', '--in', 'oklch', '--weights', '1,3')).toBe(
      shown(average(['red', 'blue'], { space: 'oklch', weights: [1, 3] }))
    );
    expect(run(['average', 'red', 'blue', '--weights', '1'])).toMatchObject({ code: 2 });
    expect(run(['average', 'red', 'blue', '--weights', '1,x'])).toMatchObject({ code: 2 });
    expect(run(['average', 'red', 'nope'])).toMatchObject({ code: 2 });
  });

  it('composites', () => {
    expect(out('over', 'rgb(0 0 0 / 0.5)', '#fff')).toBe(colordx('rgb(0 0 0 / 0.5)').over('#fff').toHex());
  });

  it('prints a list one color per line, or as a JSON array', () => {
    expect(out('tints', BLUE)).toBe(lines(b.tints()));
    expect(out('shades', BLUE, '3')).toBe(lines(b.shades(3)));
    expect(out('tones', BLUE, '4')).toBe(lines(b.tones(4)));
    expect(out('palette', BLUE, '4')).toBe(lines(b.palette(4)));
    expect(out('palette', BLUE, '4', '#f00')).toBe(lines(b.palette(4, '#f00')));
    expect(out('tints', BLUE, '4', '--in', 'oklch')).toBe(lines(b.tints(4, 'oklch')));
    expect(out('palette', BLUE, '4', '#f00', '--in', 'oklch', '--hue', 'longer')).toBe(
      lines(b.palette(4, '#f00', { space: 'oklch', hue: 'longer' }))
    );
    expect(out('harmonies', BLUE)).toBe(lines(b.harmonies()));
    expect(out('harmonies', BLUE, 'triadic', '--space', 'oklch')).toBe(
      lines(b.harmonies('triadic', { space: 'oklch' }))
    );
    expect(JSON.parse(out('tints', BLUE, '3', '--json'))).toEqual(b.tints(3).map((c) => c.toHex()));
    expect(JSON.parse(out('tints', BLUE, '2', '--to', 'rgb', '--json'))).toEqual(b.tints(2).map((c) => c.toRgb()));
    expect(run(['harmonies', BLUE, 'nope'])).toMatchObject({ code: 2, err: expect.stringContaining('triadic') });
  });

  it('makes a random color', () => {
    expect(out('random')).toMatch(/^#[0-9a-f]{6}$/);
    expect(run(['random', BLUE])).toMatchObject({ code: 2 });
  });
});

describe('gamut', () => {
  it.each(Object.keys(GAMUTS))('maps into %s and tests it', (g) => {
    expect(out('to-gamut', WIDE, g, '--to', 'oklch')).toBe(GAMUTS[g]!.map(w).toOklchString());
    expect(run(['in-gamut', WIDE, g])).toMatchObject({
      out: String(GAMUTS[g]!.has(w)),
      code: GAMUTS[g]!.has(w) ? 0 : 1,
    });
  });

  it('defaults to sRGB', () => {
    expect(out('to-gamut', WIDE)).toBe(w.mapSrgb().toHex());
    expect(out('clamp', WIDE)).toBe(w.clampSrgb().toHex());
    expect(run(['in-gamut', WIDE])).toMatchObject({ out: 'false', code: 1 });
    expect(run(['in-gamut', WIDE, 'nope'])).toMatchObject({ code: 2 });
  });
});

describe('compare and a11y', () => {
  const gray = colordx('#777');

  it('measures', () => {
    expect(out('contrast', '#777', '#fff')).toBe(String(gray.contrast('#fff')));
    expect(out('contrast', '#777', '#fff', '--precision', '4')).toBe(String(gray.contrast('#fff', 4)));
    expect(out('contrast', '#777', '#fff', '--apca')).toBe(String(gray.apcaContrast('#fff')));
    expect(out('contrast', WIDE, '#fff', '--apca', '--space', 'p3')).toBe(
      String(w.apcaContrast('#fff', { space: 'p3' }))
    );
    expect(out('delta', '#777', '#fff')).toBe(String(gray.delta('#fff')));
    expect(run(['equal', '#f00', 'red'])).toMatchObject({ out: 'true', code: 0 });
    expect(run(['equal', '#f00', 'blue'])).toMatchObject({ out: 'false', code: 1 });
    expect(out('nearest', '#f10', 'red', 'green', 'blue')).toBe(nearest('#f10', ['red', 'green', 'blue']));
    expect(run(['contrast', '#777', '#fff', '--space', 'p3'])).toMatchObject({ code: 2 });
    expect(run(['nearest', '#f10', 'red', 'nope'])).toMatchObject({ code: 2, err: 'colordx: not a color: nope' });
  });

  it('checks readability', () => {
    expect(run(['readable', '#777', '#fff'])).toMatchObject({ out: 'false', code: 1 });
    expect(run(['readable', '#777', '#fff', '--size', 'large'])).toMatchObject({ out: 'true', code: 0 });
    expect(run(['readable', '#666', '#fff', '--level', 'AAA'])).toMatchObject({
      out: String(colordx('#666').isReadable('#fff', { level: 'AAA' })),
    });
    expect(run(['readable', '#777', '#fff', '--apca'])).toMatchObject({ out: String(gray.isReadableApca('#fff')) });
    expect(run(['readable', '#777', '#fff', '--apca', '--level', 'AA'])).toMatchObject({ code: 2 });
    expect(out('score', '#777', '#fff')).toBe(gray.readableScore('#fff'));
  });

  it('fixes contrast', () => {
    expect(out('min-readable', '#777', '#fff')).toBe(gray.minReadable('#fff').toHex());
    expect(out('fix-contrast', '#777', '#fff')).toBe(gray.fixContrast('#fff')!.toHex());
    expect(out('fix-contrast', '#777', '#fff', '--wcag', '7', '--lc', '75')).toBe(
      gray.fixContrast('#fff', { wcag: 7, apca: 75 })!.toHex()
    );
    expect(colordx('#777').fixContrast('#777', { wcag: 22 })).toBeNull();
    expect(run(['fix-contrast', '#777', '#777', '--wcag', '22'])).toMatchObject({ out: '', code: 1 });
  });

  it('simulates color vision', () => {
    expect(out('simulate', '#f00', 'deuteranopia')).toBe(colordx('#f00').simulate('deuteranopia').toHex());
    expect(out('simulate', '#f00', 'protanopia', '0.5')).toBe(colordx('#f00').simulate('protanopia', 0.5).toHex());
    expect(run(['simulate', '#f00', 'nope'])).toMatchObject({ code: 2 });
  });
});

describe('minify', () => {
  it('passes each switch through', () => {
    expect(out('minify', 'rgb(255 0 0)')).toBe(colordx('rgb(255 0 0)').minify());
    expect(out('minify', 'rgb(255 0 0)', '--name')).toBe(colordx('rgb(255 0 0)').minify({ name: true }));
    expect(out('minify', 'rgb(255 0 0)', '--no-hex')).toBe(colordx('rgb(255 0 0)').minify({ hex: false }));
    expect(out('minify', '#ff000080', '--alpha-hex')).toBe(colordx('#ff000080').minify({ alphaHex: true }));
  });
});
