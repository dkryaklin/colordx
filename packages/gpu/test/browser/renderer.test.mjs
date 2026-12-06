// Renderer behaviour, run against a real WebGL2 context in headless Chrome.

import assert from 'node:assert/strict'
import { test } from 'node:test'

import { useBrowser } from './harness.mjs'

const inPage = useBrowser()

test('a paint lands on the canvas, which stays a 2d canvas', async () => {
  const r = await inPage(() => {
    const renderer = createRenderer()
    if (!renderer) return null
    const ok = renderer.paint(PAINT)
    const px = readPixels(renderer)
    return {
      ok,
      painted: paintedPixels(px),
      total: px.length / 4,
      err: engineGl().getError(),
      is2d: renderer.canvas.getContext('2d') instanceof CanvasRenderingContext2D,
    }
  })
  assert.ok(r, 'WebGL2 unavailable in this browser')
  assert.equal(r.ok, true)
  assert.equal(r.err, 0)
  assert.equal(r.is2d, true)
  assert.ok(r.painted > 100 && r.painted < r.total, `painted ${r.painted} of ${r.total}`)
})

test('forty renderers of mixed models share one WebGL context per color space', async () => {
  const r = await inPage(() => {
    const created = []
    const original = OffscreenCanvas.prototype.getContext
    OffscreenCanvas.prototype.getContext = function (type, ...rest) {
      if (type === 'webgl2') created.push(this)
      return original.call(this, type, ...rest)
    }
    const paints = {
      oklch: PAINT,
      oklab: { plane: 'ab', value: 0.7, xMin: -0.4, xMax: 0.4, yMin: -0.4, yMax: 0.4 },
      okhsl: { plane: 'sl', value: 210, xMax: 100, yMax: 100 },
      lch: { plane: 'cl', value: 40, xMax: 100, yMax: 150 },
    }
    const painted = []
    Object.keys(paints).forEach(model => {
      for (let i = 0; i < 10; i++) {
        const renderer = createRenderer({ model })
        renderer.paint({ ...paints[model], p3Output: i % 2 === 1 })
        painted.push(paintedPixels(readPixels(renderer)))
      }
    })
    return { contexts: new Set(created).size, blank: painted.filter(n => n < 100).length, err: engineGl().getError() }
  })
  assert.ok(r.contexts <= 2, `${r.contexts} contexts created`)
  assert.equal(r.blank, 0)
  assert.equal(r.err, 0)
})

const paintSmall = afterLarge =>
  inPage(afterLarge => {
    if (afterLarge) createRenderer({}, 200, 120).paint(PAINT)
    const small = createRenderer({}, 96, 64)
    const first = Array.from(paintAndRead(small, PAINT))
    const large = createRenderer({ model: 'okhsl' }, 300, 300)
    large.paint({ plane: 'sl', value: 30, xMax: 100, yMax: 100 })
    const again = Array.from(paintAndRead(small, PAINT))
    return { first, again }
  }, afterLarge)

test('canvases of different sizes do not disturb each other', async () => {
  const alone = await paintSmall(false)
  const mixed = await paintSmall(true)
  assert.ok(alone.first.some(v => v !== 0))
  assert.deepEqual(mixed.first, alone.first, 'a small canvas painted after a large one')
  assert.deepEqual(mixed.again, alone.first, 'a small canvas repainted after a larger one of another model')
})

test('the frame ignores, and leaves alone, the 2d state the page set', async () => {
  const r = await inPage(() => {
    const plain = paintAndRead(createRenderer(), PAINT)
    const renderer = createRenderer()
    const ctx = renderer.canvas.getContext('2d')
    ctx.fillStyle = '#f0f'
    ctx.fillRect(0, 0, 64, 64)
    ctx.setTransform(2, 0, 0, 2, 10, 10)
    ctx.globalAlpha = 0.3
    ctx.globalCompositeOperation = 'lighter'
    const styled = paintAndRead(renderer, PAINT)
    const t = ctx.getTransform()
    return {
      differing: diffPixels(plain, styled),
      alpha: ctx.globalAlpha,
      composite: ctx.globalCompositeOperation,
      transform: [t.a, t.d, t.e, t.f],
    }
  })
  assert.equal(r.differing, 0)
  assert.ok(Math.abs(r.alpha - 0.3) < 1e-6)
  assert.equal(r.composite, 'lighter')
  assert.deepEqual(r.transform, [2, 2, 10, 10])
})

test('a canvas that already has a WebGL context is refused with a TypeError', async () => {
  const r = await inPage(() => {
    const canvas = makeCanvas()
    canvas.getContext('webgl2')
    const renderer = createChartRenderer(canvas)
    try {
      renderer.paint(PAINT)
      return null
    } catch (e) {
      return { name: e.name, message: e.message }
    }
  })
  assert.equal(r?.name, 'TypeError')
  assert.match(r.message, /already has a context that is not 2d/)
})

test('a destroyed renderer paints nothing, and the next one still works', async () => {
  const r = await inPage(() => {
    const first = createRenderer()
    first.paint(PAINT)
    first.destroy()
    first.destroy()
    const afterDestroy = first.paint(PAINT)
    const second = createRenderer()
    return { afterDestroy, painted: paintedPixels(paintAndRead(second, PAINT)) }
  })
  assert.equal(r.afterDestroy, false)
  assert.ok(r.painted > 100)
})

const p3VsSrgb = simulate =>
  inPage(simulate => {
    const proto = WebGL2RenderingContext.prototype
    if (simulate === 'absent') delete proto.drawingBufferColorSpace
    if (simulate === 'ignored') {
      Object.defineProperty(proto, 'drawingBufferColorSpace', { configurable: true, get: () => 'srgb', set() {} })
    }
    const srgb = paintAndRead(createRenderer(), { ...PAINT, p3Output: false }, 'srgb')
    const wide = createRenderer()
    wide.paint({ ...PAINT, p3Output: true })
    const p3AsSrgb = readPixels(wide, 'srgb')
    const p3Raw = readPixels(wide, 'display-p3')
    const gl = engineGl(true)
    return {
      hasAttr: 'drawingBufferColorSpace' in gl,
      space: gl.drawingBufferColorSpace,
      canvasSpace: wide.canvas.getContext('2d').getContextAttributes().colorSpace,
      painted: paintedPixels(srgb),
      sameColors: maxDiff(srgb, p3AsSrgb),
      rawDiffering: diffPixels(srgb, p3Raw),
    }
  }, simulate)

test('p3Output shows the same colors when drawingBufferColorSpace is absent', async () => {
  const r = await p3VsSrgb('absent')
  assert.equal(r.hasAttr, false, 'simulation failed: attribute still present')
  assert.ok(r.painted > 100)
  assert.equal(r.sameColors, 0, `colors are off by up to ${r.sameColors} on a channel`)
  assert.equal(r.canvasSpace, 'srgb')
})

test('p3Output shows the same colors when the display-p3 assignment is ignored', async () => {
  const r = await p3VsSrgb('ignored')
  assert.equal(r.space, 'srgb', 'simulation failed: buffer is not sRGB')
  assert.ok(r.painted > 100)
  assert.equal(r.sameColors, 0, `colors are off by up to ${r.sameColors} on a channel`)
  assert.equal(r.canvasSpace, 'srgb')
})

test('p3Output encodes for P3 where it is supported, and the colors still match sRGB', async t => {
  const r = await p3VsSrgb('supported')
  if (r.space !== 'display-p3') return t.skip('this browser has no display-p3 WebGL drawing buffer')
  assert.equal(r.canvasSpace, 'display-p3')
  assert.ok(r.rawDiffering > 100, `only ${r.rawDiffering} pixels differ between the sRGB and P3 encodings`)
  assert.ok(r.sameColors <= 8, `colors are off by up to ${r.sameColors} on a channel after an 8-bit P3 → sRGB read`)
})

test('the canvas keeps its frame through a context loss, and paints again after restore', async () => {
  const r = await inPage(async () => {
    const renderer = createRenderer()
    const gl = engineGl()
    const before = paintAndRead(renderer, PAINT)
    await loseContext(gl)
    const paintWhileLost = renderer.paint({ ...PAINT, value: 30 })
    const duringLoss = readPixels(renderer)
    const createdWhileLost = createRenderer()
    await restoreContext(gl)
    const repaintOk = renderer.paint(PAINT)
    return {
      paintedBefore: paintedPixels(before),
      paintWhileLost,
      differingDuringLoss: diffPixels(before, duringLoss),
      repaintOk,
      differingAfterRepaint: diffPixels(before, readPixels(renderer)),
      lateRenderer: paintedPixels(paintAndRead(createdWhileLost, PAINT)),
    }
  })
  assert.ok(r.paintedBefore > 100)
  assert.equal(r.paintWhileLost, false)
  assert.equal(r.differingDuringLoss, 0, 'the canvas lost its frame')
  assert.equal(r.repaintOk, true)
  assert.equal(r.differingAfterRepaint, 0)
  assert.ok(r.lateRenderer > 100, 'a renderer created during the loss paints after restore')
})

test('paint() throws on a plane the model does not have, and on an unknown gamut', async () => {
  const r = await inPage(() => {
    const message = fn => {
      try {
        fn()
        return null
      } catch (e) {
        return e.message
      }
    }
    const renderer = createRenderer()
    const before = paintAndRead(renderer, PAINT)
    const wrongPlane = message(() => renderer.paint({ ...PAINT, plane: 'ab' }))
    const noPlane = message(() => renderer.paint({ ...PAINT, plane: undefined }))
    const wrongGamut = message(() => renderer.paint({ ...PAINT, gamuts: [{ space: 'cmyk', fill: true }] }))
    return { wrongPlane, noPlane, wrongGamut, differing: diffPixels(before, readPixels(renderer)) }
  })
  assert.match(r.wrongPlane, /unknown plane "ab" for model "oklch"/)
  assert.match(r.noPlane, /unknown plane "undefined"/)
  assert.match(r.wrongGamut, /unknown gamut "cmyk"/)
  assert.equal(r.differing, 0, 'a rejected paint must leave the previous frame alone')
})

test('a shader the driver rejects yields null, and a later renderer still works', async () => {
  const r = await inPage(() => {
    const original = WebGL2RenderingContext.prototype.getShaderParameter
    rejectShaders()
    let rejected
    try {
      rejected = createChartRenderer(makeCanvas())
    } catch (e) {
      return { threw: e.message }
    }
    WebGL2RenderingContext.prototype.getShaderParameter = original
    return { isNull: rejected === null, painted: paintedPixels(paintAndRead(createRenderer(), PAINT)) }
  })
  assert.equal(r.threw, undefined, `createChartRenderer threw: ${r.threw}`)
  assert.equal(r.isNull, true)
  assert.ok(r.painted > 100)
})

test('a compile failure after a restore is contained and paint() reports false', async () => {
  const r = await inPage(async () => {
    const renderer = createRenderer()
    const gl = engineGl()
    renderer.paint(PAINT)
    const uncaught = []
    window.addEventListener('error', e => {
      uncaught.push(String(e.message).slice(0, 80))
      e.preventDefault()
    })
    await loseContext(gl)
    rejectShaders()
    await restoreContext(gl)
    return { uncaught, painted: renderer.paint(PAINT) }
  })
  assert.deepEqual(r.uncaught, [])
  assert.equal(r.painted, false)
})
