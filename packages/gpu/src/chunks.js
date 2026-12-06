// Public GLSL chunks; the renderer's shaders are built from these same strings.

import { D50_TO_D65, LAB, OKGAMUT, OKLAB, XYZ_TO_SRGB } from './constants.js'
import { f, mul3 } from './format.js'
import { GAMUTS } from './spaces.js'

const chunk = (name, body, ...deps) => `${deps.join('')}
#ifndef COLORDX_${name}
#define COLORDX_${name}${body}
#endif`

// Cartesian cores: (L, a, b) → linear sRGB. The polar models reach these via a
// thin wrapper that turns (C, H) into (a, b); the Cartesian models call them
// directly, so oklch/oklab (and lch/lab) share one tested conversion.
const OKLAB_CORE = `
vec3 oklabToLinearSrgb(float L, float a, float b) {
  float l_ = L + ${f(OKLAB.M2I_A_L)} * a + ${f(OKLAB.M2I_B_L)} * b;
  float m_ = L + ${f(OKLAB.M2I_A_M)} * a + ${f(OKLAB.M2I_B_M)} * b;
  float s_ = L + ${f(OKLAB.M2I_A_S)} * a + ${f(OKLAB.M2I_B_S)} * b;
  float l3 = l_ * l_ * l_;
  float m3 = m_ * m_ * m_;
  float s3 = s_ * s_ * s_;
  return vec3(
    ${f(OKLAB.M1I_L_R)} * l3 + ${f(OKLAB.M1I_M_R)} * m3 + ${f(OKLAB.M1I_S_R)} * s3,
    ${f(OKLAB.M1I_L_G)} * l3 + ${f(OKLAB.M1I_M_G)} * m3 + ${f(OKLAB.M1I_S_G)} * s3,
    ${f(OKLAB.M1I_L_B)} * l3 + ${f(OKLAB.M1I_M_B)} * m3 + ${f(OKLAB.M1I_S_B)} * s3);
}`

const LAB_CORE = `
vec3 labToLinearSrgb(float L, float a, float b) {
  float fy = (L + 16.0) / 116.0;
  float fx = a / 500.0 + fy;
  float fz = fy - b / 200.0;
  vec3 xyz = vec3(
    (fx * fx * fx > ${f(LAB.EPSILON)} ? fx * fx * fx : (116.0 * fx - 16.0) / ${f(LAB.KAPPA)}) * ${f(LAB.WX)},
    (L > 8.0 ? fy * fy * fy : L / ${f(LAB.KAPPA)}) * ${f(LAB.WY)},
    (fz * fz * fz > ${f(LAB.EPSILON)} ? fz * fz * fz : (116.0 * fz - 16.0) / ${f(LAB.KAPPA)}) * ${f(LAB.WZ)});
  vec3 d65 = ${mul3(D50_TO_D65, 'xyz')};
  return ${mul3(XYZ_TO_SRGB, 'd65')};
}`

// Björn Ottosson's sRGB gamut geometry in OKLab (toe, cusp, gamut intersection, Okhsl chroma
// scales), generated from the same OKGAMUT constants as the JS twin in math.js, line for line.
const sector = sec => `k = vec2(${f(sec.k[0])}, ${f(sec.k[1])}); k2 = vec3(${f(sec.k[2])}, ${f(sec.k[3])}, ${f(sec.k[4])}); w = vec3(${f(sec.w[0])}, ${f(sec.w[1])}, ${f(sec.w[2])});`
const stMid = P =>
  `${f(P[0])} + 1.0 / (${f(P[1])} + ${f(P[2])} * b + a * (${f(P[3])} + ${f(P[4])} * b + a * (${f(P[5])} + ${f(P[6])} * b + a * (${f(P[7])} + ${f(P[8])} * b + ${f(P[9])} * a))))`

const OKGAMUT_CORE = `
const float K1 = ${f(OKGAMUT.K1)};
const float K2 = ${f(OKGAMUT.K2)};
const float K3 = (1.0 + K1) / (1.0 + K2);
float toe(float x) {
  return 0.5 * (K3 * x - K1 + sqrt((K3 * x - K1) * (K3 * x - K1) + 4.0 * K2 * K3 * x));
}
float toeInv(float x) {
  return (x * x + K1 * x) / (K3 * (x + K2));
}
float computeMaxSaturation(float a, float b) {
  vec2 k; vec3 k2; vec3 w;
  if (${f(OKGAMUT.RED.test[0])} * a + ${f(OKGAMUT.RED.test[1])} * b > 1.0) {
    ${sector(OKGAMUT.RED)}
  } else if (${f(OKGAMUT.GREEN.test[0])} * a + ${f(OKGAMUT.GREEN.test[1])} * b > 1.0) {
    ${sector(OKGAMUT.GREEN)}
  } else {
    ${sector(OKGAMUT.BLUE)}
  }
  float S = k.x + k.y * a + k2.x * b + k2.y * a * a + k2.z * a * b;
  float k_l = ${f(OKLAB.M2I_A_L)} * a + ${f(OKLAB.M2I_B_L)} * b;
  float k_m = ${f(OKLAB.M2I_A_M)} * a + ${f(OKLAB.M2I_B_M)} * b;
  float k_s = ${f(OKLAB.M2I_A_S)} * a + ${f(OKLAB.M2I_B_S)} * b;
  float l_ = 1.0 + S * k_l;
  float m_ = 1.0 + S * k_m;
  float s_ = 1.0 + S * k_s;
  float l = l_ * l_ * l_;
  float m = m_ * m_ * m_;
  float s = s_ * s_ * s_;
  float l_dS = 3.0 * k_l * l_ * l_;
  float m_dS = 3.0 * k_m * m_ * m_;
  float s_dS = 3.0 * k_s * s_ * s_;
  float l_dS2 = 6.0 * k_l * k_l * l_;
  float m_dS2 = 6.0 * k_m * k_m * m_;
  float s_dS2 = 6.0 * k_s * k_s * s_;
  float f0 = w.x * l + w.y * m + w.z * s;
  float f1 = w.x * l_dS + w.y * m_dS + w.z * s_dS;
  float f2 = w.x * l_dS2 + w.y * m_dS2 + w.z * s_dS2;
  return S - (f0 * f1) / (f1 * f1 - 0.5 * f0 * f2);
}
vec2 findCusp(float a, float b) {
  float S = computeMaxSaturation(a, b);
  vec3 lin = oklabToLinearSrgb(1.0, S * a, S * b);
  float L = pow(1.0 / max(max(lin.r, lin.g), lin.b), 1.0 / 3.0);
  return vec2(L, L * S);
}`

const OKHSL_CORE = `
float findGamutIntersection(float a, float b, float L1, float C1, float L0, float cuspL, float cuspC) {
  float t;
  if ((L1 - L0) * cuspC - (cuspL - L0) * C1 <= 0.0) {
    t = (cuspC * L0) / (C1 * cuspL + cuspC * (L0 - L1));
  } else {
    t = (cuspC * (L0 - 1.0)) / (C1 * (cuspL - 1.0) + cuspC * (L0 - L1));
    float dL = L1 - L0;
    float dC = C1;
    float k_l = ${f(OKLAB.M2I_A_L)} * a + ${f(OKLAB.M2I_B_L)} * b;
    float k_m = ${f(OKLAB.M2I_A_M)} * a + ${f(OKLAB.M2I_B_M)} * b;
    float k_s = ${f(OKLAB.M2I_A_S)} * a + ${f(OKLAB.M2I_B_S)} * b;
    float l_dt = dL + dC * k_l;
    float m_dt = dL + dC * k_m;
    float s_dt = dL + dC * k_s;
    float L = L0 * (1.0 - t) + t * L1;
    float C = t * C1;
    float l_ = L + C * k_l;
    float m_ = L + C * k_m;
    float s_ = L + C * k_s;
    float l = l_ * l_ * l_;
    float m = m_ * m_ * m_;
    float s = s_ * s_ * s_;
    float ldt = 3.0 * l_dt * l_ * l_;
    float mdt = 3.0 * m_dt * m_ * m_;
    float sdt = 3.0 * s_dt * s_ * s_;
    float ldt2 = 6.0 * l_dt * l_dt * l_;
    float mdt2 = 6.0 * m_dt * m_dt * m_;
    float sdt2 = 6.0 * s_dt * s_dt * s_;
    float r = ${f(OKLAB.M1I_L_R)} * l + ${f(OKLAB.M1I_M_R)} * m + ${f(OKLAB.M1I_S_R)} * s - 1.0;
    float r1 = ${f(OKLAB.M1I_L_R)} * ldt + ${f(OKLAB.M1I_M_R)} * mdt + ${f(OKLAB.M1I_S_R)} * sdt;
    float r2 = ${f(OKLAB.M1I_L_R)} * ldt2 + ${f(OKLAB.M1I_M_R)} * mdt2 + ${f(OKLAB.M1I_S_R)} * sdt2;
    float u_r = r1 / (r1 * r1 - 0.5 * r * r2);
    float t_r = -r * u_r;
    float g = ${f(OKLAB.M1I_L_G)} * l + ${f(OKLAB.M1I_M_G)} * m + ${f(OKLAB.M1I_S_G)} * s - 1.0;
    float g1 = ${f(OKLAB.M1I_L_G)} * ldt + ${f(OKLAB.M1I_M_G)} * mdt + ${f(OKLAB.M1I_S_G)} * sdt;
    float g2 = ${f(OKLAB.M1I_L_G)} * ldt2 + ${f(OKLAB.M1I_M_G)} * mdt2 + ${f(OKLAB.M1I_S_G)} * sdt2;
    float u_g = g1 / (g1 * g1 - 0.5 * g * g2);
    float t_g = -g * u_g;
    float bb = ${f(OKLAB.M1I_L_B)} * l + ${f(OKLAB.M1I_M_B)} * m + ${f(OKLAB.M1I_S_B)} * s - 1.0;
    float b1 = ${f(OKLAB.M1I_L_B)} * ldt + ${f(OKLAB.M1I_M_B)} * mdt + ${f(OKLAB.M1I_S_B)} * sdt;
    float b2 = ${f(OKLAB.M1I_L_B)} * ldt2 + ${f(OKLAB.M1I_M_B)} * mdt2 + ${f(OKLAB.M1I_S_B)} * sdt2;
    float u_b = b1 / (b1 * b1 - 0.5 * bb * b2);
    float t_b = -bb * u_b;
    t_r = u_r >= 0.0 ? t_r : 1000000.0;
    t_g = u_g >= 0.0 ? t_g : 1000000.0;
    t_b = u_b >= 0.0 ? t_b : 1000000.0;
    t += min(t_r, min(t_g, t_b));
  }
  return t;
}
vec3 findCs(float L, float a, float b) {
  vec2 cusp = findCusp(a, b);
  float cuspL = cusp.x;
  float cuspC = cusp.y;
  float C_max = findGamutIntersection(a, b, L, 1.0, L, cuspL, cuspC);
  float S_max = cuspC / cuspL;
  float T_max = cuspC / (1.0 - cuspL);
  float S_mid = ${stMid(OKGAMUT.S_MID)};
  float T_mid = ${stMid(OKGAMUT.T_MID)};
  float k = C_max / min(L * S_max, (1.0 - L) * T_max);
  float C_a = L * S_mid;
  float C_b = (1.0 - L) * T_mid;
  float C_mid = 0.9 * k * sqrt(sqrt(1.0 / (1.0 / (C_a * C_a * C_a * C_a) + 1.0 / (C_b * C_b * C_b * C_b))));
  C_a = L * 0.4;
  C_b = (1.0 - L) * 0.8;
  float C_0 = sqrt(1.0 / (1.0 / (C_a * C_a) + 1.0 / (C_b * C_b)));
  return vec3(C_0, C_mid, C_max);
}
vec3 okhslToLinearSrgb(float h, float s, float l) {
  float ln = l / 100.0;
  if (ln >= 1.0) return vec3(1.0);
  if (ln <= 0.0) return vec3(0.0);
  const float MID = ${f(OKGAMUT.OKHSL_MID)};
  const float MID_INV = 1.0 / MID;
  float sn = s / 100.0;
  float hRad = radians(h);
  float a_ = cos(hRad);
  float b_ = sin(hRad);
  float L = toeInv(ln);
  vec3 cs = findCs(L, a_, b_);
  float C_0 = cs.x;
  float C_mid = cs.y;
  float C_max = cs.z;
  float C;
  if (sn < MID) {
    float t = MID_INV * sn;
    float k_1 = MID * C_0;
    float k_2 = 1.0 - k_1 / C_mid;
    C = (t * k_1) / (1.0 - k_2 * t);
  } else {
    float t = (sn - MID) / (1.0 - MID);
    float k_1 = ((1.0 - MID) * C_mid * C_mid * MID_INV * MID_INV) / C_0;
    float k_2 = 1.0 - k_1 / (C_max - C_mid);
    C = C_mid + (t * k_1) / (1.0 - k_2 * t);
  }
  return oklabToLinearSrgb(L, C * a_, C * b_);
}`

const OKHSV_CORE = `
vec3 okhsvToLinearSrgb(float h, float s, float v) {
  const float S_0 = ${f(OKGAMUT.OKHSV_S0)};
  float sn = s / 100.0;
  float vn = v / 100.0;
  float hRad = radians(h);
  float a_ = cos(hRad);
  float b_ = sin(hRad);
  vec2 cusp = findCusp(a_, b_);
  float S_max = cusp.y / cusp.x;
  float T_max = cusp.y / (1.0 - cusp.x);
  float k = 1.0 - S_0 / S_max;
  float denom = S_0 + T_max - T_max * k * sn;
  float L_v = 1.0 - (sn * S_0) / denom;
  float C_v = (sn * T_max * S_0) / denom;
  float L_vt = toeInv(L_v);
  float C_vt = (C_v * L_vt) / L_v;
  float L_new = toeInv(vn * L_v);
  float C = (C_v * L_new) / L_v;
  vec3 lin = oklabToLinearSrgb(L_vt, a_ * C_vt, b_ * C_vt);
  float scale_L = pow(1.0 / max(max(max(lin.r, lin.g), lin.b), 0.0), 1.0 / 3.0);
  float L = L_new * scale_L;
  C = C * scale_L;
  return oklabToLinearSrgb(L, C * a_, C * b_);
}`

const POLAR = (name, cartesian) => `
vec3 ${name}(float l, float c, float h) {
  float hr = radians(h);
  return ${cartesian}(l, c * cos(hr), c * sin(hr));
}`

const matrixChunk = (name, fn) => {
  const { matrix } = GAMUTS.find(g => g.name === name)
  return chunk(fn, `\nvec3 ${fn}(vec3 c) {\n  return ${mul3(matrix, 'c')};\n}`)
}

export const oklabToLinearSrgb = chunk('oklabToLinearSrgb', OKLAB_CORE)
export const labToLinearSrgb = chunk('labToLinearSrgb', LAB_CORE)
export const oklchToLinearSrgb = chunk('oklchToLinearSrgb', POLAR('oklchToLinearSrgb', 'oklabToLinearSrgb'), oklabToLinearSrgb)
export const lchToLinearSrgb = chunk('lchToLinearSrgb', POLAR('lchToLinearSrgb', 'labToLinearSrgb'), labToLinearSrgb)

const okgamut = chunk('okgamut', OKGAMUT_CORE, oklabToLinearSrgb)
export const okhslToLinearSrgb = chunk('okhslToLinearSrgb', OKHSL_CORE, okgamut)
export const okhsvToLinearSrgb = chunk('okhsvToLinearSrgb', OKHSV_CORE, okgamut)

export const srgbLinearToP3Linear = matrixChunk('p3', 'srgbLinearToP3Linear')
export const srgbLinearToA98Linear = matrixChunk('a98', 'srgbLinearToA98Linear')
export const srgbLinearToRec2020Linear = matrixChunk('rec2020', 'srgbLinearToRec2020Linear')
export const srgbLinearToProphotoLinear = matrixChunk('prophoto', 'srgbLinearToProphotoLinear')

export const srgbFromLinear = chunk(
  'srgbFromLinear',
  `
vec3 srgbFromLinear(vec3 c) {
  vec3 a = abs(c);
  return sign(c) * mix(12.92 * a, 1.055 * pow(a, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, a));
}`
)

export const gamutOverflow = chunk(
  'gamutOverflow',
  `
float gamutOverflow(vec3 c) {
  vec3 d = max(c - 1.0, -c);
  return max(d.r, max(d.g, d.b));
}`
)

export const inGamut = chunk(
  'inGamut',
  `
bool inGamut(vec3 c) {
  return gamutOverflow(c) <= 1e-7;
}`,
  gamutOverflow
)
