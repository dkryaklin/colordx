# @colordx/gpu

[![npm version](https://img.shields.io/npm/v/@colordx/gpu?labelColor=764be5&color=ffc200)](https://www.npmjs.com/package/@colordx/gpu)
[![bundle size](https://img.shields.io/bundlejs/size/@colordx/gpu?labelColor=764be5&color=ffc200)](https://bundlejs.com/?q=@colordx/gpu)
[![zero dependencies](https://img.shields.io/badge/dependencies-0-ffc200?labelColor=764be5)](https://github.com/dkryaklin/colordx/blob/main/packages/gpu/package.json)
[![MIT license](https://img.shields.io/badge/license-MIT-ffc200?labelColor=764be5)](https://github.com/dkryaklin/colordx/blob/main/packages/gpu/LICENSE)

Companion to [**@colordx/core**](https://github.com/dkryaklin/colordx) ([colordx.dev](https://colordx.dev)) that runs its color math on the GPU for maximum speed when rendering gamut colors. Read the story behind it in [this blog post](https://dkryaklin.com/blog/colordx-gpu).

The library's OKLCH/LCH/OKLab/Lab/OKHSL/OKHSV conversions and gamut tests are generated as GLSL and verified against `@colordx/core` by a parity test suite, so the exact same math runs in a shader. The first module built on that foundation is a WebGL2 chart renderer for gamut slices and picker planes — the core of every OKLCH/LCH picker UI.

## Install

```bash
npm install @colordx/gpu
```

## Quick start

```js
import { createChartRenderer } from '@colordx/gpu';

const renderer = createChartRenderer(canvas, { model: 'oklch' });
if (!renderer) {
  // WebGL2 unavailable — fall back to your CPU painting path.
}

renderer.paint({
  plane: 'cl',          // x: lightness, y: chroma, fixed hue
  value: 264,           // the fixed component (hue here)
  xMax: 1,              // lightness at the right edge
  yMax: 0.37,           // chroma at the top edge
  gamuts: [
    { space: 'srgb', border: [1, 1, 1, 1] },   // sRGB edge as a white line
    { space: 'p3', fill: true },               // also fill the P3 region
  ],
  p3Output: true,       // encode for a display-p3 drawing buffer
});
```

Each `paint()` is one full-canvas draw — call it as often as you like, every frame during a slider drag is fine.

## API

### `createChartRenderer(canvas, options?)`

Creates a renderer that paints onto the canvas (an `HTMLCanvasElement`, or an `OffscreenCanvas` in a worker). Throws a `RangeError` on an unknown `model`. Returns `null` when WebGL2 is unavailable or the driver rejects the shader (the reason is logged with `console.warn`) — keep a CPU fallback for that case.

**One hidden context for the whole page.** Every renderer draws with a shared, hidden WebGL2 context and copies its frame onto the canvas's own 2D context, so:

- the page can hold any number of renderers, of any mix of models, without running into the browser's limit of about 16 WebGL contexts;
- the canvas stays an ordinary 2D canvas: draw a handle over the frame, or paint a CPU fallback on the same canvas for a model the GPU path does not cover;
- the frame survives a WebGL context loss, because it lives in the 2D canvas.

A page that paints in both sRGB and Display-P3 uses two hidden contexts, one per output color space. The canvas must not already have a WebGL or `bitmaprenderer` context.

| Option | Default | Description |
|---|---|---|
| `model` | `'oklch'` | Polar: `'oklch'` or `'lch'` (CIE LCH, D50). Cartesian: `'oklab'` or `'lab'` (CIE Lab, D50) — same math, axes are `a`/`b` instead of `C`/`H`. Cylinder: `'okhsl'` or `'okhsv'` — Ottosson's picker spaces, where every cell is a real sRGB color (see below) |

### `renderer.paint(opts)`

Renders one gamut slice. Throws a `RangeError` on a `plane` the renderer's model does not have, an unknown gamut `space`, or more than five borders. Returns `false`, leaving the canvas as it was, while the shared WebGL context is lost or the canvas has no size.

| Option | Description |
|---|---|
| `plane` | Polar (`oklch`/`lch`): `'cl'` (x: L, y: C, fixed H) · `'ch'` (x: H, y: C, fixed L) · `'lh'` (x: H, y: L, fixed C). Cartesian (`oklab`/`lab`): `'ab'` (x: a, y: b, fixed L) · `'la'` (x: L, y: a, fixed b) · `'lb'` (x: L, y: b, fixed a). Cylinder (`okhsl`/`okhsv`): `'sl'` / `'sv'` (x: S, y: L or V, fixed H) · `'hs'` (x: H, y: S, fixed L or V) · `'hl'` / `'hv'` (x: H, y: L or V, fixed S) |
| `value` | The fixed component, in the model's native scale |
| `xMax`, `yMax` | Component values at the right / top edges |
| `xMin`, `yMin` | Component values at the left / bottom edges (default `0`; set negative for an `a`/`b` axis) |
| `gamuts` | Ordered gamut layers — see below |
| `chromaLUT` | Per-row chroma stretch (`'cl'` plane, polar models) — see below |
| `radialLUT` | Radial chroma stretch (`'ab'` plane, Cartesian models) — see below |
| `transpose` | Swap which screen axis each component occupies (default `false`); `xMax`/`yMax` stay bound to their components |
| `borderWidth` | Boundary line width in device pixels (default `1`) |
| `p3Output` | Paint in Display-P3 (Chrome 104+, Safari 16.4+; stays sRGB elsewhere). The canvas's 2D context is created on the first paint, as `display-p3` when this is set and supported — if you take a 2D context before that, create it with `{ colorSpace: 'display-p3' }` yourself |

#### `gamuts` — gamut layers

Gamuts are **independent layers, not a fixed nesting**. Each layer names a `space` (`'srgb'`, `'p3'`, `'a98'`, `'rec2020'`, `'prophoto'`) and opts into a fill, a border, or both:

```js
gamuts: [
  { space: 'srgb',    border: WHITE },             // boundary line only
  { space: 'a98',     fill: true, border: WHITE },  // fill + its own edge
  { space: 'rec2020', border: GRAY },
]
```

- **Fill** is the union of every layer with `fill: true`.
- **Border** draws each layer's *own* gamut edge (its zero-contour), composited in array order — so where two non-nested boundaries cross (e.g. a98 vs p3), the later layer's line wins. No containment is assumed, so nested and sibling gamuts render the same way.
- A border whose gamut reaches **beyond the fill** (the `rec2020` line above, over an `a98` fill) is still drawn there — as the inner half of the line over the transparent background — so you can outline a wider gamut without filling it.
- Wide-gamut fills display **clamped** to the output space (sRGB, or P3 with `p3Output`); the boundary line still marks the true extent.

This is one renderer for several pickers — an OKLCH picker overlays `srgb`/`p3`/`rec2020`; a wide-gamut picker shows a single working gamut like `a98` over an sRGB reference. Omit `gamuts` for a plain sRGB fill.

#### `chromaLUT` — per-row chroma stretch

By default the chroma axis is absolute, so the gamut edge sits at whatever chroma it happens to reach. Many OKLCH pickers instead **stretch** each lightness row so the gamut edge fills the axis. Pass a `chromaLUT` (polar models, `'cl'` plane) — a `Float32Array` of max in-gamut chroma sampled along the lightness axis — built with `math.maxChromaLUT`:

```js
const lut = math.maxChromaLUT({ model: 'oklch', hue: 264, gamut: 'p3' });
renderer.paint({ plane: 'cl', value: 264, xMax: 1, yMax: 0.4, gamuts, chromaLUT: lut });
```

The builder binary-searches the same colordx math the shader runs, so the stretched render is parity-correct by construction. Rebuild the LUT when the hue (or model/gamut) changes — a few thousand conversions, far cheaper than a per-pixel CPU pass. Omit `chromaLUT` for the absolute-coordinate behaviour.

The LUT is indexed by **absolute lightness** (entry `i` is at `L = i/(length-1) · L_MAX`), so it stays correct when `xMin`/`xMax` show only part of the lightness range. Under stretch the chroma axis is normalized 0..1 and `yMin`/`yMax` are ignored. Any length ≥ 2 works — pass `size` to trade precision for build time.

#### `radialLUT` — radial chroma stretch

The Cartesian analogue of `chromaLUT`, for the `'ab'` plane (`oklab`/`lab`). By default the `a`/`b` square shows absolute coordinates, so the gamut is a small off-centre blob. Pass a `radialLUT` — a `Float32Array` of max in-gamut chroma sampled **around the hue circle** at the fixed lightness — and the renderer scales each direction so the gamut edge maps to a unit radius, filling the square as a disc. Read the `a`/`b` axes as the normalized direction: set `xMin`/`yMin` = `-1` and `xMax`/`yMax` = `1`.

```js
const lut = math.maxChromaRadialLUT({ model: 'oklab', lightness: 0.7, gamut: 'p3' });
renderer.paint({ plane: 'ab', value: 0.7, xMin: -1, xMax: 1, yMin: -1, yMax: 1, gamuts, radialLUT: lut });
```

Same binary search as `maxChromaLUT`, so it's parity-correct too. Rebuild it when the lightness (or model/gamut) changes. Any length ≥ 2 works. Omit `radialLUT` for absolute `a`/`b` coordinates.

#### Placing a handle on a stretched chart

A picker also has to put its cursor where the GPU drew the edge. `math.maxChroma` gives the true max chroma at one point (for clamping a value into gamut); `math.sampleChromaLUT` / `math.sampleRadialLUT` read a LUT with exactly the shader's interpolation, so the handle lands on the rendered edge to the pixel:

```js
// polar 'cl' with chromaLUT: y is chroma as a fraction of the row's max
const yFrac = color.c / math.sampleChromaLUT(lut, color.l / L_MAX);

// Cartesian 'ab' with radialLUT: (a, b) scaled onto the unit disc
const r = Math.hypot(color.a, color.b) / math.sampleRadialLUT(radialLut, hueDeg);

// clamp a chroma into gamut before painting a swatch
const c = Math.min(color.c, math.maxChroma({ model: 'oklch', lightness: color.l, hue: color.h, gamut: 'p3' }));
```

#### `okhsl` / `okhsv` — the picker square

[Okhsl and Okhsv](https://bottosson.github.io/posts/colorpicker/) are Björn Ottosson's picker spaces (`@colordx/core` ≥ 6.7 has them as plugins): the shape of HSL / HSV — the sRGB gamut becomes a cylinder, so every `h`/`s`/`l` combination is a real sRGB color — with the perceptual behaviour of OKLCH. `h` is exactly the OKLCH hue; `s`, `l`, `v` are 0–100, the scale `toOkhsl()` / `toOkhsv()` report. The GPU port runs the reference algorithm per pixel (cusp fit, Halley step, toe), parity-tested against core's `okhslToRgbChannelsInto` / `okhsvToRgbChannelsInto`:

```js
const renderer = createChartRenderer(canvas, { model: 'okhsl' });
renderer.paint({ plane: 'sl', value: 210, xMax: 100, yMax: 100 });  // x: saturation, y: lightness, fixed hue
```

There is nothing to classify or stretch — the plane *is* the sRGB gamut — so `gamuts`, borders, `chromaLUT` and `radialLUT` are ignored and the whole canvas is painted. A handle needs no LUT either: its screen position is the color's own `toOkhsl()` values (`x = s / 100`, `y = l / 100`). `p3Output` still works (the colors are sRGB, encoded for a P3 drawing buffer). As in the reference, `s = 100` can overshoot the gamut by a hair (the cusp is a polynomial fit); the renderer clamps before encoding, like core's `okhslToRgb`.

### `renderer.destroy()`

Makes the renderer inert and releases its share of the hidden context, which is torn down when the last renderer on the page is destroyed. A new renderer can be created on the same canvas afterwards.

### `renderer.canvas`

The canvas the renderer paints onto. Read the frame back the usual 2D way (`getImageData`, `toDataURL`). `paint()` replaces the whole canvas and leaves your 2D state (transform, alpha, composite mode) as it found it; an active clip region still applies.

### `math`

The JS twin of the shader math, exported for reference, testing, and picker logic:

```js
import { math } from '@colordx/gpu';
math.oklchToLinearSrgb(0.7, 0.1, 150);     // [r, g, b] linear, unclamped (polar)
math.oklabToLinearSrgb(0.7, -0.05, 0.12);  // Cartesian twin; also labToLinearSrgb
math.okhslToLinearSrgb(210, 60, 50);       // Okhsl → linear sRGB, unclamped; also okhsvToLinearSrgb
math.maxChroma({ model: 'oklch', lightness: 0.7, hue: 150, gamut: 'p3' });  // max in-gamut chroma at one point
math.maxChromaLUT({ model: 'oklch', hue: 150, gamut: 'p3' });  // per-row stretch LUT
math.maxChromaRadialLUT({ model: 'oklab', lightness: 0.7, gamut: 'p3' });  // radial stretch LUT
math.sampleChromaLUT(lut, 0.7);        // read a chromaLUT at normalized L, shader-exact
math.sampleRadialLUT(radialLut, 150);  // read a radialLUT at a hue in degrees, wraps
math.srgbLinearToP3Linear(0.9, 0.2, 0.1);  // also ...Rec2020Linear, ...A98Linear, ...ProphotoLinear
```

The chroma helpers accept any of the four model names (a Cartesian name means its polar twin) and throw on an unknown model or gamut or a non-finite lightness/hue, rather than returning a plausible-looking wrong answer.

## GLSL chunks

The shader math is exported as GLSL source, for use in your own WebGL2 shaders — three.js, regl, a hand-written program. These are the same strings the chart renderer is built from, checked on a real GPU against `math` and `@colordx/core`.

```js
import { glsl } from '@colordx/gpu';

const fragment = `#version 300 es
precision highp float;
${glsl.oklchToLinearSrgb}
${glsl.srgbFromLinear}

out vec4 color;
void main() {
  vec3 lin = oklchToLinearSrgb(0.7, 0.15, 264.0);
  color = vec4(srgbFromLinear(clamp(lin, 0.0, 1.0)), 1.0);
}`;
```

Each chunk defines the GLSL function of the same name, with the same arguments and scales as its `math` twin, and brings the functions it calls with it. Include guards (`#ifndef COLORDX_…`) make any combination safe in one shader, in any order, even repeated.

| Chunk | GLSL signature |
|---|---|
| `oklabToLinearSrgb` | `vec3 (float L, float a, float b)` |
| `oklchToLinearSrgb` | `vec3 (float l, float c, float h)` — `h` in degrees |
| `labToLinearSrgb` | `vec3 (float L, float a, float b)` — CIE Lab, D50 |
| `lchToLinearSrgb` | `vec3 (float l, float c, float h)` — CIE LCH, D50 |
| `okhslToLinearSrgb` | `vec3 (float h, float s, float l)` — `s`, `l` in 0–100 |
| `okhsvToLinearSrgb` | `vec3 (float h, float s, float v)` — `s`, `v` in 0–100 |
| `srgbLinearToP3Linear`, `…ToA98Linear`, `…ToRec2020Linear`, `…ToProphotoLinear` | `vec3 (vec3 c)` |
| `srgbFromLinear` | `vec3 (vec3 c)` — sRGB / Display-P3 transfer, sign-preserving |
| `gamutOverflow` | `float (vec3 c)` — how far the worst channel is outside 0..1 |
| `inGamut` | `bool (vec3 c)` |

All conversions return unclamped linear sRGB; convert to another gamut's linear RGB with the matrix chunks, test it with `inGamut`, and clamp before encoding. The Okhsl / Okhsv chunks also define Ottosson's helpers (`toe`, `toeInv`, `computeMaxSaturation`, `findCusp`, `findGamutIntersection`, `findCs`) and the constants `K1`, `K2`, `K3` at global scope, so avoid those names in your own shader.

## Browser support

WebGL2 — all evergreen browsers. `display-p3` output additionally needs Chrome 104+ / Safari 16.4+; elsewhere wide-gamut colors are clipped to sRGB for display. `createChartRenderer` returns `null` rather than throwing when unsupported.

## License

[MIT](LICENSE) © Dmitrii Kriaklin
