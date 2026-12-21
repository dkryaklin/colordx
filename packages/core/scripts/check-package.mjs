// Packs the built package, unpacks it into a temp folder and loads it as a consumer would, with require() and import.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const root = join(import.meta.dirname, '..');
const tmp = mkdtempSync(join(tmpdir(), 'colordx-package-'));

try {
  const pkg = join(tmp, 'node_modules', '@colordx', 'core');
  mkdirSync(pkg, { recursive: true });
  execFileSync('pnpm', ['pack', '--pack-destination', tmp], { cwd: root, stdio: ['ignore', 'ignore', 'inherit'] });
  const tarball = readdirSync(tmp).find((f) => f.endsWith('.tgz'));
  execFileSync('tar', ['-xzf', join(tmp, tarball), '-C', pkg, '--strip-components=1']);

  const loader = join(tmp, 'load.mjs');
  writeFileSync(loader, 'export const load = (id) => import(id);\n');
  const { load } = await import(pathToFileURL(loader).href);
  const require = createRequire(loader);

  const cjs = require('@colordx/core');
  const esm = await load('@colordx/core');
  const plugins = readdirSync(join(root, 'src/plugins')).map((f) => `plugins/${f.replace(/\.ts$/, '')}`);
  assert.ok(plugins.length > 0);

  for (const name of [...plugins, 'tinycolor']) {
    const id = `@colordx/core/${name}`;
    const required = require(id);
    const imported = await load(id);
    assert.equal(typeof required, 'function', `require('${id}') is not a function`);
    assert.equal(required.default, required, `require('${id}').default is not the same function`);
    assert.equal(typeof imported.default, 'function', `import '${id}' has no default function`);
    for (const key of Object.keys(imported)) {
      assert.equal(typeof required[key], typeof imported[key], `require('${id}').${key} differs from import`);
    }
    if (name === 'tinycolor') continue;
    cjs.extend([required]);
    cjs.extend([required.default]);
    esm.extend([imported.default]);
  }

  for (const id of ['@colordx/core', '@colordx/core/fn']) {
    assert.deepEqual(Object.keys(require(id)).sort(), Object.keys(await load(id)).sort(), `exports of ${id}`);
  }

  for (const { colordx } of [cjs, esm]) {
    assert.equal(colordx('red').mix('blue', 0.5, 'lab').toHex(), '#c10088');
    assert.equal(colordx('#ff0000').minify({ name: true }), 'red');
  }

  const wide = 'color(display-p3 0 1 0 / 0.5)';
  for (const [from, to] of [
    [cjs, esm],
    [esm, cjs],
  ]) {
    assert.equal(to.colordx(from.colordx(wide)).toOklchString(), from.colordx(wide).toOklchString());
    assert.equal(to.colordx(from.colordx('nope')).isValid(), false);
  }

  console.log(`package ok: ${plugins.length} plugins and tinycolor load with require() and import`);
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
