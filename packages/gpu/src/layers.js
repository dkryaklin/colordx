// Resolve paint options into the shader's gamut-layer uniforms. Gamuts are
// independent layers, not a fixed nesting: `fill` adds a gamut to the painted
// union, and each `border` draws that gamut's own zero-contour in list order.
// Kept pure (no WebGL) so it is unit-testable.

import { GAMUTS, MAX_BORDERS, getGamutIndex } from './spaces.js'

const DEFAULT_LAYERS = [{ space: 'srgb', fill: true }]

export function resolveLayers(opts) {
  const layers = opts.gamuts ?? DEFAULT_LAYERS
  const fill = new Array(GAMUTS.length).fill(0)
  const borderGamut = new Array(MAX_BORDERS).fill(0)
  const borderColor = new Float32Array(MAX_BORDERS * 4)
  let borderCount = 0
  for (const layer of layers) {
    const gi = getGamutIndex(layer.space)
    if (layer.fill) fill[gi] = 1
    if (layer.border) {
      if (borderCount === MAX_BORDERS) throw new RangeError(`[@colordx/gpu] at most ${MAX_BORDERS} gamut borders`)
      borderGamut[borderCount] = gi
      borderColor.set(layer.border, borderCount * 4)
      borderCount++
    }
  }
  return { fill, borderGamut, borderColor, borderCount }
}
