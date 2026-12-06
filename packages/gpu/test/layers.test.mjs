import assert from 'node:assert/strict'
import { test } from 'node:test'

import { resolveLayers } from '../src/layers.js'

const W = [1, 1, 1, 1]
const G = [0.5, 0.5, 0.5, 1]

test('no gamuts: fills srgb, no borders', () => {
  const r = resolveLayers({})
  assert.deepEqual(r.fill, [1, 0, 0, 0, 0])
  assert.equal(r.borderCount, 0)
})

test('gamuts: a98 working gamut over an sRGB reference edge', () => {
  const r = resolveLayers({
    gamuts: [
      { space: 'srgb', border: W },
      { space: 'a98', fill: true, border: G },
    ],
  })
  assert.deepEqual(r.fill, [0, 0, 1, 0, 0]) // only a98 fills; srgb is reference-only
  assert.equal(r.borderCount, 2)
  assert.equal(r.borderGamut[0], 0) // srgb edge
  assert.equal(r.borderGamut[1], 2) // a98 edge
})

test('gamuts: prophoto fill + border resolves to index 4', () => {
  const r = resolveLayers({ gamuts: [{ space: 'prophoto', fill: true, border: W }] })
  assert.deepEqual(r.fill, [0, 0, 0, 0, 1])
  assert.equal(r.borderGamut[0], 4)
})

test('gamuts: an unknown space throws', () => {
  assert.throws(() => resolveLayers({ gamuts: [{ space: 'cmyk', fill: true }] }), /unknown gamut "cmyk" \(srgb, p3, a98, rec2020, prophoto\)/)
})

test('gamuts: five borders fit, a sixth throws', () => {
  const five = ['srgb', 'p3', 'a98', 'rec2020', 'prophoto'].map(space => ({ space, border: W }))
  assert.equal(resolveLayers({ gamuts: five }).borderCount, 5)
  assert.throws(() => resolveLayers({ gamuts: [...five, { space: 'srgb', border: W }] }), /at most 5 gamut borders/)
})
