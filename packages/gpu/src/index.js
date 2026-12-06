import { acquireAnyEngine, acquireEngine, releaseEngine } from './engine.js'
import { resolveLayers } from './layers.js'
import { maxChromaLUT, maxChromaRadialLUT } from './math.js'
import { GAMUTS, getModel, getPlane } from './spaces.js'

export * as glsl from './chunks.js'
export * as math from './math.js'

/**
 * Create a chart renderer that paints onto the given canvas. Returns null when
 * WebGL2 is unavailable or the driver rejects the shader — fall back to a CPU path.
 *
 * Every renderer on the page draws with a shared, hidden WebGL2 context (one for
 * sRGB output, one for Display-P3) and copies its frame onto the canvas's own 2D
 * context, so the canvas stays an ordinary 2D canvas and any number of renderers
 * can coexist.
 */
export function createChartRenderer(canvas, options = {}) {
  const model = options.model ?? 'oklch'
  const { family } = getModel(model)
  const cylinder = family === 'cylinder'

  let engine = acquireAnyEngine()
  if (!engine) return null
  if (!engine.supports(model)) {
    releaseEngine(engine)
    return null
  }

  let destroyed = false
  let ctx = null

  function engineFor(p3) {
    if (engine.p3 === !!p3) return engine
    const next = acquireEngine(p3)
    if (next === engine) {
      releaseEngine(next)
    } else if (next) {
      releaseEngine(engine)
      engine = next
    }
    return engine
  }

  function context(p3) {
    ctx ??= canvas.getContext('2d', p3 ? { colorSpace: 'display-p3' } : undefined)
    if (!ctx) throw new TypeError('[@colordx/gpu] the canvas already has a context that is not 2d')
    return ctx
  }

  // Border position LUT for one gamut: pos_g[i] = maxChroma_g[i] / fillLUT[i]
  // (99 parks the line off-axis where the gamut pinches). Cached per gamut for
  // the current slice, cleared when the fixed component changes.
  let posLutParam
  const posLutCache = new Map()
  function borderPosLUT(param, gamut, fillLUT, buildEdge) {
    if (param !== posLutParam) {
      posLutCache.clear()
      posLutParam = param
    }
    const hit = posLutCache.get(gamut)
    if (hit && hit.fillLUT === fillLUT) return hit.lut
    const edge = buildEdge(gamut)
    const lut = new Float32Array(fillLUT.length)
    for (let i = 0; i < lut.length; i++) {
      const f = fillLUT[i]
      lut[i] = f > 1e-6 ? edge[i] / f : edge[i] > 1e-6 ? 99 : 0
    }
    posLutCache.set(gamut, { fillLUT, lut })
    return lut
  }

  // Chroma stretch: polar 'cl' per lightness row (chromaLUT), Cartesian 'ab'
  // radially per hue angle (radialLUT). Row 0 is the fill LUT, rows 1.. are each
  // border's position LUT, so borders draw analytically.
  function stretchLUT(opts, layers) {
    let fillLUT = null
    let buildEdge = null
    if (family === 'polar' && opts.plane === 'cl' && opts.chromaLUT != null) {
      fillLUT = opts.chromaLUT
      buildEdge = gamut => maxChromaLUT({ model, hue: opts.value, gamut, size: fillLUT.length })
    } else if (family === 'cartesian' && opts.plane === 'ab' && opts.radialLUT != null) {
      fillLUT = opts.radialLUT
      buildEdge = gamut => maxChromaRadialLUT({ model, lightness: opts.value, gamut, size: fillLUT.length })
    }
    if (!fillLUT) return null
    const size = fillLUT.length
    const rows = 1 + layers.borderCount
    const data = new Float32Array(size * rows)
    data.set(fillLUT, 0)
    for (let k = 0; k < layers.borderCount; k++) {
      const gamut = GAMUTS[layers.borderGamut[k]].name
      data.set(borderPosLUT(opts.value, gamut, fillLUT, buildEdge), (k + 1) * size)
    }
    return { size, rows, data }
  }

  function blit(source, target, width, height) {
    target.save()
    target.setTransform(1, 0, 0, 1, 0, 0)
    target.globalAlpha = 1
    target.globalCompositeOperation = 'copy'
    target.filter = 'none'
    target.shadowColor = 'transparent'
    target.imageSmoothingEnabled = false
    target.drawImage(source, 0, source.height - height, width, height, 0, 0, width, height)
    target.restore()
  }

  return {
    canvas,
    destroy() {
      if (destroyed) return
      destroyed = true
      posLutCache.clear()
      releaseEngine(engine)
    },
    paint(opts) {
      if (destroyed) return false
      const comps = getPlane(model, opts.plane)
      const layers = cylinder ? null : resolveLayers(opts)
      const source = engineFor(opts.p3Output)
      const target = context(source.p3)
      const { width, height } = canvas
      if (!width || !height) return false
      const lut = layers && stretchLUT(opts, layers)
      if (!source.draw(model, { width, height, comps, opts, layers, lut })) return false
      blit(source.canvas, target, width, height)
      return true
    },
  }
}
