import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import pkg from '../package.json' with { type: 'json' };

const bin = fileURLToPath(new URL(`../${pkg.bin.colordx}`, import.meta.url));
const exec = (args: string[], input = '') => {
  const r = spawnSync(process.execPath, [bin, ...args], { input, encoding: 'utf8' });
  return { out: r.stdout, err: r.stderr, code: r.status };
};

describe('the built bin', () => {
  it('prints to stdout and exits 0', () => {
    expect(exec(['convert', '#3b82f6', '--to', 'hsl'])).toEqual({
      out: 'hsl(217.22 91.22% 59.8%)\n',
      err: '',
      code: 0,
    });
    expect(exec(['--version']).out).toBe(`${pkg.version}\n`);
  });

  it('reads stdin, so commands chain', () => {
    const lighter = exec(['lighten', '-', '0.2'], '#f00\n#0f0\n');
    expect(lighter.out).toBe('#ff6666\n#66ff66\n');
    expect(exec(['convert', '-', '--to', 'rgb'], lighter.out).out).toBe('rgb(255 102 102)\nrgb(102 255 102)\n');
  });

  it('reports on stderr with the exit code', () => {
    expect(exec(['readable', '#777', '#fff'])).toEqual({ out: 'false\n', err: '', code: 1 });
    expect(exec(['lighten', 'nope'])).toEqual({ out: '', err: 'colordx: not a color: nope\n', code: 2 });
  });
});
