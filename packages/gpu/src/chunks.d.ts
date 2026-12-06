/** GLSL: `vec3 oklabToLinearSrgb(float L, float a, float b)` */
export const oklabToLinearSrgb: string
/** GLSL: `vec3 oklchToLinearSrgb(float l, float c, float h) — h in degrees` */
export const oklchToLinearSrgb: string
/** GLSL: `vec3 labToLinearSrgb(float L, float a, float b) — CIE Lab, D50` */
export const labToLinearSrgb: string
/** GLSL: `vec3 lchToLinearSrgb(float l, float c, float h) — CIE LCH, D50, h in degrees` */
export const lchToLinearSrgb: string
/** GLSL: `vec3 okhslToLinearSrgb(float h, float s, float l) — h in degrees, s and l in 0–100` */
export const okhslToLinearSrgb: string
/** GLSL: `vec3 okhsvToLinearSrgb(float h, float s, float v) — h in degrees, s and v in 0–100` */
export const okhsvToLinearSrgb: string
/** GLSL: `vec3 srgbLinearToP3Linear(vec3 c)` */
export const srgbLinearToP3Linear: string
/** GLSL: `vec3 srgbLinearToA98Linear(vec3 c)` */
export const srgbLinearToA98Linear: string
/** GLSL: `vec3 srgbLinearToRec2020Linear(vec3 c)` */
export const srgbLinearToRec2020Linear: string
/** GLSL: `vec3 srgbLinearToProphotoLinear(vec3 c)` */
export const srgbLinearToProphotoLinear: string
/** GLSL: `vec3 srgbFromLinear(vec3 c) — sRGB / Display-P3 transfer, sign-preserving` */
export const srgbFromLinear: string
/** GLSL: `float gamutOverflow(vec3 c) — how far the worst channel is outside 0..1; ≤ 0 is in gamut` */
export const gamutOverflow: string
/** GLSL: `bool inGamut(vec3 c) — every linear channel within 0..1` */
export const inGamut: string
