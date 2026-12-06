import { buildFragment, VERTEX } from './glsl.js'
import { resolveLayers } from './layers.js'
import { maxChromaLUT, maxChromaRadialLUT } from './math.js'
import { GAMUTS, getModel, getPlane } from './spaces.js'

export * as glsl from './chunks.js'
export * as math from './math.js'

/**
 * Create a WebGL2 chart renderer on the given canvas. Returns null when
 * WebGL2 is unavailable — callers should fall back to a CPU path.
 *
 * The canvas becomes a WebGL canvas: it can no longer hand out a '2d'
 * context, so decide GPU vs CPU before the first paint.
 */
// Context attributes the renderer's output depends on. Callers may extend or
// override them via options.contextAttributes (e.g. preserveDrawingBuffer for
// toDataURL/readback after the frame, desynchronized for low-latency pickers).
const CONTEXT_ATTRIBUTES = {
  alpha: true,
  antialias: false,
  depth: false,
  premultipliedAlpha: true,
  stencil: false,
}

const STATE_OFF = ['BLEND', 'CULL_FACE', 'DEPTH_TEST', 'DITHER', 'RASTERIZER_DISCARD', 'SCISSOR_TEST', 'STENCIL_TEST']

export function createChartRenderer(canvas, options = {}) {
  const model = options.model ?? 'oklch'
  const { family } = getModel(model)
  const polar = family === 'polar'
  const cartesian = family === 'cartesian'
  const cylinder = family === 'cylinder'
  const gl = canvas.getContext('webgl2', { ...CONTEXT_ATTRIBUTES, ...options.contextAttributes })
  if (!gl || gl.isContextLost()) return null

  let program = null
  let uniforms = null
  let lutTex = null
  let contextLost = false
  let destroyed = false
  let lastOpts = null

  function init() {
    const compile = (type, src) => {
      const s = gl.createShader(type)
      gl.shaderSource(s, src)
      gl.compileShader(s)
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
        const log = gl.getShaderInfoLog(s)
        gl.deleteShader(s)
        throw new Error('[@colordx/gpu] shader: ' + log)
      }
      return s
    }
    const vs = compile(gl.VERTEX_SHADER, VERTEX)
    let fs
    try {
      fs = compile(gl.FRAGMENT_SHADER, buildFragment(model))
    } catch (e) {
      gl.deleteShader(vs)
      throw e
    }
    const linked = gl.createProgram()
    gl.attachShader(linked, vs)
    gl.attachShader(linked, fs)
    gl.linkProgram(linked)
    // the linked program owns its binary; the shader objects can go now
    gl.deleteShader(vs)
    gl.deleteShader(fs)
    if (!gl.getProgramParameter(linked, gl.LINK_STATUS)) {
      const log = gl.getProgramInfoLog(linked)
      gl.deleteProgram(linked)
      throw new Error('[@colordx/gpu] link: ' + log)
    }
    program = linked
    uniforms = {}
    for (const name of [
      'u_res', 'u_xComp', 'u_yComp', 'u_fixedComp', 'u_transpose', 'u_value',
      'u_xMin', 'u_xMax', 'u_yMin', 'u_yMax',
      'u_p3Out', 'u_borderWidth',
      'u_fill', 'u_borderCount', 'u_borderGamut', 'u_borderColor',
      'u_stretch', 'u_lutTex', 'u_lutN',
    ]) {
      uniforms[name] = gl.getUniformLocation(program, name)
    }
    if (!cylinder) initLutTex()
  }

  function tryInit() {
    program = null
    uniforms = null
    lutTex = null
    try {
      init()
      return true
    } catch (e) {
      console.warn(e.message)
      return false
    }
  }

  // One R32F texture holds every stretch LUT (row 0 = fill stretch, rows 1.. =
  // per-border position LUTs). NEAREST sampled; the shader does its own linear
  // interpolation, so no float-filtering extension is needed.
  function initLutTex() {
    lutTex = gl.createTexture()
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, lutTex)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    // 1x1 placeholder keeps the texture complete for non-stretch paints that
    // bind it without sampling (the real LUT rows are uploaded on stretch).
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32F, 1, 1, 0, gl.RED, gl.FLOAT, new Float32Array(1))
  }

  // Border position LUT for one gamut: pos_g[i] = maxChroma_g[i] / fillLUT[i]
  // (buildEdge builds the numerator on the same grid; 99 parks the line off-axis
  // where the gamut pinches). Cached per gamut for the current slice, cleared
  // when the fixed component changes so scrubbing can't grow it.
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

  const onLost = e => {
    e.preventDefault()
    contextLost = true
  }
  const onRestored = () => {
    contextLost = false
    if (tryInit() && lastOpts) renderer.paint(lastOpts)
  }
  if (!tryInit()) return null
  canvas.addEventListener('webglcontextlost', onLost)
  canvas.addEventListener('webglcontextrestored', onRestored)

  const renderer = {
    canvas,
    gl,
    destroy() {
      // Do NOT force-lose the context: a canvas can only ever produce one
      // WebGL context, so losing it would break any later renderer on the
      // same canvas (e.g. a React StrictMode remount). Just release the
      // program and go inert; the context is reclaimed with the canvas.
      if (destroyed) return
      destroyed = true
      canvas.removeEventListener('webglcontextlost', onLost)
      canvas.removeEventListener('webglcontextrestored', onRestored)
      posLutCache.clear()
      lastOpts = null
      gl.deleteProgram(program)
      gl.deleteTexture(lutTex)
      program = null
      lutTex = null
    },
    paint(opts) {
      if (destroyed) return false
      const comps = getPlane(model, opts.plane)
      const layers = cylinder ? null : resolveLayers(opts)
      lastOpts = opts
      if (contextLost || !program) return false

      if ('drawingBufferColorSpace' in gl) {
        try {
          gl.drawingBufferColorSpace = opts.p3Output ? 'display-p3' : 'srgb'
        } catch {
          // browser without display-p3 WebGL support: stay in sRGB
        }
      }
      const p3Out = !!opts.p3Output && gl.drawingBufferColorSpace === 'display-p3'

      for (const cap of STATE_OFF) gl.disable(gl[cap])
      gl.colorMask(true, true, true, true)
      gl.bindVertexArray(null)
      gl.useProgram(program)
      if (lutTex) {
        gl.activeTexture(gl.TEXTURE0)
        gl.bindTexture(gl.TEXTURE_2D, lutTex)
      }

      const width = gl.drawingBufferWidth
      const height = gl.drawingBufferHeight
      gl.viewport(0, 0, width, height)
      gl.clearColor(0, 0, 0, 0)
      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.uniform2f(uniforms.u_res, width, height)

      gl.uniform1i(uniforms.u_xComp, comps.x)
      gl.uniform1i(uniforms.u_yComp, comps.y)
      gl.uniform1i(uniforms.u_fixedComp, comps.fixed)
      gl.uniform1i(uniforms.u_transpose, opts.transpose ? 1 : 0)
      gl.uniform1f(uniforms.u_value, opts.value)
      gl.uniform1f(uniforms.u_xMin, opts.xMin ?? 0)
      gl.uniform1f(uniforms.u_xMax, opts.xMax)
      gl.uniform1f(uniforms.u_yMin, opts.yMin ?? 0)
      gl.uniform1f(uniforms.u_yMax, opts.yMax)
      gl.uniform1i(uniforms.u_p3Out, p3Out ? 1 : 0)

      // Okhsl / Okhsv: the sRGB gamut is the whole plane, so there are no layers,
      // borders or stretch LUTs to set up — the conversion is the whole frame.
      if (cylinder) {
        gl.drawArrays(gl.TRIANGLES, 0, 3)
        return true
      }

      gl.uniform1f(uniforms.u_borderWidth, opts.borderWidth ?? 1)

      const { fill, borderGamut, borderColor, borderCount } = layers

      // Chroma stretch: polar 'cl' per lightness row (chromaLUT), Cartesian 'ab'
      // radially per hue angle (radialLUT); other planes have no stretch axis and
      // stay absolute. Pack the fill LUT (row 0) + each border's position LUT
      // (rows 1..) into the texture so borders draw analytically.
      if (uniforms.u_stretch) {
        let fillLUT = null
        let buildEdge = null
        if (polar && opts.plane === 'cl' && opts.chromaLUT != null) {
          fillLUT = opts.chromaLUT
          buildEdge = gamut => maxChromaLUT({ model, hue: opts.value, gamut, size: fillLUT.length })
        } else if (cartesian && opts.plane === 'ab' && opts.radialLUT != null) {
          fillLUT = opts.radialLUT
          buildEdge = gamut => maxChromaRadialLUT({ model, lightness: opts.value, gamut, size: fillLUT.length })
        }
        gl.uniform1i(uniforms.u_stretch, fillLUT ? 1 : 0)
        if (fillLUT) {
          const n = fillLUT.length
          const rows = 1 + borderCount
          const data = new Float32Array(n * rows)
          data.set(fillLUT, 0)
          for (let k = 0; k < borderCount; k++) {
            const pos = borderPosLUT(opts.value, GAMUTS[borderGamut[k]].name, fillLUT, buildEdge)
            data.set(pos, (k + 1) * n)
          }
          gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4)
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32F, n, rows, 0, gl.RED, gl.FLOAT, data)
          gl.uniform1i(uniforms.u_lutTex, 0)
          gl.uniform1i(uniforms.u_lutN, n)
        }
      }

      gl.uniform1iv(uniforms.u_fill, fill)
      gl.uniform1i(uniforms.u_borderCount, borderCount)
      gl.uniform1iv(uniforms.u_borderGamut, borderGamut)
      gl.uniform4fv(uniforms.u_borderColor, borderColor)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
      return true
    },
  }
  return renderer
}
