// Regression tests for four renderer bugs, run against a real WebGL2 context in
// headless Chrome. Each asserts the CORRECT behaviour, so it fails while the bug
// exists and passes once it is fixed.

import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'

import { launch, openPage } from './harness.mjs'

let browser
before(async () => {
  browser = await launch()
})
after(async () => {
  await browser?.close()
})

// --- sanity: the harness really renders ------------------------------------

test('harness: a real WebGL2 paint produces pixels', async () => {
  const page = await openPage(browser)
  const r = await page.evaluate(async () => {
    const { createChartRenderer } = await import('/src/index.js')
    const renderer = createChartRenderer(makeCanvas(), { model: 'oklch' })
    if (!renderer) return null
    const ok = renderer.paint({ plane: 'cl', value: 150, xMax: 1, yMax: 0.37, gamuts: [{ space: 'srgb', fill: true }] })
    const px = readPixels(renderer.gl)
    return { ok, painted: paintedPixels(px), total: px.length / 4, err: renderer.gl.getError() }
  })
  await page.close()
  assert.ok(r, 'WebGL2 unavailable in this browser')
  assert.equal(r.ok, true)
  assert.equal(r.err, 0)
  assert.ok(r.painted > 100 && r.painted < r.total, `painted ${r.painted} of ${r.total}`)
})

// --- bug 1: p3Output where the drawing buffer cannot become display-p3 -------
// README: "silently stays sRGB elsewhere". So with no P3 drawing buffer the
// p3Output frame must be byte-identical to the sRGB frame.

const P3_PAINT = `{ plane: 'cl', value: 150, xMax: 1, yMax: 0.37, gamuts: [{ space: 'srgb', fill: true }] }`

async function p3VsSrgb(simulate) {
  const page = await openPage(browser)
  const r = await page.evaluate(
    async ({ simulate, paint }) => {
      const proto = WebGL2RenderingContext.prototype
      if (simulate === 'absent') {
        // an older browser: the attribute does not exist at all
        delete proto.drawingBufferColorSpace
      } else {
        // the attribute exists but 'display-p3' is not an accepted value, so the
        // assignment is ignored (WebIDL drops an unknown enum value silently)
        Object.defineProperty(proto, 'drawingBufferColorSpace', { configurable: true, get: () => 'srgb', set() {} })
      }
      const { createChartRenderer } = await import('/src/index.js')
      const renderer = createChartRenderer(makeCanvas(), { model: 'oklch' })
      const opts = eval(`(${paint})`)
      renderer.paint({ ...opts, p3Output: false })
      const srgb = readPixels(renderer.gl)
      renderer.paint({ ...opts, p3Output: true })
      const p3 = readPixels(renderer.gl)
      return {
        hasAttr: 'drawingBufferColorSpace' in renderer.gl,
        space: renderer.gl.drawingBufferColorSpace,
        painted: paintedPixels(srgb),
        differing: diffPixels(srgb, p3),
      }
    },
    { simulate, paint: P3_PAINT }
  )
  await page.close()
  return r
}

test('bug 1a: p3Output stays sRGB when drawingBufferColorSpace is absent', async () => {
  const r = await p3VsSrgb('absent')
  assert.equal(r.hasAttr, false, 'simulation failed: attribute still present')
  assert.ok(r.painted > 100)
  assert.equal(r.differing, 0, `${r.differing} of ${r.painted} painted pixels were P3-encoded into an sRGB buffer`)
})

test('bug 1b: p3Output stays sRGB when the display-p3 assignment is ignored', async () => {
  const r = await p3VsSrgb('ignored')
  assert.equal(r.space, 'srgb', 'simulation failed: buffer is not sRGB')
  assert.ok(r.painted > 100)
  assert.equal(r.differing, 0, `${r.differing} of ${r.painted} painted pixels were P3-encoded into an sRGB buffer`)
})

// control for the fix: where display-p3 IS supported, p3Output must still encode for P3
test('p3Output still encodes for P3 where the drawing buffer supports it', async () => {
  const page = await openPage(browser)
  const r = await page.evaluate(async paint => {
    const { createChartRenderer } = await import('/src/index.js')
    const renderer = createChartRenderer(makeCanvas(), { model: 'oklch' })
    const opts = eval(`(${paint})`)
    renderer.paint({ ...opts, p3Output: false })
    const srgb = readPixels(renderer.gl)
    renderer.paint({ ...opts, p3Output: true })
    const p3 = readPixels(renderer.gl)
    return { space: renderer.gl.drawingBufferColorSpace, differing: diffPixels(srgb, p3) }
  }, P3_PAINT)
  await page.close()
  if (r.space !== 'display-p3') return // this browser has no P3 WebGL: bug 1a/1b cover it
  assert.ok(r.differing > 100, `only ${r.differing} pixels differ between the sRGB and P3 frames`)
})

// --- bug 2: context loss and restore ---------------------------------------
// README: "it re-initializes automatically on restore". After a restore the
// canvas must show the last frame again without the caller doing anything.

test('bug 2: the last frame is back on the canvas after a context restore', async () => {
  const page = await openPage(browser)
  const r = await page.evaluate(async () => {
    const { createChartRenderer } = await import('/src/index.js')
    const canvas = makeCanvas()
    const renderer = createChartRenderer(canvas, { model: 'oklch', contextAttributes: { preserveDrawingBuffer: true } })
    const gl = renderer.gl
    const opts = { plane: 'cl', value: 150, xMax: 1, yMax: 0.37, gamuts: [{ space: 'srgb', fill: true }] }
    renderer.paint(opts)
    const before = readPixels(gl)

    const ext = gl.getExtension('WEBGL_lose_context')
    const once = name => new Promise(res => canvas.addEventListener(name, res, { once: true }))
    const lost = once('webglcontextlost')
    ext.loseContext()
    await lost
    // restoreContext is only allowed once the lost event has finished dispatching
    await tick()
    const paintWhileLost = renderer.paint(opts)
    const restored = once('webglcontextrestored')
    ext.restoreContext()
    await restored
    await tick()

    const afterRestore = readPixels(gl)
    // control: the renderer itself still works if the caller repaints by hand
    const repaintOk = renderer.paint(opts)
    const afterRepaint = readPixels(gl)
    return {
      paintedBefore: paintedPixels(before),
      paintWhileLost,
      paintedAfterRestore: paintedPixels(afterRestore),
      differingAfterRestore: diffPixels(before, afterRestore),
      repaintOk,
      differingAfterRepaint: diffPixels(before, afterRepaint),
    }
  })
  await page.close()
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

// --- bug 3: shader compile failure -----------------------------------------
// Contract: createChartRenderer returns null when the GPU path is unusable, so
// the caller falls back to CPU. A driver rejecting the shader is that case.

test('bug 3a: a shader the driver rejects yields null, not a throw', async () => {
  const page = await openPage(browser)
  const r = await page.evaluate(async () => {
    const { createChartRenderer } = await import('/src/index.js')
    const canvas = makeCanvas()
    let added = 0
    let removed = 0
    const add = canvas.addEventListener.bind(canvas)
    const remove = canvas.removeEventListener.bind(canvas)
    canvas.addEventListener = (...a) => (added++, add(...a))
    canvas.removeEventListener = (...a) => (removed++, remove(...a))
    WebGL2RenderingContext.prototype.getShaderParameter = () => false
    try {
      const renderer = createChartRenderer(canvas, { model: 'oklch' })
      return { threw: false, isNull: renderer === null, added, removed }
    } catch (e) {
      return { threw: true, message: String(e.message).slice(0, 80), added, removed }
    }
  })
  await page.close()
  assert.equal(r.threw, false, `createChartRenderer threw: ${r.message}`)
  assert.equal(r.isNull, true)
})

test('bug 3b: a failed creation leaves no listeners on the canvas', async () => {
  const page = await openPage(browser)
  const r = await page.evaluate(async () => {
    const { createChartRenderer } = await import('/src/index.js')
    const canvas = makeCanvas()
    let added = 0
    let removed = 0
    const add = canvas.addEventListener.bind(canvas)
    const remove = canvas.removeEventListener.bind(canvas)
    canvas.addEventListener = (...a) => (added++, add(...a))
    canvas.removeEventListener = (...a) => (removed++, remove(...a))
    WebGL2RenderingContext.prototype.getShaderParameter = () => false
    try {
      createChartRenderer(canvas, { model: 'oklch' })
    } catch {
      // bug 3a covers the throw; this test is about what is left behind
    }
    return { added, removed }
  })
  await page.close()
  assert.equal(r.added - r.removed, 0, `${r.added} listeners added, ${r.removed} removed`)
})

test('bug 3c: a compile failure on restore is contained and paint() reports false', async () => {
  const page = await openPage(browser)
  const r = await page.evaluate(async () => {
    const { createChartRenderer } = await import('/src/index.js')
    const canvas = makeCanvas()
    const renderer = createChartRenderer(canvas, { model: 'oklch' })
    const gl = renderer.gl
    const opts = { plane: 'cl', value: 150, xMax: 1, yMax: 0.37, gamuts: [{ space: 'srgb', fill: true }] }
    renderer.paint(opts)

    const uncaught = []
    window.addEventListener('error', e => {
      uncaught.push(String(e.message).slice(0, 80))
      e.preventDefault()
    })
    const ext = gl.getExtension('WEBGL_lose_context')
    const once = name => new Promise(res => canvas.addEventListener(name, res, { once: true }))
    const lost = once('webglcontextlost')
    ext.loseContext()
    await lost
    await tick()
    WebGL2RenderingContext.prototype.getShaderParameter = () => false
    const restored = once('webglcontextrestored')
    ext.restoreContext()
    await restored
    await tick()

    while (gl.getError() !== 0);
    const painted = renderer.paint(opts)
    return { uncaught, painted, glError: gl.getError() }
  })
  await page.close()
  assert.deepEqual(r.uncaught, [], 'uncaught error escaped the restore handler')
  assert.equal(r.painted, false, `paint() returned ${r.painted} with no usable program (GL error ${r.glError})`)
})

// --- bug 4: paint() depends on GL state it does not set ---------------------
// renderer.gl is exposed "for readback, context sharing, or benchmarking", so
// foreign code may leave any state behind. Each case paints a reference frame,
// disturbs one piece of state, paints again and expects the same frame.

const DISTURBANCES = {
  'no program bound': `gl.useProgram(null)`,
  'another program bound': `
    const mk = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s }
    const p = gl.createProgram()
    gl.attachShader(p, mk(gl.VERTEX_SHADER, '#version 300 es\\nvoid main(){gl_Position=vec4(0.0);}'))
    gl.attachShader(p, mk(gl.FRAGMENT_SHADER, '#version 300 es\\nprecision highp float;out vec4 f;void main(){f=vec4(1.0,0.0,1.0,1.0);}'))
    gl.linkProgram(p)
    gl.useProgram(p)`,
  'a second renderer on the same canvas': `createChartRenderer(canvas, { model: 'okhsl' })`,
  'scissor test on': `gl.enable(gl.SCISSOR_TEST); gl.scissor(0, 0, 4, 4)`,
  'blending on': `gl.enable(gl.BLEND); gl.blendFunc(gl.ZERO, gl.ONE)`,
  'color mask off': `gl.colorMask(false, false, false, false)`,
  'face culling on': `gl.enable(gl.CULL_FACE); gl.cullFace(gl.FRONT)`,
  'texture unit changed': `gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())`,
  'LUT texture unbound from unit 0': `gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, null)`,
}

for (const [name, disturb] of Object.entries(DISTURBANCES)) {
  for (const stretch of [false, true]) {
    test(`bug 4: paint() survives "${name}" (${stretch ? 'chromaLUT stretch' : 'plain'})`, async () => {
      const page = await openPage(browser)
      const r = await page.evaluate(
        async ({ disturb, stretch }) => {
          const { createChartRenderer, math } = await import('/src/index.js')
          const canvas = makeCanvas()
          const renderer = createChartRenderer(canvas, { model: 'oklch' })
          const gl = renderer.gl
          const opts = {
            plane: 'cl',
            value: 150,
            xMax: 1,
            yMax: 0.37,
            gamuts: [
              { space: 'srgb', border: [1, 1, 1, 1] },
              { space: 'p3', fill: true },
            ],
          }
          if (stretch) opts.chromaLUT = math.maxChromaLUT({ model: 'oklch', hue: 150, gamut: 'p3' })
          renderer.paint(opts)
          const ref = readPixels(gl)
          // wipe the reference frame, so a paint that draws nothing cannot pass by leaving it there
          gl.clearColor(1, 0, 1, 1)
          gl.clear(gl.COLOR_BUFFER_BIT)
          while (gl.getError() !== 0);
          new Function('gl', 'canvas', 'createChartRenderer', disturb)(gl, canvas, createChartRenderer)
          while (gl.getError() !== 0);
          renderer.paint(opts)
          const glError = gl.getError()
          const got = readPixels(gl)
          return { painted: paintedPixels(ref), differing: diffPixels(ref, got), total: ref.length / 4, glError }
        },
        { disturb, stretch }
      )
      await page.close()
      assert.ok(r.painted > 100)
      assert.equal(r.differing, 0, `${r.differing} of ${r.total} pixels differ from the reference (GL error ${r.glError})`)
      assert.equal(r.glError, 0, `GL error ${r.glError}`)
    })
  }
}
