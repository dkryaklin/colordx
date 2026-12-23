import { readdirSync } from 'node:fs';
import * as core from '@colordx/core';
import { describe, expect, it } from 'vitest';
import { Colordx, PLUGINS } from '../src/colors.js';
import { COMMANDS } from '../src/commands.js';

const pluginDir = new URL('../../core/src/plugins/', import.meta.url);
const pluginNames = readdirSync(pluginDir).map((f) => f.replace(/\.ts$/, ''));

const NOT_EXPOSED = new Set([
  'constructor',
  'toString',
  'colordx',
  'extend',
  'Colordx',
  'toHex8',
  'toHexByte',
  'createNearest',
  'parseNameString',
]);
const CHANNEL_MATH = /Channels(Into)?$|Linear(Into|Srgb|AndSrgb)?(Into)?$|^linearSrgbToOklab(Into)?$/;

const covered = new Set(Object.values(COMMANDS).flatMap((c) => c.covers));
const missing = (names: string[]) =>
  names.filter((n) => !n.startsWith('_') && !covered.has(n) && !NOT_EXPOSED.has(n) && !CHANNEL_MATH.test(n));

describe('the CLI covers @colordx/core', () => {
  it('registers every plugin', () => {
    expect(Object.keys(PLUGINS).sort()).toEqual(pluginNames.sort());
  });

  it('has a command for every Colordx method', () => {
    expect(missing(Object.getOwnPropertyNames(Colordx.prototype))).toEqual([]);
    const statics = Colordx as unknown as Record<string, unknown>;
    expect(missing(Object.getOwnPropertyNames(Colordx).filter((n) => typeof statics[n] === 'function'))).toEqual([]);
  });

  it('has a command for every function the entry and the plugins export', async () => {
    const functions = (m: Record<string, unknown>) => Object.keys(m).filter((k) => typeof m[k] === 'function');
    expect(missing(functions(core))).toEqual([]);
    for (const name of pluginNames) {
      const plugin = (await import(`@colordx/core/plugins/${name}`)) as Record<string, unknown>;
      expect(missing(functions(plugin).filter((k) => k !== 'default')), name).toEqual([]);
    }
  });

  it('names only methods that exist', () => {
    const real = new Set([
      ...Object.getOwnPropertyNames(Colordx.prototype),
      ...Object.getOwnPropertyNames(Colordx),
      ...Object.keys(core),
      'inGamutP3',
      'inGamutRec2020',
      'inGamutA98',
      'inGamutProphoto',
      'average',
    ]);
    expect([...covered].filter((n) => !real.has(n))).toEqual([]);
  });
});
