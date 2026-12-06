// The public GLSL chunks, compiled into a shader of our own and compared with math.js.

import assert from 'node:assert/strict'
import { test } from 'node:test'

import { glsl, math } from '../../src/index.js'
import { useBrowser } from './harness.mjs'

const inPage = useBrowser()

const W = 64
const H = 48
const lerp = (a, b, t) => a + (b - a) * t
const byte = v => Math.floor(Math.min(Math.max(v, 0), 1) * 255 + 1e-3)
const encode = lin => lin.map(v => byte(math.srgbFromLinear(Math.min(Math.max(v, 0), 1))))

const ALL = Object.values(glsl).join('\n')

const fragment = body => `#version 300 es
precision highp float;
out vec4 frag;
${ALL}
vec3 quantize(vec3 c) { return floor(clamp(c, 0.0, 1.0) * 255.0 + 1e-3) / 255.0; }
void main() {
  vec2 uv = (gl_FragCoord.xy - 0.5) / vec2(${W}.0, ${H}.0);
  ${body}
}`

async function check(body, expected, { tolerance = 1, skip = () => false } = {}) {
  const bytes = await inPage(({ src, W, H }) => runFragment(src, W, H), { src: fragment(body), W, H })
  let worst = 0
  let compared = 0
  for (let py = 0; py < H; py++) {
    for (let px = 0; px < W; px++) {
      const u = px / W
      const v = py / H
      if (skip(u, v)) continue
      const want = expected(u, v)
      const i = (py * W + px) * 4
      for (let k = 0; k < want.length; k++) worst = Math.max(worst, Math.abs(bytes[i + k] - want[k]))
      compared++
    }
  }
  assert.ok(compared > W * H * 0.8, `only ${compared} pixels compared`)
  assert.ok(worst <= tolerance, `max channel diff ${worst}`)
}

test('every chunk is GLSL source, and all of them compile together in one shader', async () => {
  for (const [name, src] of Object.entries(glsl)) {
    assert.equal(typeof src, 'string', name)
    assert.ok(src.includes(name + '('), `${name} does not define ${name}()`)
  }
  await check('frag = vec4(0.0, 0.0, 0.0, 1.0);', () => [0, 0, 0, 255])
})

test('a chunk can be included twice without redefining anything', async () => {
  const src = `#version 300 es
precision highp float;
out vec4 frag;
${glsl.oklchToLinearSrgb}
${glsl.okhslToLinearSrgb}
${glsl.oklchToLinearSrgb}
void main() { frag = vec4(oklchToLinearSrgb(1.0, 0.0, 0.0), 1.0); }`
  const bytes = await inPage(src => runFragment(src, 4, 4), src)
  assert.deepEqual(bytes.slice(0, 4), [255, 255, 255, 255])
})

const CONVERSIONS = [
  ['oklabToLinearSrgb', 'mix(0.0, 1.0, uv.x), mix(-0.3, 0.3, uv.y), 0.05', (u, v) => [u, lerp(-0.3, 0.3, v), 0.05]],
  ['oklchToLinearSrgb', 'mix(0.0, 1.0, uv.x), 0.1, mix(0.0, 360.0, uv.y)', (u, v) => [u, 0.1, 360 * v]],
  ['labToLinearSrgb', 'mix(0.0, 100.0, uv.x), mix(-80.0, 80.0, uv.y), 20.0', (u, v) => [100 * u, lerp(-80, 80, v), 20]],
  ['lchToLinearSrgb', 'mix(0.0, 100.0, uv.x), 40.0, mix(0.0, 360.0, uv.y)', (u, v) => [100 * u, 40, 360 * v]],
  ['okhslToLinearSrgb', 'mix(0.0, 360.0, uv.x), 70.0, mix(0.0, 100.0, uv.y)', (u, v) => [360 * u, 70, 100 * v]],
  ['okhsvToLinearSrgb', 'mix(0.0, 360.0, uv.x), 70.0, mix(0.0, 100.0, uv.y)', (u, v) => [360 * u, 70, 100 * v]],
]

for (const [name, args, comps] of CONVERSIONS) {
  test(`${name} matches math.${name}`, () =>
    check(`frag = vec4(quantize(srgbFromLinear(clamp(${name}(${args}), 0.0, 1.0))), 1.0);`, (u, v) => [
      ...encode(math[name](...comps(u, v))),
      255,
    ]))
}

const wide = (u, v) => math.oklchToLinearSrgb(0.7, 0.3 * v, 360 * u)
const WIDE = 'oklchToLinearSrgb(0.7, 0.3 * uv.y, 360.0 * uv.x)'

for (const name of ['srgbLinearToP3Linear', 'srgbLinearToA98Linear', 'srgbLinearToRec2020Linear', 'srgbLinearToProphotoLinear']) {
  test(`${name} matches math.${name}`, () =>
    check(`frag = vec4(quantize(${name}(${WIDE}) * 0.5 + 0.25), 1.0);`, (u, v) => [
      ...math[name](...wide(u, v)).map(c => byte(c * 0.5 + 0.25)),
      255,
    ]))
}

test('srgbFromLinear matches math.srgbFromLinear, negative values included', () =>
  check('frag = vec4(quantize(srgbFromLinear(vec3(mix(-0.5, 1.5, uv.x))) * 0.4 + 0.3), 1.0);', u => {
    const b = byte(math.srgbFromLinear(lerp(-0.5, 1.5, u)) * 0.4 + 0.3)
    return [b, b, b, 255]
  }))

test('inGamut and gamutOverflow agree with the linear channels math.js computes', () => {
  const overflow = c => Math.max(...c.map(x => Math.max(x - 1, -x)))
  return check(
    `vec3 c = ${WIDE}; frag = vec4(inGamut(c) ? 1.0 : 0.0, quantize(vec3(gamutOverflow(c) + 0.5)).x, 0.0, 1.0);`,
    (u, v) => {
      const o = overflow(wide(u, v))
      return [o <= 1e-7 ? 255 : 0, byte(o + 0.5), 0, 255]
    },
    { skip: (u, v) => Math.abs(overflow(wide(u, v))) < 2e-5 }
  )
})
