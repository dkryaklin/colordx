// GPU readback: paint with the real renderer, read the pixels, compare with math.js.

import assert from 'node:assert/strict'
import { test } from 'node:test'

import * as math from '../../src/math.js'
import { useBrowser } from './harness.mjs'

const W = 96
const H = 64

const EDGE = 2e-5
const GAP = 1e-7

const inPage = useBrowser()

const MODELS = {
  oklch: { toLinear: math.oklchToLinearSrgb, lMax: 1 },
  lch: { toLinear: math.lchToLinearSrgb, lMax: 100 },
  oklab: { toLinear: math.oklabToLinearSrgb, lMax: 1 },
  lab: { toLinear: math.labToLinearSrgb, lMax: 100 },
  okhsl: { toLinear: math.okhslToLinearSrgb, cylinder: true },
  okhsv: { toLinear: math.okhsvToLinearSrgb, cylinder: true },
}

const PLANES = {
  cl: (x, y, v) => [x, y, v],
  ch: (x, y, v) => [v, y, x],
  lh: (x, y, v) => [y, v, x],
  ab: (x, y, v) => [v, x, y],
  la: (x, y, v) => [x, y, v],
  lb: (x, y, v) => [x, v, y],
  sl: (x, y, v) => [v, x, y],
  sv: (x, y, v) => [v, x, y],
  hs: (x, y, v) => [x, y, v],
  hl: (x, y, v) => [x, v, y],
  hv: (x, y, v) => [x, v, y],
}

const TO_GAMUT = {
  srgb: (r, g, b) => [r, g, b],
  p3: math.srgbLinearToP3Linear,
  a98: math.srgbLinearToA98Linear,
  rec2020: math.srgbLinearToRec2020Linear,
  prophoto: math.srgbLinearToProphotoLinear,
}

const overflow = c => Math.max(c[0] - 1, -c[0], c[1] - 1, -c[1], c[2] - 1, -c[2])
const clamp01 = v => Math.min(Math.max(v, 0), 1)
const quantize = lin => lin.map(v => Math.floor(math.srgbFromLinear(clamp01(v)) * 255 + 1e-3))
const lerp = (a, b, t) => a + (b - a) * t

function expectedPixel(c, px, py) {
  const model = MODELS[c.model]
  const u = px / W
  const v = (py + 1) / H
  const gx = c.paint.transpose ? v : u
  const gy = c.paint.transpose ? u : v
  const x = lerp(c.paint.xMin ?? 0, c.paint.xMax, gx)
  const y = lerp(c.paint.yMin ?? 0, c.paint.yMax, gy)
  let comp = PLANES[c.paint.plane](x, y, c.paint.value)

  if (c.chromaLUT) {
    comp = [comp[0], gy * math.sampleChromaLUT(c.chromaLUT, comp[0] / model.lMax), comp[2]]
  }
  if (c.radialLUT) {
    const hue = (Math.atan2(comp[2], comp[1]) * 180) / Math.PI
    const maxC = math.sampleRadialLUT(c.radialLUT, hue)
    comp = [comp[0], comp[1] * maxC, comp[2] * maxC]
  }

  const lin = model.toLinear(comp[0], comp[1], comp[2])
  const out = c.paint.p3Output ? math.srgbLinearToP3Linear(lin[0], lin[1], lin[2]) : lin
  if (model.cylinder) return [...quantize(c.paint.p3Output ? out : lin.map(clamp01)), 255]

  let field = Infinity
  for (const g of c.paint.gamuts) {
    if (g.fill) field = Math.min(field, overflow(TO_GAMUT[g.space](lin[0], lin[1], lin[2])))
  }
  if (Math.abs(field - GAP) < EDGE) return null
  return field <= GAP ? [...quantize(out), 255] : [0, 0, 0, 0]
}

const render = (c, pageOptions) =>
  inPage(
    ({ model, paint, chromaLUT, radialLUT, W, H }) => {
      const renderer = createRenderer({ model }, W, H)
      const opts = { ...paint }
      if (chromaLUT) opts.chromaLUT = new Float32Array(chromaLUT)
      if (radialLUT) opts.radialLUT = new Float32Array(radialLUT)
      if (!renderer.paint(opts)) throw new Error('paint() returned false')
      const px = readPixels(renderer.gl)
      const err = renderer.gl.getError()
      if (err) throw new Error('GL error ' + err)
      if (paint.p3Output && renderer.gl.drawingBufferColorSpace !== 'display-p3') return null
      return Array.from(px)
    },
    { model: c.model, paint: c.paint, chromaLUT: c.chromaLUT && [...c.chromaLUT], radialLUT: c.radialLUT && [...c.radialLUT], W, H },
    pageOptions
  )

function compare(c, bytes) {
  const stats = { pixels: W * H, skipped: 0, painted: 0, misclassified: 0, maxDiff: 0, worst: null }
  for (let py = 0; py < H; py++) {
    for (let px = 0; px < W; px++) {
      const want = expectedPixel(c, px, py)
      if (!want) {
        stats.skipped++
        continue
      }
      const i = (py * W + px) * 4
      const got = [bytes[i], bytes[i + 1], bytes[i + 2], bytes[i + 3]]
      if (want[3]) stats.painted++
      if (got[3] !== want[3]) {
        stats.misclassified++
        stats.worst ??= { px, py, got, want }
        continue
      }
      const d = Math.max(Math.abs(got[0] - want[0]), Math.abs(got[1] - want[1]), Math.abs(got[2] - want[2]))
      if (d > stats.maxDiff) {
        stats.maxDiff = d
        if (d > 1) stats.worst = { px, py, got, want }
      }
    }
  }
  return stats
}

const describe = s =>
  `max channel diff ${s.maxDiff}, ${s.misclassified} misclassified, ${s.skipped} skipped of ${s.pixels}` +
  (s.worst ? `; e.g. pixel (${s.worst.px}, ${s.worst.py}) got ${s.worst.got} want ${s.worst.want}` : '')

async function run(c, pageOptions) {
  const bytes = await render(c, pageOptions)
  return bytes && compare(c, bytes)
}

const fill = (...spaces) => spaces.map(space => ({ space, fill: true }))

const CASES = [
  { name: 'oklch cl, hue 30', model: 'oklch', paint: { plane: 'cl', value: 30, xMax: 1, yMax: 0.4, gamuts: fill('srgb') } },
  { name: 'oklch cl, hue 150', model: 'oklch', paint: { plane: 'cl', value: 150, xMax: 1, yMax: 0.4, gamuts: fill('srgb') } },
  { name: 'oklch cl, hue 264', model: 'oklch', paint: { plane: 'cl', value: 264, xMax: 1, yMax: 0.4, gamuts: fill('srgb') } },
  { name: 'oklch ch, L 0.7', model: 'oklch', paint: { plane: 'ch', value: 0.7, xMax: 360, yMax: 0.4, gamuts: fill('srgb') } },
  { name: 'oklch lh, C 0.1', model: 'oklch', paint: { plane: 'lh', value: 0.1, xMax: 360, yMax: 1, gamuts: fill('srgb') } },
  { name: 'lch cl, hue 40', model: 'lch', paint: { plane: 'cl', value: 40, xMax: 100, yMax: 150, gamuts: fill('srgb') } },
  { name: 'lch ch, L 60', model: 'lch', paint: { plane: 'ch', value: 60, xMax: 360, yMax: 150, gamuts: fill('srgb') } },
  { name: 'lch lh, C 40', model: 'lch', paint: { plane: 'lh', value: 40, xMax: 360, yMax: 100, gamuts: fill('srgb') } },
  { name: 'oklab ab, L 0.7', model: 'oklab', paint: { plane: 'ab', value: 0.7, xMin: -0.4, xMax: 0.4, yMin: -0.4, yMax: 0.4, gamuts: fill('srgb') } },
  { name: 'oklab la, b 0.1', model: 'oklab', paint: { plane: 'la', value: 0.1, xMax: 1, yMin: -0.4, yMax: 0.4, gamuts: fill('srgb') } },
  { name: 'oklab lb, a -0.1', model: 'oklab', paint: { plane: 'lb', value: -0.1, xMax: 1, yMin: -0.4, yMax: 0.4, gamuts: fill('srgb') } },
  { name: 'lab ab, L 60', model: 'lab', paint: { plane: 'ab', value: 60, xMin: -125, xMax: 125, yMin: -125, yMax: 125, gamuts: fill('srgb') } },
  { name: 'lab la, b 30', model: 'lab', paint: { plane: 'la', value: 30, xMax: 100, yMin: -125, yMax: 125, gamuts: fill('srgb') } },
  { name: 'lab lb, a -30', model: 'lab', paint: { plane: 'lb', value: -30, xMax: 100, yMin: -125, yMax: 125, gamuts: fill('srgb') } },
  { name: 'okhsl sl, hue 210', model: 'okhsl', paint: { plane: 'sl', value: 210, xMax: 100, yMax: 100 } },
  { name: 'okhsl hs, L 50', model: 'okhsl', paint: { plane: 'hs', value: 50, xMax: 360, yMax: 100 } },
  { name: 'okhsl hl, S 60', model: 'okhsl', paint: { plane: 'hl', value: 60, xMax: 360, yMax: 100 } },
  { name: 'okhsv sv, hue 30', model: 'okhsv', paint: { plane: 'sv', value: 30, xMax: 100, yMax: 100 } },
  { name: 'okhsv hs, V 80', model: 'okhsv', paint: { plane: 'hs', value: 80, xMax: 360, yMax: 100 } },
  { name: 'okhsv hv, S 60', model: 'okhsv', paint: { plane: 'hv', value: 60, xMax: 360, yMax: 100 } },

  ...['p3', 'a98', 'rec2020', 'prophoto'].map(space => ({
    name: `oklch ch filled to ${space}`,
    model: 'oklch',
    paint: { plane: 'ch', value: 0.7, xMax: 360, yMax: 0.5, gamuts: fill(space) },
  })),
  { name: 'lch ch filled to rec2020', model: 'lch', paint: { plane: 'ch', value: 60, xMax: 360, yMax: 200, gamuts: fill('rec2020') } },
  { name: 'fill is the union of non-nested gamuts (a98 + p3)', model: 'oklch', paint: { plane: 'ch', value: 0.7, xMax: 360, yMax: 0.5, gamuts: fill('a98', 'p3') } },

  { name: 'transpose swaps the screen axes', model: 'oklch', paint: { plane: 'cl', value: 150, xMax: 1, yMax: 0.4, transpose: true, gamuts: fill('srgb') } },
  { name: 'a partial axis range (xMin / yMin)', model: 'oklch', paint: { plane: 'cl', value: 150, xMin: 0.3, xMax: 0.9, yMin: 0.05, yMax: 0.3, gamuts: fill('srgb') } },
  { name: 'p3Output encodes the P3 fill for a display-p3 buffer', model: 'oklch', paint: { plane: 'ch', value: 0.7, xMax: 360, yMax: 0.5, p3Output: true, gamuts: fill('p3') } },
  { name: 'p3Output on okhsl', model: 'okhsl', paint: { plane: 'sl', value: 210, xMax: 100, yMax: 100, p3Output: true } },

  {
    name: 'chromaLUT stretch (oklch, 24 entries)',
    model: 'oklch',
    paint: { plane: 'cl', value: 264, xMax: 1, yMax: 0.4, gamuts: fill('p3') },
    chromaLUT: math.maxChromaLUT({ model: 'oklch', hue: 264, gamut: 'p3', size: 24 }),
  },
  {
    name: 'chromaLUT stretch (lch, 24 entries)',
    model: 'lch',
    paint: { plane: 'cl', value: 40, xMax: 100, yMax: 150, gamuts: fill('srgb') },
    chromaLUT: math.maxChromaLUT({ model: 'lch', hue: 40, gamut: 'srgb', size: 24 }),
  },
  {
    name: 'radialLUT stretch (oklab, 24 entries)',
    model: 'oklab',
    paint: { plane: 'ab', value: 0.7, xMin: -1, xMax: 1, yMin: -1, yMax: 1, gamuts: fill('p3') },
    radialLUT: math.maxChromaRadialLUT({ model: 'oklab', lightness: 0.7, gamut: 'p3', size: 24 }),
  },
  {
    name: 'radialLUT stretch (lab, 24 entries)',
    model: 'lab',
    paint: { plane: 'ab', value: 60, xMin: -1, xMax: 1, yMin: -1, yMax: 1, gamuts: fill('srgb') },
    radialLUT: math.maxChromaRadialLUT({ model: 'lab', lightness: 60, gamut: 'srgb', size: 24 }),
  },
]

const byName = name => CASES.find(c => c.name === name) ?? assert.fail(`no case "${name}"`)

for (const c of CASES) {
  test(`readback: ${c.name}`, async t => {
    const s = await run(c)
    if (!s) return t.skip('this browser has no display-p3 WebGL drawing buffer')
    t.diagnostic(describe(s))
    assert.ok(s.painted > W * H * 0.05, `case paints too little to mean anything: ${s.painted} px`)
    assert.ok(s.skipped < W * H * 0.1, `too many boundary pixels skipped: ${s.skipped}`)
    assert.equal(s.misclassified, 0, describe(s))
    assert.ok(s.maxDiff <= 1, describe(s))
  })
}

const MUTATIONS = [
  {
    name: 'sin and cos swapped in the oklch wrapper',
    file: 'glsl.js',
    from: 'return oklabToLinearSrgb(l, c * cos(hr), c * sin(hr));',
    to: 'return oklabToLinearSrgb(l, c * sin(hr), c * cos(hr));',
    caughtBy: 'oklch cl, hue 30',
  },
  {
    name: 'a flipped sign in the Lab formula',
    file: 'glsl.js',
    from: 'float fz = fy - b / 200.0;',
    to: 'float fz = fy + b / 200.0;',
    caughtBy: 'lab ab, L 60',
  },
  {
    name: 'the wrong toe constant in Okhsl / Okhsv',
    file: 'glsl.js',
    from: 'return (x * x + K1 * x) / (K3 * (x + K2));',
    to: 'return (x * x + K2 * x) / (K3 * (x + K2));',
    caughtBy: 'okhsl sl, hue 210',
  },
  {
    name: 'a wrong factor in the Okhsl mid chroma',
    file: 'glsl.js',
    from: 'float C_mid = 0.9 * k *',
    to: 'float C_mid = 0.8 * k *',
    caughtBy: 'okhsl hs, L 50',
  },
  {
    name: 'the P3 matrix used for the a98 gamut test',
    file: 'glsl.js',
    from: "fld[2] = overflow(${mul3(SRGB_TO_A98, 'lin')});",
    to: "fld[2] = overflow(${mul3(SRGB_TO_P3, 'lin')});",
    caughtBy: 'oklch ch filled to a98',
  },
  {
    name: 'the stretch LUT read without interpolation',
    file: 'glsl.js',
    from: `  float b = texelFetch(u_lutTex, ivec2(j, row), 0).r;
  return mix(a, b, x - float(i));
}
float samplePosLUT(`,
    to: `  float b = texelFetch(u_lutTex, ivec2(j, row), 0).r;
  return a;
}
float samplePosLUT(`,
    caughtBy: 'chromaLUT stretch (oklch, 24 entries)',
  },
]

for (const m of MUTATIONS) {
  test(`readback notices: ${m.name}`, async t => {
    const s = await run(byName(m.caughtBy), { patch: { [m.file]: src => src.replace(m.from, m.to) } })
    t.diagnostic(describe(s))
    assert.ok(s.misclassified > 0 || s.maxDiff > 1, `the mutated shader still passed "${m.caughtBy}": ${describe(s)}`)
  })
}
