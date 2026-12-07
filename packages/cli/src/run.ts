import pkg from '../package.json' with { type: 'json' };
import { Colordx, FORMATS, GAMUTS, inGamutSrgb } from './colors.js';
import {
  COMMANDS,
  type Call,
  type Command,
  FLAGS,
  Failure,
  SHARED,
  UsageError,
  type Value,
  number,
  oneOf,
  parseColor,
} from './commands.js';

export interface Output {
  out: string;
  err: string;
  code: number;
}

interface Parsed {
  positionals: string[];
  flags: Record<string, string | boolean | undefined>;
}

const parse = (argv: string[]): Parsed => {
  const positionals: string[] = [];
  const flags: Parsed['flags'] = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]!;
    if (arg === '-h') flags.help = true;
    else if (arg === '--') positionals.push(...argv.splice(i + 1));
    else if (arg.startsWith('--')) {
      const [name = '', inline] = arg.slice(2).split(/=(.*)/s);
      if (name === 'help' || name === 'version') flags[name] = true;
      else if (FLAGS[name]?.type === 'boolean') flags[name] = true;
      else if (name.startsWith('no-') && FLAGS[name.slice(3)]?.type === 'boolean') flags[name.slice(3)] = false;
      else if (FLAGS[name]?.type === 'string') {
        const value = inline ?? argv[++i];
        if (value === undefined) throw new UsageError(`--${name} needs a value`);
        flags[name] = value;
      } else throw new UsageError(`unknown option: --${name}`);
    } else positionals.push(arg);
  }
  return { positionals, flags };
};

const params = (usage: string) =>
  [...usage.matchAll(/([<[])(\w+)(\.\.\.)?[>\]]/g)].map(([, open, name, rest]) => ({
    name: name!,
    required: open === '<',
    rest: rest !== undefined,
  }));

const flagLines = (names: string[]): string[] =>
  names.map((n) => `  --${FLAGS[n]!.type === 'boolean' ? n : `${n} <value>`}`.padEnd(24) + FLAGS[n]!.about);

const help = (): string => {
  const lines = ['usage: colordx <command> [arguments] [options]', ''];
  for (const group of new Set(Object.values(COMMANDS).map((c) => c.group))) {
    lines.push(`${group}:`);
    for (const [name, c] of Object.entries(COMMANDS))
      if (c.group === group) lines.push(`  ${`${name} ${c.usage}`.padEnd(34)} ${c.about}`);
    lines.push('');
  }
  lines.push(
    'every command:',
    ...flagLines(SHARED),
    '  --help'.padEnd(24) + 'this text, or the options of one command'
  );
  lines.push('  --version'.padEnd(24) + 'print the version', '');
  lines.push(`formats: ${Object.keys(FORMATS).join(', ')}`);
  lines.push(`gamuts: ${Object.keys(GAMUTS).join(', ')}`, '');
  lines.push('A color is one argument, so quote it. Give - in its place to read one color per line from stdin.');
  lines.push('A command that answers yes or no prints true or false and exits 0 or 1. Bad input exits 2.');
  return lines.join('\n');
};

const commandHelp = (name: string, c: Command): string =>
  [`usage: colordx ${name} ${c.usage}`.trimEnd(), '', c.about, '', ...flagLines([...(c.flags ?? []), ...SHARED])].join(
    '\n'
  );

const show = (c: Colordx, to: string | undefined, precision: number | undefined, json: boolean): unknown => {
  if (to === undefined) return inGamutSrgb(c) ? c.toHex() : c.toOklchString(precision);
  const format = FORMATS[to]!;
  return json && format.object ? format.object(c, precision) : format.string(c, precision);
};

const render = (value: Value, call: Call): string => {
  const json = call.flags.json === true;
  const to = call.flags.to as string | undefined;
  const one = (v: unknown): unknown => (v instanceof Colordx ? show(v, to, call.precision, json) : v);
  if (Array.isArray(value)) {
    const items = value.map(one);
    return json ? JSON.stringify(items) : items.join('\n');
  }
  const shown = one(value);
  if (json) return JSON.stringify(shown);
  if (typeof shown === 'object' && shown !== null)
    return Object.entries(shown)
      .map(([k, v]) => `${k}: ${v}`)
      .join('\n');
  return String(shown);
};

const main = (argv: string[], stdin: () => string): Output => {
  const { positionals, flags } = parse(argv);
  if (flags.version === true) return { out: pkg.version, err: '', code: 0 };
  const [name, ...rest] = positionals;
  if (name === undefined) return { out: help(), err: '', code: flags.help === true ? 0 : 2 };
  const command = COMMANDS[name];
  if (command === undefined) throw new UsageError(`unknown command: ${name}. Run colordx --help for the list`);
  if (flags.help === true) return { out: commandHelp(name, command), err: '', code: 0 };

  const allowed = [...SHARED, ...(command.flags ?? [])];
  for (const flag of Object.keys(flags))
    if (!allowed.includes(flag)) throw new UsageError(`${name} does not take --${flag}`);
  oneOf(flags.to, Object.keys(FORMATS), '--to');

  const expected = params(command.usage);
  const required = expected.filter((p) => p.required).length;
  const variadic = expected.at(-1)?.rest === true;
  if (rest.length < required || (!variadic && rest.length > expected.length))
    throw new UsageError(`usage: colordx ${name} ${command.usage}`);

  const offset = command.input === 'none' ? 0 : 1;
  const args: Call['args'] = {};
  expected.slice(offset).forEach((p, i) => {
    if (!p.rest) args[p.name] = rest[offset + i];
  });
  const call: Call = {
    args,
    list: variadic ? rest.slice(expected.length - 1) : [],
    flags,
    precision: number(flags.precision as string | undefined, '--precision'),
  };

  const subjects =
    command.input === 'none'
      ? ['']
      : rest[0] === '-'
        ? stdin()
            .split('\n')
            .map((line) => line.trim())
            .filter(Boolean)
        : [rest[0]!];

  let code = 0;
  const out = subjects.map((subject) => {
    const color = command.input === undefined ? parseColor(subject) : new Colordx('');
    const value = command.run(color, call, subject);
    if (value === false) code = 1;
    return render(value, call);
  });
  return { out: out.join('\n'), err: '', code };
};

export const run = (argv: string[], stdin: () => string = () => ''): Output => {
  try {
    return main([...argv], stdin);
  } catch (e) {
    const code = e instanceof Failure ? 1 : 2;
    return { out: '', err: `colordx: ${(e as Error).message}`, code };
  }
};
