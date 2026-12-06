import assert from 'node:assert/strict'
import { test } from 'node:test'

import { createChartRenderer, math } from '../src/index.js'
import { GAMUTS, MODELS, getPlane } from '../src/spaces.js'

test('every model has three planes that each use all three component slots', () => {
  for (const [model, { planes }] of Object.entries(MODELS)) {
    assert.equal(Object.keys(planes).length, 3, model)
    for (const [plane, { x, y, fixed }] of Object.entries(planes)) {
      assert.deepEqual([x, y, fixed].sort(), [0, 1, 2], `${model} ${plane}`)
    }
  }
})

test('a plane belongs to its model family', () => {
  assert.deepEqual(getPlane('oklch', 'cl'), { x: 0, y: 1, fixed: 2 })
  assert.deepEqual(getPlane('okhsv', 'sv'), { x: 1, y: 2, fixed: 0 })
  assert.throws(() => getPlane('oklch', 'ab'), /unknown plane "ab" for model "oklch" \(cl, ch, lh\)/)
  assert.throws(() => getPlane('okhsl', 'sv'), /unknown plane "sv" for model "okhsl" \(sl, hs, hl\)/)
  assert.throws(() => getPlane('oklab', undefined), /unknown plane "undefined"/)
  assert.throws(() => getPlane('oklch', 'toString'), /unknown plane/)
})

test('createChartRenderer throws on an unknown model before touching the canvas', () => {
  const canvas = { getContext: () => assert.fail('getContext called') }
  assert.throws(() => createChartRenderer(canvas, { model: 'hsl' }), /unknown model "hsl" \(oklch, lch, oklab, lab, okhsl, okhsv\)/)
})

test('the chroma helpers name the models and gamuts they accept', () => {
  assert.throws(() => math.maxChroma({ model: 'okhsl', lightness: 0.5, hue: 0 }), /unknown model "okhsl" \(oklch, lch, oklab, lab\)/)
  assert.throws(() => math.maxChroma({ lightness: 0.5, hue: 0, gamut: 'cmyk' }), /unknown gamut "cmyk"/)
})

test('every gamut in the table is accepted by the chroma helpers', () => {
  for (const { name } of GAMUTS) {
    assert.ok(math.maxChroma({ lightness: 0.6, hue: 30, gamut: name }) > 0, name)
  }
})
