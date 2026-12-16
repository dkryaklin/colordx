import { type Colordx, FORMATS, GAMUTS, average, colordx, getFormat, inGamutSrgb, nearest, random } from './colors.js';

export class UsageError extends Error {}
export class Failure extends Error {}

export type Value = Colordx | Colordx[] | string | number | boolean | Record<string, string | number | boolean>;

export interface Call {
  args: Record<string, string | undefined>;
  list: string[];
  flags: Record<string, string | boolean | undefined>;
  precision: number | undefined;
}

export interface Command {
  group: string;
  usage: string;
  about: string;
  flags?: string[];
  /** `raw` hands the first argument over as text, `none` takes no color at all. */
  input?: 'raw' | 'none';
  /** The @colordx/core methods and functions this command is the interface for. */
  covers: string[];
  run: (color: Colordx, call: Call, raw: string) => Value;
}

export const FLAGS: Record<string, { type: 'string' | 'boolean'; about: string }> = {
  to: { type: 'string', about: 'the format colors are printed in' },
  precision: { type: 'string', about: 'decimals in numbers and channels' },
  json: { type: 'boolean', about: 'print JSON, one value per color' },
  space: { type: 'string', about: 'hsl or oklch for adjustments, srgb or p3 for APCA' },
  relative: { type: 'boolean', about: 'scale the channel instead of adding to it' },
  in: { type: 'string', about: 'mix in srgb, srgb-linear, oklab, oklch, lab or lch' },
  hue: { type: 'string', about: 'oklch or lch hue path: shorter, longer, increasing or decreasing' },
  weights: { type: 'string', about: 'comma-separated weights, one per color' },
  apca: { type: 'boolean', about: 'use APCA instead of WCAG 2' },
  level: { type: 'string', about: 'AA or AAA' },
  size: { type: 'string', about: 'normal or large' },
  wcag: { type: 'string', about: 'the WCAG ratio to reach' },
  lc: { type: 'string', about: 'the APCA Lc to reach' },
  closest: { type: 'boolean', about: 'the nearest name when none matches exactly' },
  hex: { type: 'boolean', about: 'allow hex output, --no-hex to forbid it' },
  rgb: { type: 'boolean', about: 'allow rgb() output' },
  hsl: { type: 'boolean', about: 'allow hsl() output' },
  'alpha-hex': { type: 'boolean', about: 'allow #rrggbbaa output' },
  transparent: { type: 'boolean', about: 'allow the transparent keyword' },
  name: { type: 'boolean', about: 'allow a color name' },
};

export const SHARED = ['to', 'precision', 'json'];

export const number = (value: string | undefined, name: string): number | undefined => {
  if (value === undefined) return undefined;
  const n = Number(value);
  if (value.trim() === '' || !Number.isFinite(n)) throw new UsageError(`${name} must be a number, got ${value}`);
  return n;
};

export const oneOf = <T extends string>(
  value: string | boolean | undefined,
  allowed: readonly T[],
  name: string
): T | undefined => {
  if (value === undefined) return undefined;
  if (!allowed.includes(value as T)) throw new UsageError(`${name} must be one of ${allowed.join(', ')}`);
  return value as T;
};

export const parseColor = (value: string | undefined): Colordx => {
  const c = colordx(value ?? '');
  if (!c.isValid()) throw new UsageError(`not a color: ${value}`);
  return c;
};

type Defined<T> = { [K in keyof T]?: Exclude<T[K], undefined> };
const defined = <T extends object>(o: T): Defined<T> =>
  Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as Defined<T>;

const MODELS = ['hsl', 'oklch'] as const;
const APCA_SPACES = ['srgb', 'p3'] as const;
const HARMONIES = [
  'complementary',
  'analogous',
  'triadic',
  'tetradic',
  'split-complementary',
  'double-split-complementary',
  'rectangle',
] as const;
const CVD = ['protanopia', 'deuteranopia', 'tritanopia', 'achromatopsia'] as const;

const model = (call: Call) => defined({ space: oneOf(call.flags.space, MODELS, '--space') });
const apcaSpace = (call: Call) => oneOf(call.flags.space, APCA_SPACES, '--space');
const gamut = (call: Call) => GAMUTS[oneOf(call.args.gamut, Object.keys(GAMUTS), 'gamut') ?? 'srgb']!;

const MIX_SPACES = ['srgb', 'srgb-linear', 'oklab', 'oklch', 'lab', 'lch'] as const;
const HUES = ['shorter', 'longer', 'increasing', 'decreasing'] as const;
const mixing = (call: Call) => {
  const space = oneOf(call.flags.in, MIX_SPACES, '--in');
  const hue = oneOf(call.flags.hue, HUES, '--hue');
  if (hue !== undefined && space !== 'oklch' && space !== 'lch') throw new UsageError('--hue needs --in oklch or lch');
  return defined({ space, hue });
};

const adjust = (method: 'lighten' | 'darken' | 'saturate' | 'desaturate', about: string): Command => ({
  group: 'adjust',
  usage: '<color> [amount]',
  about,
  flags: ['space', 'relative'],
  covers: [method],
  run: (c, call) =>
    c[method](number(call.args.amount, 'amount'), defined({ ...model(call), relative: call.flags.relative === true })),
});

const channel = (method: 'alpha' | 'hue' | 'lightness' | 'chroma', about: string): Command => ({
  group: 'adjust',
  usage: '<color> [value]',
  about,
  covers: [method],
  run: (c, call) => {
    const value = number(call.args.value, 'value');
    return value === undefined ? c[method]() : c[method](value);
  },
});

const steps = (method: 'tints' | 'shades' | 'tones', about: string): Command => ({
  group: 'generate',
  usage: '<color> [count]',
  about,
  flags: ['in', 'hue'],
  covers: [method],
  run: (c, call) => c[method](number(call.args.count, 'count'), mixing(call)),
});

export const COMMANDS: Record<string, Command> = {
  convert: {
    group: 'convert',
    usage: '<color>',
    about: 'print the color in the format given by --to',
    covers: [
      'toHex',
      'toHex8',
      'toNumber',
      'toNumber32',
      ...Object.keys(FORMATS)
        .filter((f) => !/^(hex|number)/.test(f))
        .map((f) => f.replace(/(^|-)(\w)/g, (_, _dash, ch: string) => ch.toUpperCase()))
        .flatMap((f) => [`to${f}`, `to${f}String`]),
    ],
    run: (c, call) => {
      if (call.flags.to === undefined)
        throw new UsageError(`convert needs --to <format>: ${Object.keys(FORMATS).join(', ')}`);
      return c;
    },
  },
  info: {
    group: 'inspect',
    usage: '<color>',
    about: 'the color in the common formats, with its luminance, gamut and nearest name',
    covers: [],
    run: (c) => ({
      hex: c.toHex(),
      rgb: c.toRgbString(),
      hsl: c.toHslString(),
      oklch: c.toOklchString(),
      alpha: c.alpha(),
      luminance: c.luminance(),
      brightness: c.brightness(),
      dark: c.isDark(),
      srgb: inGamutSrgb(c),
      name: c.toName({ closest: true }) ?? '',
    }),
  },
  format: {
    group: 'inspect',
    usage: '<text>',
    about: 'the format a string is written in',
    input: 'raw',
    covers: ['getFormat'],
    run: (_c, _call, raw) => {
      const format = getFormat(raw);
      if (format === undefined) throw new Failure(`not a color: ${raw}`);
      return format;
    },
  },
  valid: {
    group: 'inspect',
    usage: '<text>',
    about: 'whether a string parses as a color',
    input: 'raw',
    covers: ['isValid'],
    run: (_c, _call, raw) => colordx(raw).isValid(),
  },
  name: {
    group: 'inspect',
    usage: '<color>',
    about: 'the CSS color name',
    flags: ['closest'],
    covers: ['toName'],
    run: (c, call) => {
      const name = c.toName(defined({ closest: call.flags.closest === true ? true : undefined }));
      if (name === undefined) throw new Failure(`${c.toHex()} has no name, try --closest`);
      return name;
    },
  },
  luminance: {
    group: 'inspect',
    usage: '<color>',
    about: 'WCAG relative luminance, 0 to 1',
    covers: ['luminance'],
    run: (c, call) => c.luminance(call.precision),
  },
  brightness: {
    group: 'inspect',
    usage: '<color>',
    about: 'perceived brightness, 0 to 1',
    covers: ['brightness'],
    run: (c) => c.brightness(),
  },
  dark: {
    group: 'inspect',
    usage: '<color>',
    about: 'whether brightness is below 0.5',
    covers: ['isDark'],
    run: (c) => c.isDark(),
  },
  light: {
    group: 'inspect',
    usage: '<color>',
    about: 'whether brightness is 0.5 or more',
    covers: ['isLight'],
    run: (c) => c.isLight(),
  },

  lighten: adjust('lighten', 'add to lightness, 0.1 by default'),
  darken: adjust('darken', 'take from lightness'),
  saturate: adjust('saturate', 'add to saturation, or to chroma in oklch'),
  desaturate: adjust('desaturate', 'take from saturation, or from chroma in oklch'),
  rotate: {
    group: 'adjust',
    usage: '<color> [degrees]',
    about: 'shift the hue, 15 degrees by default',
    flags: ['space'],
    covers: ['rotate'],
    run: (c, call) => c.rotate(number(call.args.degrees, 'degrees'), model(call)),
  },
  grayscale: {
    group: 'adjust',
    usage: '<color>',
    about: 'drop the saturation, or the chroma in oklch',
    flags: ['space'],
    covers: ['grayscale'],
    run: (c, call) => c.grayscale(model(call)),
  },
  invert: {
    group: 'adjust',
    usage: '<color>',
    about: 'invert each RGB channel',
    covers: ['invert'],
    run: (c) => c.invert(),
  },
  alpha: channel('alpha', 'read the alpha, or set it'),
  hue: channel('hue', 'read the HSL hue, or set it'),
  lightness: channel('lightness', 'read the OKLCH lightness, or set it'),
  chroma: channel('chroma', 'read the OKLCH chroma, or set it'),

  mix: {
    group: 'combine',
    usage: '<color> <other> [ratio]',
    about: 'mix two colors, half and half by default',
    flags: ['in', 'hue'],
    covers: ['mix', 'mixOklab', 'mixOklch', 'mixLab'],
    run: (c, call) => c.mix(parseColor(call.args.other), number(call.args.ratio, 'ratio'), mixing(call)),
  },
  average: {
    group: 'combine',
    usage: '<color> <others...>',
    about: 'the average of the colors, optionally weighted',
    flags: ['in', 'weights'],
    covers: ['average'],
    run: (c, call) => {
      const colors = [c, ...call.list.map(parseColor)];
      const raw = call.flags.weights;
      const weights = typeof raw === 'string' ? raw.split(',').map((w, i) => number(w, `weight ${i + 1}`)!) : undefined;
      if (weights && weights.length !== colors.length) {
        throw new UsageError(`--weights needs ${colors.length} numbers, got ${weights.length}`);
      }
      const space = oneOf(call.flags.in, MIX_SPACES, '--in');
      return average(colors, defined({ space, weights }));
    },
  },
  over: {
    group: 'combine',
    usage: '<color> <background>',
    about: 'composite a translucent color over a background',
    covers: ['over'],
    run: (c, call) => c.over(parseColor(call.args.background)),
  },

  tints: steps('tints', 'steps from the color to white, 5 by default'),
  shades: steps('shades', 'steps from the color to black'),
  tones: steps('tones', 'steps from the color to gray'),
  palette: {
    group: 'generate',
    usage: '<color> <count> [target]',
    about: 'steps from the color to a target, white by default',
    flags: ['in', 'hue'],
    covers: ['palette'],
    run: (c, call) => {
      const count = number(call.args.count, 'count')!;
      const target = call.args.target === undefined ? undefined : parseColor(call.args.target);
      return c.palette(count, target, mixing(call));
    },
  },
  harmonies: {
    group: 'generate',
    usage: '<color> [type]',
    about: 'a color harmony, complementary by default',
    flags: ['space'],
    covers: ['harmonies'],
    run: (c, call) => c.harmonies(oneOf(call.args.type, HARMONIES, 'type'), model(call)),
  },
  random: {
    group: 'generate',
    usage: '',
    about: 'a random opaque color',
    input: 'none',
    covers: ['random'],
    run: () => random(),
  },

  'to-gamut': {
    group: 'gamut',
    usage: '<color> [gamut]',
    about: 'map into a gamut with CSS Color 4 gamut mapping, srgb by default',
    covers: ['mapSrgb', 'toGamutSrgb', 'toGamutP3', 'toGamutRec2020', 'toGamutA98', 'toGamutProphoto'],
    run: (c, call) => gamut(call).map(c),
  },
  'in-gamut': {
    group: 'gamut',
    usage: '<color> [gamut]',
    about: 'whether the color is inside the gamut',
    covers: ['inGamutSrgb', 'inGamutP3', 'inGamutRec2020', 'inGamutA98', 'inGamutProphoto'],
    run: (c, call) => gamut(call).has(c),
  },
  clamp: {
    group: 'gamut',
    usage: '<color>',
    about: 'clip the channels into sRGB, as browsers render',
    covers: ['clampSrgb'],
    run: (c) => c.clampSrgb(),
  },

  contrast: {
    group: 'compare',
    usage: '<color> <background>',
    about: 'WCAG 2 contrast ratio, or APCA Lc with --apca',
    flags: ['apca', 'space'],
    covers: ['contrast', 'apcaContrast'],
    run: (c, call) => {
      const bg = parseColor(call.args.background);
      const space = apcaSpace(call);
      if (call.flags.apca === true) return c.apcaContrast(bg, defined({ precision: call.precision, space }));
      if (space !== undefined) throw new UsageError('--space needs --apca');
      return c.contrast(bg, call.precision);
    },
  },
  delta: {
    group: 'compare',
    usage: '<color> <other>',
    about: 'CIEDE2000 difference, 0 to 1',
    covers: ['delta'],
    run: (c, call) => c.delta(parseColor(call.args.other), call.precision),
  },
  equal: {
    group: 'compare',
    usage: '<color> <other>',
    about: 'whether two colors are the same RGBA',
    covers: ['isEqual'],
    run: (c, call) => c.isEqual(parseColor(call.args.other)),
  },
  nearest: {
    group: 'compare',
    usage: '<color> <candidates...>',
    about: 'the candidate closest to the color in OKLab',
    covers: ['nearest'],
    run: (c, call) => {
      call.list.forEach(parseColor);
      return nearest(c, call.list);
    },
  },

  readable: {
    group: 'a11y',
    usage: '<color> <background>',
    about: 'whether text passes WCAG 2, or APCA with --apca',
    flags: ['level', 'size', 'apca', 'space'],
    covers: ['isReadable', 'isReadableApca'],
    run: (c, call) => {
      const bg = parseColor(call.args.background);
      const level = oneOf(call.flags.level, ['AA', 'AAA'] as const, '--level');
      const size = oneOf(call.flags.size, ['normal', 'large'] as const, '--size');
      const space = apcaSpace(call);
      if (call.flags.apca === true) {
        if (level !== undefined) throw new UsageError('--level is for WCAG, not --apca');
        return c.isReadableApca(bg, defined({ size, space }));
      }
      if (space !== undefined) throw new UsageError('--space needs --apca');
      return c.isReadable(bg, defined({ level, size }));
    },
  },
  score: {
    group: 'a11y',
    usage: '<color> <background>',
    about: 'the WCAG 2 grade: AAA, AA, AA large or fail',
    covers: ['readableScore'],
    run: (c, call) => c.readableScore(parseColor(call.args.background)),
  },
  'min-readable': {
    group: 'a11y',
    usage: '<color> <background>',
    about: 'the nearest color with the hue that reaches 4.5:1',
    covers: ['minReadable'],
    run: (c, call) => c.minReadable(parseColor(call.args.background)),
  },
  'fix-contrast': {
    group: 'a11y',
    usage: '<color> <background>',
    about: 'the nearest color with the hue that reaches --wcag and --lc',
    flags: ['wcag', 'lc', 'space'],
    covers: ['fixContrast'],
    run: (c, call) => {
      const fixed = c.fixContrast(
        parseColor(call.args.background),
        defined({
          wcag: number(call.flags.wcag as string | undefined, '--wcag'),
          apca: number(call.flags.lc as string | undefined, '--lc'),
          space: apcaSpace(call),
        })
      );
      if (fixed === null) throw new Failure('no color with this hue passes');
      return fixed;
    },
  },
  simulate: {
    group: 'a11y',
    usage: '<color> <type> [severity]',
    about: 'the color as seen with a color vision deficiency',
    covers: ['simulate'],
    run: (c, call) => c.simulate(oneOf(call.args.type, CVD, 'type')!, number(call.args.severity, 'severity')),
  },

  minify: {
    group: 'output',
    usage: '<color>',
    about: 'the shortest CSS string',
    flags: ['hex', 'rgb', 'hsl', 'alpha-hex', 'transparent', 'name'],
    covers: ['minify'],
    run: (c, call) => {
      const on = (flag: string) => call.flags[flag] as boolean | undefined;
      return c.minify(
        defined({
          hex: on('hex'),
          rgb: on('rgb'),
          hsl: on('hsl'),
          alphaHex: on('alpha-hex'),
          transparent: on('transparent'),
          name: on('name'),
        })
      );
    },
  },
};
