import { describe, expect, it } from 'vitest';
import pkg from '../package.json' with { type: 'json' };
import { COMMANDS, FLAGS } from '../src/commands.js';
import { run } from '../src/run.js';

describe('input', () => {
  it('reads one color per line from stdin in place of -', () => {
    const r = run(['lighten', '-', '0.2'], () => '#f00\n\n  #0f0  \n');
    expect(r).toEqual({ out: '#ff6666\n#66ff66', err: '', code: 0 });
    expect(run(['contrast', '-', '#fff', '--json'], () => '#000\n#777').out).toBe('21\n4.48');
    expect(run(['valid', '-'], () => 'red\nnope')).toMatchObject({ out: 'true\nfalse', code: 1 });
    expect(run(['lighten', '-'], () => '')).toEqual({ out: '', err: '', code: 0 });
  });

  it('takes a negative number as an argument, not an option', () => {
    expect(run(['rotate', '#f00', '-30']).out).toBe('#ff0080');
    expect(run(['rotate', '#f00', '-.5']).code).toBe(0);
  });

  it('takes everything after -- as arguments', () => {
    expect(run(['rotate', '--', '#f00', '-30']).out).toBe('#ff0080');
    expect(run(['convert', '--to=hsl', '--', '#f00']).out).toBe('hsl(0 100% 50%)');
  });

  it('applies the format and the precision to every color of a list, and to every line', () => {
    expect(run(['tints', '#f00', '2', '--to', 'oklch', '--precision', '1']).out).toBe(
      'oklch(0.6 0.3 29.2)\noklch(1 0 none)'
    );
    expect(
      run(['info', '-', '--json'], () => '#f00\n#00f')
        .out.split('\n')
        .map((l) => (JSON.parse(l) as { name: string }).name)
    ).toEqual(['red', 'blue']);
  });

  it('stops with exit 2 on bad input', () => {
    expect(run(['lighten', 'nope'])).toEqual({ out: '', err: 'colordx: not a color: nope', code: 2 });
    expect(run(['lighten', '#f00', 'much'])).toMatchObject({
      code: 2,
      err: 'colordx: amount must be a number, got much',
    });
    expect(run(['lighten'])).toMatchObject({ code: 2, err: 'colordx: usage: colordx lighten <color> [amount]' });
    expect(run(['lighten', '#f00', '0.1', '0.2'])).toMatchObject({ code: 2 });
    expect(run(['lighten', '#f00', ' '])).toMatchObject({ code: 2 });
    expect(run(['readable', '#777', '#fff', '--space', 'p3'])).toMatchObject({
      code: 2,
      err: 'colordx: --space needs --apca',
    });
    expect(run(['over', '#f00', 'nope'])).toMatchObject({ code: 2, err: 'colordx: not a color: nope' });
    expect(run(['nope'])).toMatchObject({ code: 2, err: expect.stringContaining('unknown command: nope') });
  });
});

describe('options', () => {
  it('rejects an option the command does not take', () => {
    expect(run(['invert', '#f00', '--space', 'oklch'])).toMatchObject({
      code: 2,
      err: 'colordx: invert does not take --space',
    });
    expect(run(['invert', '#f00', '--nope'])).toMatchObject({ code: 2, err: 'colordx: unknown option: --nope' });
    expect(run(['lighten', '#f00', '--space'])).toMatchObject({ code: 2, err: 'colordx: --space needs a value' });
    expect(run(['lighten', '#f00', '--space', 'lab'])).toMatchObject({ code: 2 });
    expect(run(['lighten', '#f00', '--precision', 'x'])).toMatchObject({ code: 2 });
  });

  it('lists only options that exist', () => {
    for (const [name, c] of Object.entries(COMMANDS))
      for (const flag of c.flags ?? []) expect(FLAGS[flag], `${name} --${flag}`).toBeDefined();
  });

  it('prints the version and the help', () => {
    expect(run(['--version'])).toEqual({ out: pkg.version, err: '', code: 0 });
    const help = run(['--help']);
    expect(help.code).toBe(0);
    for (const name of Object.keys(COMMANDS)) expect(help.out).toContain(`  ${name} `);
    expect(run([])).toMatchObject({ out: help.out, code: 2 });
    expect(run(['mix', '--help']).out).toContain('usage: colordx mix <color> <other> [ratio]');
    expect(run(['mix', '-h']).out).toContain('--hue <value>');
    expect(run(['invert', '--help']).out).toBe(
      [
        'usage: colordx invert <color>',
        '',
        'invert each RGB channel',
        '',
        ...help.out.split('\n').filter((l) => /^  --(to|precision|json)/.test(l)),
      ].join('\n')
    );
    expect(run(['random', '--help']).out).toContain('usage: colordx random\n');
  });
});
