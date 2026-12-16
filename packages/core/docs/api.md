[@colordx/core](../README.md) › API

# API

All methods are immutable — they return a new `Colordx` instance.

A method that needs two colors (`contrast()`, `mix()`, `delta()`, `over()`, `nearest()`, …) throws a `RangeError` on an invalid one, naming the method and the input. Single-color methods on an invalid instance read it as black, as colord does, so check `isValid()` on untrusted input.

## Parsing

Accepts any CSS color string or color object:

```ts
colordx('#ff0000');
colordx('#f00');
colordx('rgb(255 0 0)');
colordx('color(srgb 1 0 0)'); // CSS Color 4 color() form of sRGB
colordx('rgba(255, 0, 0, 0.5)');
colordx('hsl(0 100% 50%)');
colordx('oklab(0.6279 0.2249 0.1257)');
colordx('oklch(0.6279 0.2577 29.23)');
colordx('oklch(6e-1 1e-7 30)');           // CSS number tokens may carry an exponent
colordx({ r: 255, g: 0, b: 0 });           // alpha defaults to 1
colordx({ r: 255, g: 0, b: 0, alpha: 0.5 });
colordx({ r: 255, g: 0, b: 0, a: 0.5 });   // `a` is an alias for `alpha`
colordx({ h: 0, s: 100, l: 50 });
colordx({ l: 0.6279, a: 0.2249, b: 0.1257 }); // OKLab
colordx({ l: 0.6279, c: 0.2577, h: 29.23 }); // OKLch
// With p3 plugin loaded:
colordx('color(display-p3 0.9175 0.2003 0.1386)'); // Display-P3 string
// With rec2020 plugin loaded:
colordx('color(rec2020 0.82346 0.32843 0.18034)'); // Rec.2020 string
// With a98rgb plugin loaded:
colordx('color(a98-rgb 0.8586 0 0)'); // A98 (Adobe RGB 1998) string
// With prophoto plugin loaded:
colordx('color(prophoto-rgb 0.70225 0.27572 0.10355)'); // ProPhoto string
// With srgb-linear plugin loaded:
colordx('color(srgb-linear 1 0 0)'); // linear-light sRGB string
// With hwb plugin loaded:
colordx('hwb(0 0% 0%)');
colordx({ h: 0, w: 0, b: 0 });
// With hsv plugin loaded:
colordx({ h: 0, s: 100, v: 100 }); // HSV
```

Channels are clamped the way CSS Color 4 clamps them at parsed-value time: `rgb()` / `hsl()` channels to their ranges, `lab()` / `lch()` / `oklab()` / `oklch()` lightness to `[0, 100]` / `[0, 1]`, chroma to `≥ 0`. Lab/LCH `a`, `b`, `c` and OKLab/OKLCh `a`, `b`, `c` are unbounded, which is what makes out-of-gamut colors representable (see [Gamut](gamut.md)). Alpha is clamped to `[0, 1]`.

<details>
<summary>Edge cases: lightness round-trips, rejected objects, NaN</summary>

- An imaginary `lab()` / `lch()` / `color(xyz …)` input can have an OKLab lightness outside `[0, 1]`; `.toOklchString()` reports it faithfully, but feeding that string back clamps L, so only colors with L in range round-trip through OKLCh. The same holds the other way for CIE Lab: a far-out-of-gamut `oklch()` / `oklab()` / `color()` input can have a Lab lightness below 0 (`oklch(0.31924 0.4 279.2)` → `lab(-7.33 212.95 -169.91)`), which `.toLabString()` / `.toLchString()` print as is and a browser clamps to 0.
- An OKLab/OKLCh object with `l > 1` is rejected as invalid — it is almost certainly a CIE Lab/LCH value missing its `colorSpace: 'lab' | 'lch'` brand, and clamping it to white would hide the mistake.
- An object whose `colorSpace` names a different space than its keys (`{ r, g, b, colorSpace: 'lab' }`, `{ h, s, l, colorSpace: 'okhsv' }`) is rejected rather than read as the unbranded model.
- `NaN` in any channel reads as `0` (an infinite hue reads as `0°`).

</details>

Object input accepts `a` as an alias for `alpha` (the `{ r, g, b, a }` shape colord and tinycolor2 use) in every color model except Lab and OKLab, where `a` is a channel. When both are present, `alpha` wins.

TypeScript: input color objects use `*ColorInput` types (`alpha` optional, defaults to 1).
Output methods like `.toRgb()` / `.toOklch()` return `*Color` types (`alpha` always present).

```ts
import type { RgbColor, RgbColorInput } from '@colordx/core';

const input: RgbColorInput = { r: 255, g: 0, b: 0 };       // alpha optional
const output: RgbColor = colordx(input).toRgb();           // alpha guaranteed
```

## Conversion

```ts
.toRgb()           // { r: 255, g: 0, b: 0, alpha: 1 }
.toRgb(2)          // unrounded channels, kept to 2 decimals: colordx('hsl(210 40% 47%)').toRgb(2) → { r: 71.91, g: 119.85, b: 167.79, alpha: 1 }
.toRgbString()                    // 'rgb(255 0 0)'                — CSS Color 4 (default)
.toRgbString({ legacy: true })    // 'rgb(255, 0, 0)'              — CSS Color 3 comma syntax
// Legacy form also switches to `rgba()` when alpha < 1:
colordx({ r: 255, g: 0, b: 0, alpha: 0.5 }).toRgbString({ legacy: true }); // 'rgba(255, 0, 0, 0.5)'
.toHex()           // '#ff0000'  ('#ff000080' when alpha < 1)
.toHex8()          // '#ff0000ff' — always 8 digits
.toString()        // '#ff0000'  — same as toHex(), so a Colordx works in a template string
.toNumber()        // 16711680  (0xff0000 — PixiJS / Discord integer format)
.toNumber32()      // 4278190335 (0xff0000ff — 32-bit RGBA, alpha as the low byte)
.toHsl()           // { h: 0, s: 100, l: 50, alpha: 1 }
.toHslString()     // 'hsl(0 100% 50%)'
// toHsl accepts an optional precision argument (decimal places):
colordx('#3d7a9f').toHsl()         // { h: 202.65, s: 44.55, l: 43.14, alpha: 1 }      — default (2)
colordx('#3d7a9f').toHsl(4)        // { h: 202.6531, s: 44.5455, l: 43.1373, alpha: 1 }
colordx('#3d7a9f').toHsl(0)        // { h: 203, s: 45, l: 43, alpha: 1 }               — integers
colordx('#3d7a9f').toHslString()   // 'hsl(202.65 44.55% 43.14%)'
colordx('#3d7a9f').toHslString(4)  // 'hsl(202.6531 44.5455% 43.1373%)'
.toOklab()         // { l: 0.62796, a: 0.22486, b: 0.12585, alpha: 1 }
.toOklabString()   // 'oklab(0.62796 0.22486 0.12585)'
.toOklch()         // { l: 0.62796, c: 0.25768, h: 29.23388, alpha: 1 }
.toOklchString()   // 'oklch(0.62796 0.25768 29.23388)'
// With hwb plugin loaded:
.toHwb()           // { h: 0, w: 0, b: 0, alpha: 1 }
.toHwbString()     // 'hwb(0 0% 0%)'
// With p3 plugin loaded:
.toP3()            // { r: 0.9175, g: 0.2003, b: 0.1386, alpha: 1, colorSpace: 'display-p3' }
.toP3String()      // 'color(display-p3 0.9175 0.2003 0.1386)'
// With srgb-linear plugin loaded:
.toSrgbLinear()    // { r: 1, g: 0, b: 0, alpha: 1, colorSpace: 'srgb-linear' }
.toSrgbLinearString() // 'color(srgb-linear 1 0 0)'
```

Every other plugin adds its own `toX()` / `toXString()` pair the same way; see [Plugins](plugins.md).

## Precision

Every `toX()` / `toXString()` method accepts an optional `precision` (decimal places), applied uniformly to every channel of that format. Alpha is fixed at 3 dp globally. Hues are wrapped after rounding, so a hue never prints as `360` at any precision. Format-specific defaults (scale-appropriate):

| format | default |
|---|---|
| `toHsl`, `toHsv`, `toHwb`, `toCmyk`, `toLab`, `toLch`, `toXyz`, `toXyzD65` | `2` |
| `toP3`, `toA98` | `4` |
| `toOklab`, `toOklch`, `toOkhsl`, `toOkhsv`, `toSrgbLinear`, `toRec2020`, `toProphoto`, `toXyzString`, `toXyzD65String` | `5` |

Each string default is the fewest decimals at which every 8-bit sRGB color parses back to the same bytes. A precision above 20 reads as 20 (past double precision anyway), a fractional one is truncated (2.7 reads as 2), and NaN or a negative as 0.

```ts
colordx('#3d7a9f').toHsl();      // { h: 202.65, s: 44.55, l: 43.14, alpha: 1 }
colordx('#3d7a9f').toHsl(4);     // { h: 202.6531, s: 44.5455, l: 43.1373, alpha: 1 }
colordx('#3d7a9f').toHsl(0);     // { h: 203, s: 45, l: 43, alpha: 1 }

colordx('#ff0000').toOklchString();   // 'oklch(0.62796 0.25768 29.23388)'
colordx('#ff0000').toOklchString(2);  // 'oklch(0.63 0.26 29.23)'
```

## Manipulation

```ts
.lighten(0.1)                        // increase HSL lightness by 10 percentage points
.lighten(0.1, { relative: true })    // increase HSL lightness by 10% of current value
.darken(0.1)                         // decrease HSL lightness by 10 percentage points
.darken(0.1, { relative: true })     // decrease HSL lightness by 10% of current value
.saturate(0.1)                       // increase HSL saturation by 10 percentage points
.saturate(0.1, { relative: true })   // increase HSL saturation by 10% of current value
.desaturate(0.1)                     // decrease HSL saturation by 10 percentage points
.desaturate(0.1, { relative: true }) // decrease HSL saturation by 10% of current value
.grayscale()       // fully desaturate (HSL)
.rotate(30)        // rotate hue by 30° (HSL)
.lighten(0.1, { space: 'oklch' })    // any of the six above in OKLCH instead, see below
.invert()          // invert RGB channels
.alpha(0.5)        // set alpha
.hue(120)          // set hue (HSL)
.lightness(0.5)    // set lightness (OKLCH, 0–1)
.chroma(0.1)       // set chroma (OKLCH, 0 or more; sRGB tops out near 0.32)
.over('#fff')      // source-over composite of a translucent color onto a bg
// With mix plugin loaded:
.mix('#0000ff', 0.5)       // mix in sRGB space (CSS spec)
.mix('#0000ff', 0.5, 'oklch') // or any of srgb, srgb-linear, oklab, oklch, lab, lch
.mixOklab('#0000ff', 0.5)  // mix in Oklab space (perceptually uniform)
.mixOklch('#0000ff', 0.5)  // mix in OKLCH space (keeps chroma, shorter hue arc)
```

The HSL-based methods and `invert` work on the sRGB-clipped color, the one `.toHex()` prints. A whole-turn `rotate` (`0`, `±360`, …) returns the color untouched.

### Absolute and relative amounts

By default, `.lighten(0.1)` shifts lightness by an **absolute** 10 percentage points. Pass `{ relative: true }` to shift by a fraction of the **current** value instead — useful when migrating from Qix's `color` library or when you want proportional adjustments:

```ts
colordx('hsl(0 100% 10%)').lighten(0.1); // l = 10 + 10 = 20%  (absolute)
colordx('hsl(0 100% 10%)').lighten(0.1, { relative: true }); // l = 10 * 1.1 = 11% (relative)

colordx('hsl(0 40% 50%)').saturate(0.1); // s = 40 + 10 = 50%  (absolute)
colordx('hsl(0 40% 50%)').saturate(0.1, { relative: true }); // s = 40 * 1.1 = 44% (relative)
```

The same flag works on `.darken()` and `.desaturate()`.

### Working in OKLCH

`lighten`, `darken`, `saturate`, `desaturate`, `grayscale` and `rotate` are HSL-based by default. Pass `'oklch'` or `{ space: 'oklch' }` to work in OKLCH instead, where equal steps look equal and a hue rotation keeps perceived lightness. The option is checked: any other space, or an unknown key, throws rather than quietly falling back to HSL.

```ts
colordx('#3498db').lighten(0.1, { space: 'oklch' }).toHex(); // '#58b8fd' — OKLCH L + 0.1
colordx('#3498db').lighten(0.1, { space: 'oklch', relative: true }); // OKLCH L × 1.1
colordx('#3498db').saturate(0.1, { space: 'oklch' }); // OKLCH C + 0.04 (0.1 of 0.4, the chroma CSS calls 100%)
colordx('#3498db').saturate(0.1, { space: 'oklch', relative: true }); // OKLCH C × 1.1
colordx('#3498db').rotate(120, 'oklch').toHex(); // '#d26a89' — same lightness and chroma
colordx('#3498db').rotate(120).toHex(); // '#db3498' — the HSL rotation
colordx('#3498db').grayscale({ space: 'oklch' }).toHex(); // '#909090' — keeps perceived lightness
colordx('#3498db').grayscale().toHex(); // '#888888'
```

The `lightness()` and `chroma()` setters are OKLCH too: they set one channel to a value where `lighten` and `saturate` shift it.

Unlike the HSL methods, everything in OKLCH reads the unclamped color, keeps the other channels exactly and does not clip the result. A wide-gamut color stays wide-gamut, and a large step can take an sRGB color outside sRGB. `.toHex()` prints the clipped color as usual; call `.mapSrgb()` first to gamut-map it instead, which keeps the hue.

```ts
colordx('oklch(0.7 0.3 150)').lightness(0.5).toOklchString(); // 'oklch(0.5 0.3 150)'
colordx('#3498db').chroma(0.3).toOklchString(); // 'oklch(0.65309 0.3 242.68667)'
colordx('#3498db').chroma(0.3).toHex(); // '#0092ff'
colordx('#3498db').chroma(0.3).mapSrgb().toHex(); // '#0098f6'
```

## Getters

```ts
.isValid()         // true if input was parseable
.alpha()           // get alpha (0–1)
.hue()             // get HSL hue, [0, 360)
.lightness()       // get OKLCH lightness (0–1)
.chroma()          // get OKLCH chroma (0 or more)
.brightness()      // perceived brightness (0–1), of the sRGB-clipped color
.isDark()          // brightness < 0.5
.isLight()         // brightness >= 0.5
.isEqual('#f00')   // same RGBA bytes after rounding; false if either is invalid
// With a11y plugin loaded:
.luminance()       // relative luminance (0–1, WCAG), optional precision
.contrast('#fff')  // WCAG 2.x contrast ratio (1–21), rounded down, optional precision
```

## Utilities

```ts
import { createNearest, getFormat, nearest, random, toHex8, toHexByte } from '@colordx/core';

getFormat('#ff0000'); // 'hex'
getFormat('rgb(255 0 0)'); // 'rgb'
getFormat('hsl(0 100% 50%)'); // 'hsl'
getFormat('oklch(0.5 0.2 240)'); // 'oklch'
getFormat('oklab(0.6279 0.2249 0.1257)'); // 'oklab'
getFormat({ r: 255, g: 0, b: 0 }); // 'rgb'
getFormat({ h: 0, s: 100, l: 50 }); // 'hsl'
getFormat('notacolor'); // undefined
// Plugin-added parsers register their own format:
// p3 → 'p3', hsv → 'hsv', hwb → 'hwb', okhsl → 'okhsl', okhsv → 'okhsv', cmyk → 'cmyk', lch → 'lch', lab → 'lab' | 'xyz' | 'xyz-d65', names → 'name', rec2020 → 'rec2020', a98rgb → 'a98-rgb', prophoto → 'prophoto-rgb', srgb-linear → 'srgb-linear'

nearest('#800', ['#f00', '#ff0', '#00f']); // '#f00' — perceptual distance via OKLab
nearest('#ffe', ['#f00', '#ff0', '#00f']); // '#ff0'

// Many lookups against one palette: convert it once, then each lookup only reads the table
const toPalette = createNearest(['#f00', '#ff0', '#00f']);
toPalette('#800'); // '#f00'
toPalette('#ffe'); // '#ff0'

random(); // random Colordx instance

toHex8('rgb(255 0 0 / 0.5)'); // '#ff000080' — shortcut for colordx(input).toHex8()
toHexByte(255); // 'ff' — one channel as two hex digits, rounded and clamped to 0–255
```

`nearest()` and `createNearest()` return the candidate you passed in (the same string, object or `Colordx`), and the first one on a tie. `createNearest()` reads the palette once, so later changes to the array are not seen.
