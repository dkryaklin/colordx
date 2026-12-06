/**
 * The slice plane to render. Polar planes apply to `oklch` / `lch`:
 * - `'cl'` — x: lightness, y: chroma, fixed hue (the H chart)
 * - `'ch'` — x: hue, y: chroma, fixed lightness (the L chart)
 * - `'lh'` — x: hue, y: lightness, fixed chroma (the C chart)
 *
 * Cartesian planes apply to `oklab` / `lab` (a/b span negatives — set
 * `xMin`/`yMin`):
 * - `'ab'` — x: a, y: b, fixed L
 * - `'la'` — x: L, y: a, fixed b
 * - `'lb'` — x: L, y: b, fixed a
 *
 * Cylinder planes apply to `okhsl` (h, s, l) / `okhsv` (h, s, v); h in degrees,
 * s / l / v in 0–100, like core's `toOkhsl()` / `toOkhsv()`:
 * - `'sl'` / `'sv'` — x: saturation, y: lightness / value, fixed hue (the picker square)
 * - `'hs'` — x: hue, y: saturation, fixed lightness / value
 * - `'hl'` / `'hv'` — x: hue, y: lightness / value, fixed saturation
 */
export type ChartPlane = 'ch' | 'cl' | 'lh' | 'ab' | 'la' | 'lb' | 'sl' | 'sv' | 'hs' | 'hl' | 'hv'

/**
 * Color model a renderer is created for. Polar: `'oklch'` / CIE `'lch'` (D50).
 * Cartesian: `'oklab'` / CIE `'lab'` (D50). Cylinder: `'okhsl'` / `'okhsv'`
 * (Björn Ottosson's picker spaces — the sRGB gamut as a cylinder over the OKLCH
 * hue, so every cell of a plane is a real sRGB color).
 */
export type ChartModel = 'oklch' | 'lch' | 'oklab' | 'lab' | 'okhsl' | 'okhsv'

export type BorderRgba = [number, number, number, number] | Float32Array

/** A renderable gamut. Gamuts are independent layers, not a fixed nesting. */
export type GamutSpace = 'srgb' | 'p3' | 'a98' | 'rec2020' | 'prophoto'

export interface GamutLayer {
  space: GamutSpace
  /** Add this gamut's in-gamut region to the painted union */
  fill?: boolean
  /**
   * Draw this gamut's own boundary line (its zero-contour), in this color.
   * Layers composite in array order, so a later layer's line wins where two
   * non-nested boundaries (e.g. a98 vs p3) cross.
   */
  border?: BorderRgba
}

export interface ChartPaintOptions {
  /** Must be one of the renderer model's own planes; anything else throws a RangeError */
  plane: ChartPlane
  /** The fixed component, in the model's native scale */
  value: number
  /** Component value at the left edge (default 0; set negative for an a/b axis) */
  xMin?: number
  /** Component value at the right edge (e.g. 360 for hue, L_MAX for lightness) */
  xMax: number
  /** Component value at the bottom edge (default 0; set negative for an a/b axis) */
  yMin?: number
  /** Component value at the top edge (e.g. C_MAX) */
  yMax: number
  /**
   * Per-row chroma stretch LUT (polar models, `'cl'` plane only). Max in-gamut
   * chroma sampled along the lightness axis — entry i at normalized lightness
   * i/(length-1), i.e. absolute L = i/(length-1)·L_MAX regardless of
   * `xMin`/`xMax` — so the gamut edge fills the chroma axis instead of sitting
   * at an absolute coordinate. The chroma axis is then normalized 0..1 and
   * `yMin`/`yMax` are ignored. Any length ≥ 2 works. Build it with
   * `math.maxChromaLUT(...)`. Omit for absolute coordinates. Ignored on
   * planes/models where it has no axis.
   */
  chromaLUT?: Float32Array
  /**
   * Radial chroma stretch LUT (Cartesian models, `'ab'` plane only). Max in-gamut
   * chroma sampled around the hue circle — entry i at hue 360*i/length degrees —
   * so the gamut edge maps to a unit radius and the slice fills the square as a
   * disc instead of a small centered blob. The `a`/`b` axes are read as the
   * normalized direction, so set `xMin`/`yMin` = -1 and `xMax`/`yMax` = 1. Build
   * it with `math.maxChromaRadialLUT(...)`. Any length ≥ 2 works. Omit for
   * absolute a/b coordinates. Ignored on planes/models where it has no axis.
   */
  radialLUT?: Float32Array
  /**
   * Gamuts to render, as ordered layers. Ignored by the `okhsl` / `okhsv`
   * models, whose plane is the sRGB gamut by construction (no layers, borders,
   * or stretch LUTs apply — the whole canvas is painted).
   *
   * Fill is the union of every layer with
   * `fill: true`; each `border` draws that gamut's own edge in list order. No
   * containment is assumed, so nested (p3 ⊂ rec2020) and sibling (a98 vs p3)
   * gamuts render the same way. A border whose gamut extends beyond the fill
   * union is still drawn there (as the inner half of the line over the
   * transparent background). Wide-gamut fills display clamped to the output
   * space; the boundary line marks the true extent.
   *
   * Defaults to an sRGB fill with no borders. An unknown `space`, or more than
   * five borders, throws a RangeError.
   */
  gamuts?: GamutLayer[]
  /**
   * Swap which screen axis each component occupies (e.g. put chroma on x and
   * lightness on y for a `'cl'` slice). `xMax`/`yMax` stay bound to their
   * components, so the same maxes work transposed or not.
   */
  transpose?: boolean
  /**
   * Boundary line width in device pixels (default 1 — a hairline, half a
   * CSS pixel on a 2× display). Lines are anti-aliased, so fractional
   * widths work.
   */
  borderWidth?: number
  /**
   * Paint in Display-P3 (wide-gamut displays). The canvas's 2D context is created
   * on the first paint, as `display-p3` when this is set and supported; create
   * your own 2D context the same way if you take one before that.
   */
  p3Output?: boolean

}

/** A canvas the renderer can draw on: a DOM canvas, or an OffscreenCanvas in a worker */
export type ChartCanvas = HTMLCanvasElement | OffscreenCanvas

export interface ChartRenderer {
  readonly canvas: ChartCanvas
  /** Make the renderer inert and release its share of the hidden WebGL context */
  destroy(): void
  /**
   * Render a slice onto the canvas's 2D context. Returns false, leaving the
   * canvas as it was, while the shared WebGL context is lost or the canvas has
   * no size. Throws a TypeError if the canvas already has a non-2d context.
   */
  paint(opts: ChartPaintOptions): boolean
}

export interface ChartRendererOptions {
  /**
   * Color model. Polar: `'oklch'` (default) or CIE `'lch'` (D50). Cartesian:
   * `'oklab'` or CIE `'lab'` (D50) — same math, axes are a/b instead of C/H.
   * Cylinder: `'okhsl'` / `'okhsv'` — sRGB-only picker spaces where every cell
   * is in gamut, so `gamuts`, borders and stretch LUTs do not apply.
   */
  model?: ChartModel
}

/**
 * Create a chart renderer that paints onto the canvas, or null when WebGL2 is
 * unavailable or the driver rejects the shader. Every renderer on the page
 * draws with a shared, hidden WebGL2 context and copies its frame onto the
 * canvas's own 2D context, so the canvas stays an ordinary 2D canvas.
 */
export function createChartRenderer(
  canvas: ChartCanvas,
  options?: ChartRendererOptions
): ChartRenderer | null

export * as glsl from './chunks.js'
export * as math from './math.js'
