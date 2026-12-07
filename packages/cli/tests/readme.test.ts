import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { COMMANDS } from '../src/commands.js';
import { run } from '../src/run.js';

const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8');
const page = readFileSync(new URL('../../../apps/playground/src/components/Cli.jsx', import.meta.url), 'utf8');
const words = (s: string) => [...s.matchAll(/'([^']*)'|(\S+)/g)].map((m) => m[1] ?? m[2]!);
const examples = [...readme.matchAll(/^(colordx .+?)\s+# (.+)$/gm)].map(([, line, expected]) => [line!, expected!]);

describe('README', () => {
  it('has examples to run', () => {
    expect(examples.length).toBeGreaterThan(15);
  });

  it.each(examples)('%s', (line, expected) => {
    let piped = '';
    for (const stage of line.split(' | ')) {
      const r = run(words(stage).slice(1), () => piped);
      expect(r.err).toBe('');
      piped = r.out;
    }
    expect(piped).toBe(expected);
  });

  it('names every command', () => {
    for (const name of Object.keys(COMMANDS))
      expect(readme, name).toMatch(new RegExp(`\`${name}[ \`]|, \`${name}\`|\`, \`${name}`));
  });

  it('has every command, with the same arguments, on the playground page', () => {
    for (const [name, c] of Object.entries(COMMANDS)) expect(page, name).toContain(`['${`${name} ${c.usage}`.trim()}`);
  });
});
