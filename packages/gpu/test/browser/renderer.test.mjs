// Renderer behaviour, run against a real WebGL2 context in headless Chrome.

import assert from 'node:assert/strict'
import { test } from 'node:test'

import { useBrowser } from './harness.mjs'

const inPage = useBrowser()

test('a real WebGL2 paint produces pixels', async () => {
  const r = await inPage(() => {
    const renderer = createRenderer()
    if (!renderer) return null
    const ok = renderer.paint(PAINT)
    const px = readPixels(renderer.gl)
    return { ok, painted: paintedPixels(px), total: px.length / 4, err: renderer.gl.getError() }
  })
  assert.ok(r, 'WebGL2 unavailable in this browser')
  assert.equal(r.ok, true)
  assert.equal(r.err, 0)
  assert.ok(r.painted > 100 && r.painted < r.total, `painted ${r.painted} of ${r.total}`)
})

const p3VsSrgb = simulate =>
  inPage(simulate => {
    const proto = WebGL2RenderingContext.prototype
    if (simulate === 'absent') delete proto.drawingBufferColorSpace
    if (simulate === 'ignored') {
      Object.defineProperty(proto, 'drawingBufferColorSpace', { configurable: true, get: () => 'srgb', set() {} })
    }
    const renderer = createRenderer()
    const srgb = paintAndRead(renderer, { ...PAINT, p3Output: false })
    const p3 = paintAndRead(renderer, { ...PAINT, p3Output: true })
    return {
      hasAttr: 'drawingBufferColorSpace' in renderer.gl,
      space: renderer.gl.drawingBufferColorSpace,
      painted: paintedPixels(srgb),
      differing: diffPixels(srgb, p3),
    }
  }, simulate)

test('p3Output stays sRGB when drawingBufferColorSpace is absent', async () => {
  const r = await p3VsSrgb('absent')
  assert.equal(r.hasAttr, false, 'simulation failed: attribute still present')
  assert.ok(r.painted > 100)
  assert.equal(r.differing, 0, `${r.differing} of ${r.painted} painted pixels were P3-encoded into an sRGB buffer`)
})

test('p3Output stays sRGB when the display-p3 assignment is ignored', async () => {
  const r = await p3VsSrgb('ignored')
  assert.equal(r.space, 'srgb', 'simulation failed: buffer is not sRGB')
  assert.ok(r.painted > 100)
  assert.equal(r.differing, 0, `${r.differing} of ${r.painted} painted pixels were P3-encoded into an sRGB buffer`)
})

test('p3Output still encodes for P3 where the drawing buffer supports it', async t => {
  const r = await p3VsSrgb('supported')
  if (r.space !== 'display-p3') return t.skip('this browser has no display-p3 WebGL drawing buffer')
  assert.ok(r.differing > 100, `only ${r.differing} pixels differ between the sRGB and P3 frames`)
})

test('the last frame is back on the canvas after a context restore', async () => {
  const r = await inPage(async () => {
    const renderer = createRenderer({ contextAttributes: { preserveDrawingBuffer: true } })
    const gl = renderer.gl
    const before = paintAndRead(renderer, PAINT)
    await loseContext(gl)
    const paintWhileLost = renderer.paint(PAINT)
    await restoreContext(gl)
    const afterRestore = readPixels(gl)
    const repaintOk = renderer.paint(PAINT)
    return {
      paintedBefore: paintedPixels(before),
      paintWhileLost,
      paintedAfterRestore: paintedPixels(afterRestore),
      differingAfterRestore: diffPixels(before, afterRestore),
      repaintOk,
      differingAfterRepaint: diffPixels(before, readPixels(gl)),
    }
  })
  assert.ok(r.paintedBefore > 100)
  assert.equal(r.paintWhileLost, false, 'paint() must report false while the context is lost')
  assert.equal(r.repaintOk, true)
  assert.equal(r.differingAfterRepaint, 0, 'control: a manual repaint after restore should match the original')
  assert.equal(
    r.differingAfterRestore,
    0,
    `canvas shows ${r.paintedAfterRestore} painted pixels after restore, ${r.paintedBefore} before`
  )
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
    return { wrongPlane, noPlane, wrongGamut, differing: diffPixels(before, readPixels(renderer.gl)) }
  })
  assert.match(r.wrongPlane, /unknown plane "ab" for model "oklch"/)
  assert.match(r.noPlane, /unknown plane "undefined"/)
  assert.match(r.wrongGamut, /unknown gamut "cmyk"/)
  assert.equal(r.differing, 0, 'a rejected paint must leave the previous frame alone')
})

const createWithRejectedShader = () =>
  inPage(() => {
    const canvas = makeCanvas()
    const listeners = spyListeners(canvas)
    rejectShaders()
    try {
      return { threw: false, isNull: createChartRenderer(canvas) === null, ...listeners }
    } catch (e) {
      return { threw: true, message: String(e.message).slice(0, 80), ...listeners }
    }
  })

test('a shader the driver rejects yields null, not a throw', async () => {
  const r = await createWithRejectedShader()
  assert.equal(r.threw, false, `createChartRenderer threw: ${r.message}`)
  assert.equal(r.isNull, true)
})

test('a failed creation leaves no listeners on the canvas', async () => {
  const r = await createWithRejectedShader()
  assert.equal(r.added - r.removed, 0, `${r.added} listeners added, ${r.removed} removed`)
})

test('a compile failure on restore is contained and paint() reports false', async () => {
  const r = await inPage(async () => {
    const renderer = createRenderer()
    const gl = renderer.gl
    renderer.paint(PAINT)
    const uncaught = []
    window.addEventListener('error', e => {
      uncaught.push(String(e.message).slice(0, 80))
      e.preventDefault()
    })
    await loseContext(gl)
    rejectShaders()
    await restoreContext(gl)
    drainErrors(gl)
    const painted = renderer.paint(PAINT)
    return { uncaught, painted, glError: gl.getError() }
  })
  assert.deepEqual(r.uncaught, [], 'uncaught error escaped the restore handler')
  assert.equal(r.painted, false, `paint() returned ${r.painted} with no usable program (GL error ${r.glError})`)
})

const DISTURBANCES = {
  'no program bound': `gl.useProgram(null)`,
  'another program bound': `
    const mk = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s }
    const p = gl.createProgram()
    gl.attachShader(p, mk(gl.VERTEX_SHADER, '#version 300 es\\nvoid main(){gl_Position=vec4(0.0);}'))
    gl.attachShader(p, mk(gl.FRAGMENT_SHADER, '#version 300 es\\nprecision highp float;out vec4 f;void main(){f=vec4(1.0,0.0,1.0,1.0);}'))
    gl.linkProgram(p)
    gl.useProgram(p)`,
  'a second renderer on the same canvas': `createChartRenderer(gl.canvas, { model: 'okhsl' })`,
  'scissor test on': `gl.enable(gl.SCISSOR_TEST); gl.scissor(0, 0, 4, 4)`,
  'blending on': `gl.enable(gl.BLEND); gl.blendFunc(gl.ZERO, gl.ONE)`,
  'color mask off': `gl.colorMask(false, false, false, false)`,
  'face culling on': `gl.enable(gl.CULL_FACE); gl.cullFace(gl.FRONT)`,
  'texture unit changed': `gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())`,
  'LUT texture unbound from unit 0': `gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, null)`,
}

for (const [name, disturb] of Object.entries(DISTURBANCES)) {
  for (const stretch of [false, true]) {
    test(`paint() survives "${name}" (${stretch ? 'chromaLUT stretch' : 'plain'})`, async () => {
      const r = await inPage(
        ({ disturb, stretch }) => {
          const renderer = createRenderer()
          const gl = renderer.gl
          const opts = {
            ...PAINT,
            gamuts: [
              { space: 'srgb', border: [1, 1, 1, 1] },
              { space: 'p3', fill: true },
            ],
          }
          if (stretch) opts.chromaLUT = math.maxChromaLUT({ model: 'oklch', hue: opts.value, gamut: 'p3' })
          const ref = paintAndRead(renderer, opts)
          gl.clearColor(1, 0, 1, 1)
          gl.clear(gl.COLOR_BUFFER_BIT)
          new Function('gl', disturb)(gl)
          drainErrors(gl)
          renderer.paint(opts)
          const glError = gl.getError()
          return { painted: paintedPixels(ref), differing: diffPixels(ref, readPixels(gl)), total: ref.length / 4, glError }
        },
        { disturb, stretch }
      )
      assert.ok(r.painted > 100)
      assert.equal(r.differing, 0, `${r.differing} of ${r.total} pixels differ from the reference (GL error ${r.glError})`)
      assert.equal(r.glError, 0, `GL error ${r.glError}`)
    })
  }
}
