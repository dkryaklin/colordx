// Headless Chrome page that imports this package's src/ directly.

import { readFile } from 'node:fs/promises'
import { after, before } from 'node:test'
import { fileURLToPath } from 'node:url'

import { chromium } from 'playwright-core'

const SRC = new URL('../../src/', import.meta.url)
const ORIGIN = 'http://gpu.test'

async function launch() {
  const args = ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']
  try {
    return await chromium.launch({ channel: 'chrome', args })
  } catch {
    return chromium.launch({ args })
  }
}

async function serve(route, patch) {
  const { pathname } = new URL(route.request().url())
  if (pathname === '/') return route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>gpu</title>' })
  if (!pathname.startsWith('/src/')) return route.fulfill({ status: 404, body: '' })
  try {
    const name = pathname.slice('/src/'.length)
    let body = await readFile(fileURLToPath(new URL(name, SRC)), 'utf8')
    if (patch[name]) {
      const patched = patch[name](body)
      if (patched === body) throw new Error(`patch for ${name} changed nothing`)
      body = patched
    }
    return route.fulfill({ contentType: 'text/javascript', body })
  } catch {
    return route.fulfill({ status: 404, body: '' })
  }
}

async function installHelpers() {
  const gpu = await import('/src/index.js')
  const { acquireEngine } = await import('/src/engine.js')
  const engineGls = {}
  const flipRows = (data, w, h) => {
    const px = new Uint8Array(w * h * 4)
    for (let y = 0; y < h; y++) px.set(data.subarray(y * w * 4, (y + 1) * w * 4), (h - 1 - y) * w * 4)
    return px
  }
  const once = (target, name) => new Promise(res => target.addEventListener(name, res, { once: true }))
  const tick = () => new Promise(res => setTimeout(res, 20))
  const loseExt = new WeakMap()

  Object.assign(window, {
    glsl: gpu.glsl,
    math: gpu.math,
    createChartRenderer: gpu.createChartRenderer,
    PAINT: { plane: 'cl', value: 150, xMax: 1, yMax: 0.37, gamuts: [{ space: 'srgb', fill: true }] },

    makeCanvas(width = 64, height = width) {
      const canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = height
      document.body.append(canvas)
      return canvas
    },
    createRenderer(options = {}, width, height) {
      return gpu.createChartRenderer(makeCanvas(width, height), { model: 'oklch', ...options })
    },
    engineGl: (p3 = false) => (engineGls[p3] ??= acquireEngine(p3).gl),
    readPixels(renderer, colorSpace) {
      const { width, height } = renderer.canvas
      const settings = colorSpace ? { colorSpace } : undefined
      return flipRows(renderer.canvas.getContext('2d').getImageData(0, 0, width, height, settings).data, width, height)
    },
    readGl(gl) {
      const w = gl.drawingBufferWidth
      const h = gl.drawingBufferHeight
      const px = new Uint8Array(w * h * 4)
      gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px)
      return px
    },
    paintAndRead(renderer, opts, colorSpace) {
      renderer.paint(opts)
      return readPixels(renderer, colorSpace)
    },
    maxDiff(a, b) {
      let worst = 0
      for (let i = 0; i < a.length; i++) worst = Math.max(worst, Math.abs(a[i] - b[i]))
      return worst
    },
    diffPixels(a, b) {
      let n = 0
      for (let i = 0; i < a.length; i += 4) {
        if (a[i] !== b[i] || a[i + 1] !== b[i + 1] || a[i + 2] !== b[i + 2] || a[i + 3] !== b[i + 3]) n++
      }
      return n
    },
    paintedPixels(px) {
      let n = 0
      for (let i = 3; i < px.length; i += 4) if (px[i] !== 0) n++
      return n
    },
    runFragment(fragment, width, height) {
      const gl = makeCanvas(width, height).getContext('webgl2', { antialias: false })
      const compile = (type, src) => {
        const shader = gl.createShader(type)
        gl.shaderSource(shader, src)
        gl.compileShader(shader)
        if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader))
        return shader
      }
      const vertex = `#version 300 es
void main() {
  gl_Position = vec4(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0, 0.0, 1.0);
}`
      const program = gl.createProgram()
      gl.attachShader(program, compile(gl.VERTEX_SHADER, vertex))
      gl.attachShader(program, compile(gl.FRAGMENT_SHADER, fragment))
      gl.linkProgram(program)
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program))
      gl.useProgram(program)
      gl.disable(gl.DITHER)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
      return Array.from(readGl(gl))
    },
    drainErrors(gl) {
      while (gl.getError() !== 0);
    },
    async loseContext(gl) {
      const lost = once(gl.canvas, 'webglcontextlost')
      loseExt.set(gl, gl.getExtension('WEBGL_lose_context'))
      loseExt.get(gl).loseContext()
      await lost
      await tick()
    },
    async restoreContext(gl) {
      const restored = once(gl.canvas, 'webglcontextrestored')
      loseExt.get(gl).restoreContext()
      await restored
      await tick()
    },
    rejectShaders() {
      WebGL2RenderingContext.prototype.getShaderParameter = () => false
    },
    spyListeners(canvas) {
      const counts = { added: 0, removed: 0 }
      const add = canvas.addEventListener.bind(canvas)
      const remove = canvas.removeEventListener.bind(canvas)
      canvas.addEventListener = (...a) => (counts.added++, add(...a))
      canvas.removeEventListener = (...a) => (counts.removed++, remove(...a))
      return counts
    },
  })
}

export function useBrowser() {
  let browser
  before(async () => {
    browser = await launch()
  })
  after(async () => {
    await browser?.close()
  })

  return async function inPage(fn, arg, { patch = {} } = {}) {
    const page = await browser.newPage()
    try {
      await page.route(`${ORIGIN}/**`, route => serve(route, patch))
      await page.goto(`${ORIGIN}/`)
      await page.evaluate(installHelpers)
      return await page.evaluate(fn, arg)
    } finally {
      await page.close()
    }
  }
}
