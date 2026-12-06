// Real-GPU harness: opens a headless Chrome page that can `import('/src/index.js')`
// straight from this package's source (served by request interception, no server).

import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

import { chromium } from 'playwright-core'

const SRC = new URL('../../src/', import.meta.url)
const ORIGIN = 'http://gpu.test'

export async function launch() {
  const args = ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']
  try {
    return await chromium.launch({ channel: 'chrome', args })
  } catch {
    return chromium.launch({ args })
  }
}

// A fresh page per test: several tests patch WebGL2RenderingContext.prototype.
export async function openPage(browser) {
  const page = await browser.newPage()
  await page.route(`${ORIGIN}/**`, async route => {
    const { pathname } = new URL(route.request().url())
    if (pathname === '/') return route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>gpu</title>' })
    if (!pathname.startsWith('/src/')) return route.fulfill({ status: 404, body: '' })
    try {
      const body = await readFile(fileURLToPath(new URL(pathname.slice('/src/'.length), SRC)))
      return route.fulfill({ contentType: 'text/javascript', body })
    } catch {
      return route.fulfill({ status: 404, body: '' })
    }
  })
  await page.goto(`${ORIGIN}/`)
  // Helpers shared by every test, living in the page.
  await page.evaluate(() => {
    window.makeCanvas = (size = 64) => {
      const c = document.createElement('canvas')
      c.width = c.height = size
      document.body.append(c)
      return c
    }
    window.readPixels = gl => {
      const w = gl.drawingBufferWidth
      const h = gl.drawingBufferHeight
      const px = new Uint8Array(w * h * 4)
      gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px)
      return px
    }
    // pixels (not channels) that differ between two RGBA buffers
    window.diffPixels = (a, b) => {
      let n = 0
      for (let i = 0; i < a.length; i += 4) {
        if (a[i] !== b[i] || a[i + 1] !== b[i + 1] || a[i + 2] !== b[i + 2] || a[i + 3] !== b[i + 3]) n++
      }
      return n
    }
    // one macrotask, so a dispatching event (and its handlers) has fully finished
    window.tick = () => new Promise(res => setTimeout(res, 20))
    window.paintedPixels = px => {
      let n = 0
      for (let i = 3; i < px.length; i += 4) if (px[i] !== 0) n++
      return n
    }
  })
  return page
}
