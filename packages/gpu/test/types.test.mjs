// The hand-written .d.ts files must declare exactly what the modules export.

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

import * as chunks from '../src/chunks.js'
import * as math from '../src/math.js'

const declared = file =>
  [...readFileSync(new URL(`../src/${file}`, import.meta.url), 'utf8').matchAll(/^export (?:const|function) (\w+)/gm)]
    .map(m => m[1])
    .sort()

for (const [file, module] of [
  ['chunks.d.ts', chunks],
  ['math.d.ts', math],
]) {
  test(`${file} declares every export, and nothing else`, () => {
    assert.deepEqual(declared(file), Object.keys(module).sort())
  })
}
