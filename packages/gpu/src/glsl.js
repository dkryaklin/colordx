// The renderer's shaders, assembled from the public chunks in chunks.js.

import * as chunks from './chunks.js'
import { SRGB_TO_P3 } from './constants.js'
import { f, mul3 } from './format.js'
import { GAMUTS, MAX_BORDERS, MODELS, getModel } from './spaces.js'

export const VERTEX = `#version 300 es
void main() {
  vec2 p = vec2(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0);
  gl_Position = vec4(p, 0.0, 1.0);
}`
const conversion = model => `${chunks[model + 'ToLinearSrgb']}
vec3 toLinearSrgb(float c0, float c1, float c2) { return ${model}ToLinearSrgb(c0, c1, c2); }`

export const CYLINDER_MODELS = Object.keys(MODELS).filter(m => MODELS[m].family === 'cylinder')
export const GAMUT_MODELS = Object.keys(MODELS).filter(m => MODELS[m].family !== 'cylinder')

const HEADER = `#version 300 es
precision highp float;
out vec4 frag;
uniform vec2 u_res;
uniform int u_xComp, u_yComp, u_fixedComp;
uniform bool u_transpose;
uniform float u_value;
uniform float u_xMin, u_xMax, u_yMin, u_yMax;
uniform bool u_p3Out;`

const COMPONENTS = `
  vec2 uv = (gl_FragCoord.xy + vec2(-0.5, 0.5)) / u_res;
  vec2 g = u_transpose ? uv.yx : uv;

  float comp[3];
  comp[u_xComp] = mix(u_xMin, u_xMax, g.x);
  comp[u_yComp] = mix(u_yMin, u_yMax, g.y);
  comp[u_fixedComp] = u_value;`

const QUANTIZE = `enc = floor(enc * 255.0 + 1e-3) / 255.0;`

const HELPERS = `
float contour(float field, float px) {
  float d = abs(field) / px;
  return clamp(0.5 * u_borderWidth - d + 0.5, 0.0, 1.0);
}
vec4 blendBorder(vec4 fill, vec4 border, float cov) {
  float a = cov * border.a;
  return fill * (1.0 - a) + vec4(border.rgb, 1.0) * a;
}`

// Chroma-stretch LUTs in one R32F texture, texelFetch + manual lerp (no float-
// linear extension, full 32-bit). Row 0 = fill stretch; rows 1.. = per-border
// position LUTs, so borders draw analytically, not from the warped overflow field.
// u_lutN is the texture width (the caller's LUT length), so any size works.
const LUT_TEX = `
uniform bool u_stretch;
uniform highp sampler2D u_lutTex;
uniform int u_lutN;
const float TAU = 6.28318530718;`

// Polar 'cl': stretch chroma per lightness row; border at the analytic position
// pos_g(L) = maxChroma_g(L)/stretchScale(L), perpendicular-distance AA (slope
// term keeps width uniform where the boundary runs steep on screen). The LUT is
// indexed by absolute lightness (t = L / L_MAX), so a partial xMin..xMax range
// still reads the right rows; lightAxisPxT is screen pixels per unit t.
const POLAR_STRETCH = `
float sampleLUTrow(int row, float t) {
  float x = clamp(t, 0.0, 1.0) * float(u_lutN - 1);
  int i = int(floor(x));
  int j = min(i + 1, u_lutN - 1);
  float a = texelFetch(u_lutTex, ivec2(i, row), 0).r;
  float b = texelFetch(u_lutTex, ivec2(j, row), 0).r;
  return mix(a, b, x - float(i));
}
float samplePosLUT(int row, float t, out float slope) {
  float x = clamp(t, 0.0, 1.0) * float(u_lutN - 1);
  int i = int(floor(x));
  int j = min(i + 1, u_lutN - 1);
  float a = texelFetch(u_lutTex, ivec2(i, row), 0).r;
  float b = texelFetch(u_lutTex, ivec2(j, row), 0).r;
  slope = (b - a) * float(u_lutN - 1);
  return mix(a, b, x - float(i));
}
float stretchBorderCov(int row, float nChroma, float tLight, float chromaAxisPx, float lightAxisPxT) {
  float slope;
  float pos = samplePosLUT(row, tLight, slope);
  float s = slope * chromaAxisPx / lightAxisPxT;
  float dpx = abs(nChroma - pos) * chromaAxisPx / sqrt(1.0 + s * s);
  return clamp(0.5 * u_borderWidth - dpx + 0.5, 0.0, 1.0);
}`

// Radial 'ab': hue-indexed periodic LUT (samplers wrap N-1 → 0). Scale (na, nb)
// so the gamut edge maps to unit radius (disc fill); border distance is |f| over
// the analytic screen-gradient of f = r - pos(angle) — no hardware derivative, so
// the LUT warp can't corrupt the width.
const RADIAL_STRETCH = `
float hueTurn(float a, float b) {
  return (a == 0.0 && b == 0.0) ? 0.0 : atan(b, a) / TAU;
}
float sampleLUTwrap(int row, float t) {
  float x = fract(t) * float(u_lutN);
  int i = int(floor(x));
  int j = i + 1 >= u_lutN ? 0 : i + 1;
  float a = texelFetch(u_lutTex, ivec2(i, row), 0).r;
  float b = texelFetch(u_lutTex, ivec2(j, row), 0).r;
  return mix(a, b, x - float(i));
}
float samplePosLUTwrap(int row, float t, out float slope) {
  float x = fract(t) * float(u_lutN);
  int i = int(floor(x));
  int j = i + 1 >= u_lutN ? 0 : i + 1;
  float a = texelFetch(u_lutTex, ivec2(i, row), 0).r;
  float b = texelFetch(u_lutTex, ivec2(j, row), 0).r;
  slope = (b - a) * float(u_lutN);
  return mix(a, b, x - float(i));
}
float radialBorderCov(int row, float na, float nb, float ka, float kb) {
  float r = max(length(vec2(na, nb)), 1e-6);
  float dpos;
  float pos = samplePosLUTwrap(row, hueTurn(na, nb), dpos);
  float f = r - pos;
  float inv = dpos / (TAU * r * r);
  float dfdna = na / r + nb * inv;
  float dfdnb = nb / r - na * inv;
  float gmag = max(length(vec2(dfdna * ka, dfdnb * kb)), 1e-9);
  return clamp(0.5 * u_borderWidth - abs(f) / gmag + 0.5, 0.0, 1.0);
}`

// Okhsl / Okhsv: the sRGB gamut is the whole plane by construction (a cylinder over the
// OKLCH hue), so there is no gamut to classify, no boundary to draw and no chroma to stretch —
// every fragment is a real sRGB color. The fragment is just the conversion, clamped (the
// reference's cusp fit can overshoot the gamut by a hair at s = 100, exactly as core's
// okhslToRgb / okhsvToRgb clamp) and quantized the same way as the gamut models.
function buildCylinderFragment(model) {
  return `${HEADER}

${conversion(model)}
${chunks.srgbFromLinear}

void main() {${COMPONENTS}

  vec3 lin = clamp(toLinearSrgb(comp[0], comp[1], comp[2]), 0.0, 1.0);
  vec3 enc = u_p3Out
    ? srgbFromLinear(clamp(${mul3(SRGB_TO_P3, 'lin')}, 0.0, 1.0))
    : srgbFromLinear(lin);
  ${QUANTIZE}
  frag = vec4(enc, 1.0);
}`
}

// Gamuts are independent layers, not a fixed nesting. Shader gamut index order
// is 0 srgb, 1 p3, 2 a98, 3 rec2020, 4 prophoto. u_fill[i]=1 adds gamut i to the
// filled union; u_borderGamut/u_borderColor list the border layers in draw order.
// A border draws wherever the fragment is filled OR inside the border's own gamut
// (by the same overflow test the fill uses, so the two can never disagree), so an
// outline for a gamut wider than the fill (e.g. a rec2020 edge over an sRGB fill)
// still shows: over the fill it's the usual two-sided line; over transparent it's
// the inner half, drawn premultiplied onto the empty background.
//
// Axes are generic: u_xComp/u_yComp/u_fixedComp pick which of the three model
// components each screen axis carries, so the same shader renders the polar
// planes (L/C/H) and the Cartesian ones (L/a/b). mix(min, max, coord) keeps the
// a/b axes able to span negatives.
//
// Screen-space derivatives (for the unstretched contour width) are taken for all
// five fields up front, in uniform control flow: dFdx/dFdy are undefined inside
// non-uniform branches, and the border loop is exactly that. Earlier builds took
// them inside the loop; on quads straddling the fill edge the result depended on
// what the compiler did with exited lanes, and changed with unrelated edits to
// the shader. Known limitation, unchanged in kind: right at the black cusp a
// channel can dip a hair below zero across a few pixels, so the max-of-channels
// field has a kink and the first-order estimate can paint a faint speck or two.
export function buildFragment(model) {
  const { family, lMax } = getModel(model)
  if (family === 'cylinder') return buildCylinderFragment(model)
  const polar = family === 'polar'
  const N = GAMUTS.length
  const contourExpr = 'contour(fld[u_borderGamut[k]], fldPx[u_borderGamut[k]])'
  const stretchCov = polar
    ? 'stretchBorderCov(k + 1, nChroma, tLight, chromaAxisPx, lightAxisPxT)'
    : 'radialBorderCov(k + 1, na, nb, ka, kb)'
  const fields = GAMUTS.map(({ matrix }, i) => `  fld[${i}] = gamutOverflow(${matrix ? mul3(matrix, 'lin') : 'lin'});`)
  return `${HEADER}
uniform float u_borderWidth;
uniform int u_fill[${N}];
uniform int u_borderCount;
uniform int u_borderGamut[${MAX_BORDERS}];
uniform vec4 u_borderColor[${MAX_BORDERS}];

const float GAP = 1e-7;
const float L_MAX = ${f(lMax)};

${conversion(model)}
${chunks.srgbFromLinear}
${chunks.gamutOverflow}
${HELPERS}
${LUT_TEX}
${polar ? POLAR_STRETCH : RADIAL_STRETCH}

void main() {${COMPONENTS}
${polar ? `  float nChroma = (u_xComp == 1) ? g.x : g.y;
  float tLight = comp[0] / L_MAX;
  if (u_stretch) {
    comp[1] = nChroma * sampleLUTrow(0, tLight);
  }
` : `  float na = comp[1];
  float nb = comp[2];
  if (u_stretch) {
    float maxC = sampleLUTwrap(0, hueTurn(na, nb));
    comp[1] = na * maxC;
    comp[2] = nb * maxC;
  }
`}
  vec3 lin = toLinearSrgb(comp[0], comp[1], comp[2]);
  vec3 linP3 = ${mul3(SRGB_TO_P3, 'lin')};

  float fld[${N}];
${fields.join('\n')}

  float fldPx[${N}];
  for (int i = 0; i < ${N}; i++) {
    fldPx[i] = max(length(vec2(dFdx(fld[i]), dFdy(fld[i]))), 1e-7);
  }

  bool filled = false;
  for (int i = 0; i < ${N}; i++) {
    if (u_fill[i] == 1 && fld[i] <= GAP) filled = true;
  }

  vec4 col = vec4(0.0);
  if (filled) {
    vec3 enc = u_p3Out
      ? srgbFromLinear(clamp(linP3, 0.0, 1.0))
      : srgbFromLinear(clamp(lin, 0.0, 1.0));
    ${QUANTIZE}
    col = vec4(enc, 1.0);
  }

${polar ? `  bool chromaScreenX = (u_xComp == 1) != u_transpose;
  float chromaAxisPx = chromaScreenX ? u_res.x : u_res.y;
  float lightAxisPx = chromaScreenX ? u_res.y : u_res.x;
  float lightRange = (u_xComp == 0) ? (u_xMax - u_xMin) : (u_yMax - u_yMin);
  float lightAxisPxT = lightAxisPx * L_MAX / max(abs(lightRange), 1e-9);
` : `  float ka = (u_xMax - u_xMin) / (u_transpose ? u_res.y : u_res.x);
  float kb = (u_yMax - u_yMin) / (u_transpose ? u_res.x : u_res.y);
`}
  for (int k = 0; k < ${MAX_BORDERS}; k++) {
    if (k >= u_borderCount) break;
    if (!filled && fld[u_borderGamut[k]] > GAP) continue;
    float cov = u_stretch ? ${stretchCov} : ${contourExpr};
    col = blendBorder(col, u_borderColor[k], cov);
  }

  frag = col;
}`
}
