// The hidden WebGL2 context every chart renderer on the page draws with: one per output color space.

import { buildFragment, VERTEX } from './glsl.js'

const CONTEXT_ATTRIBUTES = {
  alpha: true,
  antialias: false,
  depth: false,
  premultipliedAlpha: true,
  stencil: false,
}

const STATE_OFF = ['BLEND', 'CULL_FACE', 'DEPTH_TEST', 'DITHER', 'RASTERIZER_DISCARD', 'STENCIL_TEST']

const UNIFORMS = [
  'u_res', 'u_xComp', 'u_yComp', 'u_fixedComp', 'u_transpose', 'u_value',
  'u_xMin', 'u_xMax', 'u_yMin', 'u_yMax',
  'u_p3Out', 'u_borderWidth',
  'u_fill', 'u_borderCount', 'u_borderGamut', 'u_borderColor',
  'u_stretch', 'u_lutTex', 'u_lutN',
]

function createCanvas() {
  if (typeof OffscreenCanvas === 'function') return new OffscreenCanvas(1, 1)
  if (typeof document !== 'undefined') return document.createElement('canvas')
  return null
}

function createEngine(p3) {
  const canvas = createCanvas()
  const gl = canvas?.getContext('webgl2', CONTEXT_ATTRIBUTES)
  if (!gl) return null
  if (p3) {
    if ('drawingBufferColorSpace' in gl) {
      try {
        gl.drawingBufferColorSpace = 'display-p3'
      } catch {}
    }
    if (gl.drawingBufferColorSpace !== 'display-p3') {
      gl.getExtension('WEBGL_lose_context')?.loseContext()
      return null
    }
  }

  let lost = gl.isContextLost()
  const programs = new Map()

  const onLost = e => {
    e.preventDefault()
    lost = true
    programs.clear()
  }
  const onRestored = () => {
    lost = false
  }
  canvas.addEventListener('webglcontextlost', onLost)
  canvas.addEventListener('webglcontextrestored', onRestored)

  function compile(type, source) {
    const shader = gl.createShader(type)
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    if (gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return shader
    const log = gl.getShaderInfoLog(shader)
    gl.deleteShader(shader)
    throw new Error('[@colordx/gpu] shader: ' + log)
  }

  function link(model) {
    const vertex = compile(gl.VERTEX_SHADER, VERTEX)
    let fragment
    try {
      fragment = compile(gl.FRAGMENT_SHADER, buildFragment(model))
    } catch (e) {
      gl.deleteShader(vertex)
      throw e
    }
    const program = gl.createProgram()
    gl.attachShader(program, vertex)
    gl.attachShader(program, fragment)
    gl.linkProgram(program)
    gl.deleteShader(vertex)
    gl.deleteShader(fragment)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      const log = gl.getProgramInfoLog(program)
      gl.deleteProgram(program)
      throw new Error('[@colordx/gpu] link: ' + log)
    }
    const uniforms = {}
    for (const name of UNIFORMS) uniforms[name] = gl.getUniformLocation(program, name)

    const lutTex = gl.createTexture()
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, lutTex)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32F, 1, 1, 0, gl.RED, gl.FLOAT, new Float32Array(1))
    return { program, uniforms, lutTex }
  }

  function programFor(model) {
    if (!programs.has(model)) {
      try {
        programs.set(model, link(model))
      } catch (e) {
        console.warn(e.message)
        programs.set(model, null)
      }
    }
    return programs.get(model)
  }

  return {
    canvas,
    gl,
    p3,

    supports(model) {
      return lost || !!programFor(model)
    },

    draw(model, { width, height, comps, opts, layers, lut }) {
      if (lost) return false
      const entry = programFor(model)
      if (!entry) return false
      const { program, uniforms, lutTex } = entry

      if (canvas.width < width || canvas.height < height) {
        canvas.width = Math.max(canvas.width, width)
        canvas.height = Math.max(canvas.height, height)
      }

      for (const cap of STATE_OFF) gl.disable(gl[cap])
      gl.enable(gl.SCISSOR_TEST)
      gl.scissor(0, 0, width, height)
      gl.viewport(0, 0, width, height)
      gl.colorMask(true, true, true, true)
      gl.bindVertexArray(null)
      gl.useProgram(program)
      gl.activeTexture(gl.TEXTURE0)
      gl.bindTexture(gl.TEXTURE_2D, lutTex)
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
      gl.uniform1i(uniforms.u_p3Out, p3 ? 1 : 0)

      if (layers) {
        gl.uniform1f(uniforms.u_borderWidth, opts.borderWidth ?? 1)
        gl.uniform1i(uniforms.u_stretch, lut ? 1 : 0)
        if (lut) {
          gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4)
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32F, lut.size, lut.rows, 0, gl.RED, gl.FLOAT, lut.data)
          gl.uniform1i(uniforms.u_lutTex, 0)
          gl.uniform1i(uniforms.u_lutN, lut.size)
        }
        gl.uniform1iv(uniforms.u_fill, layers.fill)
        gl.uniform1i(uniforms.u_borderCount, layers.borderCount)
        gl.uniform1iv(uniforms.u_borderGamut, layers.borderGamut)
        gl.uniform4fv(uniforms.u_borderColor, layers.borderColor)
      }

      gl.drawArrays(gl.TRIANGLES, 0, 3)
      return true
    },

    destroy() {
      canvas.removeEventListener('webglcontextlost', onLost)
      canvas.removeEventListener('webglcontextrestored', onRestored)
      for (const entry of programs.values()) {
        if (!entry) continue
        gl.deleteProgram(entry.program)
        gl.deleteTexture(entry.lutTex)
      }
      programs.clear()
      gl.getExtension('WEBGL_lose_context')?.loseContext()
    },
  }
}

const slots = { srgb: { engine: null, users: 0 }, p3: { engine: null, users: 0 } }
let p3Unsupported = false

function acquire(space) {
  const slot = slots[space]
  slot.engine ??= createEngine(space === 'p3')
  if (slot.engine) slot.users++
  return slot.engine
}

export function acquireEngine(p3) {
  if (p3 && !p3Unsupported) {
    const engine = acquire('p3')
    if (engine) return engine
    p3Unsupported = true
  }
  return acquire('srgb')
}

export function acquireAnyEngine() {
  return acquireEngine(!!slots.p3.engine)
}

export function releaseEngine(engine) {
  const slot = engine.p3 ? slots.p3 : slots.srgb
  if (--slot.users > 0) return
  slot.engine.destroy()
  slot.engine = null
}
