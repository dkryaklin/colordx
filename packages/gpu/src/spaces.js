import { SRGB_TO_A98, SRGB_TO_P3, SRGB_TO_PROPHOTO, SRGB_TO_REC2020 } from './constants.js'

export const GAMUTS = [
  { name: 'srgb', matrix: null },
  { name: 'p3', matrix: SRGB_TO_P3 },
  { name: 'a98', matrix: SRGB_TO_A98 },
  { name: 'rec2020', matrix: SRGB_TO_REC2020 },
  { name: 'prophoto', matrix: SRGB_TO_PROPHOTO },
]

export const GAMUT_INDEX = Object.fromEntries(GAMUTS.map((g, i) => [g.name, i]))

export const MAX_BORDERS = 5

const POLAR_PLANES = {
  cl: { x: 0, y: 1, fixed: 2 },
  ch: { x: 2, y: 1, fixed: 0 },
  lh: { x: 2, y: 0, fixed: 1 },
}
const CARTESIAN_PLANES = {
  ab: { x: 1, y: 2, fixed: 0 },
  la: { x: 0, y: 1, fixed: 2 },
  lb: { x: 0, y: 2, fixed: 1 },
}
const cylinderPlanes = third => ({
  ['s' + third]: { x: 1, y: 2, fixed: 0 },
  hs: { x: 0, y: 1, fixed: 2 },
  ['h' + third]: { x: 0, y: 2, fixed: 1 },
})

export const MODELS = {
  oklch: { family: 'polar', lMax: 1, polar: 'oklch', planes: POLAR_PLANES },
  lch: { family: 'polar', lMax: 100, polar: 'lch', planes: POLAR_PLANES },
  oklab: { family: 'cartesian', lMax: 1, polar: 'oklch', planes: CARTESIAN_PLANES },
  lab: { family: 'cartesian', lMax: 100, polar: 'lch', planes: CARTESIAN_PLANES },
  okhsl: { family: 'cylinder', planes: cylinderPlanes('l') },
  okhsv: { family: 'cylinder', planes: cylinderPlanes('v') },
}

const list = names => names.join(', ')

export function getModel(model, allowed = Object.keys(MODELS)) {
  if (!allowed.includes(model)) throw new RangeError(`[@colordx/gpu] unknown model "${model}" (${list(allowed)})`)
  return MODELS[model]
}

export function getGamutIndex(gamut) {
  const index = GAMUT_INDEX[gamut]
  if (index === undefined) {
    throw new RangeError(`[@colordx/gpu] unknown gamut "${gamut}" (${list(GAMUTS.map(g => g.name))})`)
  }
  return index
}

export function getPlane(model, plane) {
  const planes = getModel(model).planes
  if (!Object.hasOwn(planes, plane)) {
    throw new RangeError(`[@colordx/gpu] unknown plane "${plane}" for model "${model}" (${list(Object.keys(planes))})`)
  }
  return planes[plane]
}
