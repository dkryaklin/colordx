[@colordx/core](../README.md) › Plugins

# Plugins

Opt-in plugins for less common color spaces and utilities. Each is imported from `@colordx/core/plugins/<name>` and registered with `extend()`. A plugin runs once: calling `extend()` again with one already registered does nothing, so every module can extend what it needs.

| Plugin | Adds |
|---|---|
| **Color spaces** | |
| [`lab`](#lab-plugin) | CIE Lab and XYZ (D50, D65), `mixLab()`, `delta()` (CIEDE2000) |
| [`lch`](#lch-plugin) | CIE LCH |
| [`hsv`](#hsv-plugin) | HSV, plus HSV channel functions |
| [`hwb`](#hwb-plugin) | HWB |
| [`cmyk`](#cmyk-plugin) | CMYK, `device-cmyk()` |
| [`okhsl`, `okhsv`](#okhsl-and-okhsv-plugins) | Okhsl and Okhsv picker spaces |
| [`p3`](#p3-plugin) | Display-P3, `inGamutP3()`, `Colordx.toGamutP3()` |
| [`rec2020`](#rec2020-plugin) | Rec.2020, `inGamutRec2020()`, `Colordx.toGamutRec2020()` |
| [`a98rgb`](#a98rgb-plugin) | A98 (Adobe RGB 1998), `inGamutA98()`, `Colordx.toGamutA98()` |
| [`prophoto`](#prophoto-plugin) | ProPhoto, `inGamutProphoto()`, `Colordx.toGamutProphoto()` |
| [`srgb-linear`](#srgb-linear-plugin) | `color(srgb-linear …)` |
| **Tools** | |
| [`a11y`](#a11y-plugin) | WCAG and APCA contrast, readability gates, `fixContrast()` |
| [`cvd`](#cvd-plugin) | Colour vision deficiency simulation, with severity |
| [`mix`](#mix-plugin) | `mix()`, `mixOklab()`, `mixOklch()`, tints, shades, tones, palettes |
| [`harmonies`](#harmonies-plugin) | Color harmonies, in HSL or OKLCH |
| [`names`](#names-plugin) | CSS color names, `toName()` |
| [`minify`](#minify-plugin) | Shortest CSS string |

All of them at once:

```ts
import { extend } from '@colordx/core';
import a11y from '@colordx/core/plugins/a11y';
import cmyk from '@colordx/core/plugins/cmyk';
import cvd from '@colordx/core/plugins/cvd';
import harmonies from '@colordx/core/plugins/harmonies';
import hwb from '@colordx/core/plugins/hwb';
import hsv from '@colordx/core/plugins/hsv';
import okhsl from '@colordx/core/plugins/okhsl';
import okhsv from '@colordx/core/plugins/okhsv';
import lab from '@colordx/core/plugins/lab';
import lch from '@colordx/core/plugins/lch';
import minify from '@colordx/core/plugins/minify';
import mix from '@colordx/core/plugins/mix';
import names from '@colordx/core/plugins/names';
import p3 from '@colordx/core/plugins/p3';
import rec2020 from '@colordx/core/plugins/rec2020';
import a98rgb from '@colordx/core/plugins/a98rgb';
import prophoto from '@colordx/core/plugins/prophoto';
import srgbLinear from '@colordx/core/plugins/srgb-linear';

extend([lab, lch, cmyk, names, a11y, harmonies, hwb, hsv, okhsl, okhsv, mix, minify, p3, rec2020, a98rgb, prophoto, srgbLinear]);
```

## lab plugin

CIE Lab (D50), CIE XYZ (D50), and CIE XYZ (D65) color models. Lab and XYZ objects are also accepted as color input (Lab requires a `colorSpace: 'lab'` discriminant; XYZ D65 requires `colorSpace: 'xyz-d65'`; plain `{ x, y, z }` parses as D50). Also adds `.mixLab()` for perceptual mixing in CIE Lab, `.delta()` for CIEDE2000 color difference, and string conversion methods.

```ts
import lab from '@colordx/core/plugins/lab';

extend([lab]);

colordx('#ff0000').toLab(); // { l: 54.29, a: 80.8, b: 69.89, alpha: 1, colorSpace: 'lab' }
colordx('#ff0000').toLabString(); // 'lab(54.29 80.8 69.89)'
colordx('lab(54.29 80.8 69.89)').toHex(); // '#ff0000'  — lab strings are parseable

// XYZ D50 (chromatic-adapted; matches Lab's white point)
colordx('#ff0000').toXyz(); // { x: 43.61, y: 22.25, z: 1.39, alpha: 1 }
colordx('#ff0000').toXyzString(); // 'color(xyz-d50 0.43607 0.22249 0.01392)' — CSS scale (1 = reference white)

// XYZ D65 (screen-native; no Bradford adaptation — same illuminant as sRGB/OKLab)
colordx('#ff0000').toXyzD65(); // { x: 41.24, y: 21.26, z: 1.93, alpha: 1, colorSpace: 'xyz-d65' }
colordx('#ff0000').toXyzD65String(); // 'color(xyz-d65 0.41239 0.21264 0.01933)'

// Lab and XYZ objects parse as color input (with lab plugin loaded)
// Lab objects require colorSpace: 'lab' to distinguish from OKLab (which has the same l/a/b shape)
colordx({ l: 54.29, a: 80.8, b: 69.89, colorSpace: 'lab' as const }).toHex(); // '#ff0000'
colordx({ x: 43.61, y: 22.25, z: 1.39 }).toHex(); // '#ff0000' (D50)
colordx({ x: 41.24, y: 21.26, z: 1.93, colorSpace: 'xyz-d65' as const }).toHex(); // '#ff0000'

// color() strings parse for both white points. Per CSS Color 4 the string channels are 0–1
// (1 = reference-white Y, 100% = 1), unlike the 0–100 object convention above.
colordx('color(xyz-d50 0.43607 0.22249 0.01392)').toHex(); // '#ff0000'
colordx('color(xyz-d65 0.41239 0.21264 0.01933)').toHex(); // '#ff0000'
colordx('color(xyz 0.4124 0.2126 0.0193)').toHex(); // '#ff0000' — bare xyz is the spec alias for xyz-d65
colordx('color(xyz-d65 41.24% 21.26% 1.93%)').toHex(); // '#ff0000'

// Mix in CIE Lab space
colordx('#000000').mixLab('#ffffff').toHex(); // '#777777'

// CIEDE2000 perceptual color difference (0 = identical, ~1 = maximum)
colordx('#ff0000').delta('#ff0000'); // 0
colordx('#000000').delta('#ffffff'); // ~1
colordx('#ff0000').delta(); // compared against white (default)
colordx('#ef4444').delta('#10b981', 5); // 0.71465 — optional precision (default 3)
```

## lch plugin

CIE LCH (D50) — the polar form of CIE Lab. Parses `lch()` CSS strings and LCH objects.

```ts
import lch from '@colordx/core/plugins/lch';

extend([lch]);

colordx('#ff0000').toLch(); // { l: 54.29, c: 106.84, h: 40.86, alpha: 1, colorSpace: 'lch' }
colordx('#ff0000').toLchString(); // 'lch(54.29 106.84 40.86)'
colordx('lch(54.29 106.84 40.86)').toHex(); // '#ff0000'
// LCH objects require colorSpace: 'lch' to distinguish from OKLCH (which has the same l/c/h shape)
colordx({ l: 50, c: 50, h: 180, colorSpace: 'lch' as const }).toHex(); // parses as LCH object
```

## hsv plugin

HSV/HSVa color model. Parses `hsv()` / `hsva()` strings and HSV objects.

```ts
import hsv from '@colordx/core/plugins/hsv';

extend([hsv]);

colordx('#ff0000').toHsv(); // { h: 0, s: 100, v: 100, alpha: 1 }
colordx('#ff0000').toHsvString(); // 'hsv(0 100% 100%)'
colordx('hsv(0 100% 100%)').toHex(); // '#ff0000'
colordx({ h: 0, s: 100, v: 100, alpha: 1 }).toHex(); // '#ff0000'
```

The plugin entry also exports the HSV channel functions — `rgbToHsvChannels`, `hsvToRgbChannels` and their `*Into` siblings — for per-pixel work such as a saturation/value plane:

```ts
import { hsvToRgbChannelsInto } from '@colordx/core/plugins/hsv';

// 256×256 S/V plane for a fixed hue → RGBA bytes. One buffer, no allocation per pixel.
const buf = new Float64Array(3);
const plane = new Uint8ClampedArray(256 * 256 * 4);
let i = 0;
for (let y = 0; y < 256; y++) {
  for (let x = 0; x < 256; x++) {
    hsvToRgbChannelsInto(buf, 210, (x / 255) * 100, (1 - y / 255) * 100);
    plane[i++] = buf[0] * 255;
    plane[i++] = buf[1] * 255;
    plane[i++] = buf[2] * 255;
    plane[i++] = 255;
  }
}
```

## hwb plugin

CSS Color Level 4 HWB (Hue, Whiteness, Blackness) color model.

```ts
import hwb from '@colordx/core/plugins/hwb';

extend([hwb]);

colordx('#ff0000').toHwb();         // { h: 0, w: 0, b: 0, alpha: 1 }
colordx('#ff0000').toHwbString();   // 'hwb(0 0% 0%)'
colordx('hwb(0 0% 0%)').toHex();   // '#ff0000'
colordx({ h: 0, w: 0, b: 0, alpha: 1 }).toHex(); // '#ff0000'

// toHwb accepts an optional precision argument (decimal places):
colordx('#3d7a9f').toHwb();    // { h: 202.65, w: 23.92, b: 37.65, alpha: 1 }   — default (2)
colordx('#3d7a9f').toHwb(2);   // { h: 202.65, w: 23.92, b: 37.65, alpha: 1 }
colordx('#3d7a9f').toHwbString();  // 'hwb(202.65 23.92% 37.65%)'
colordx('#3d7a9f').toHwbString(2); // 'hwb(202.65 23.92% 37.65%)'
```

## cmyk plugin

CMYK color model. Parses `device-cmyk()` CSS strings and CMYK objects.

```ts
import cmyk from '@colordx/core/plugins/cmyk';

extend([cmyk]);

colordx('#ff0000').toCmyk(); // { c: 0, m: 100, y: 100, k: 0, alpha: 1 }
colordx('#ff0000').toCmykString(); // 'device-cmyk(0% 100% 100% 0%)'
colordx('device-cmyk(0% 100% 100% 0%)').toHex(); // '#ff0000'
colordx({ c: 0, m: 100, y: 100, k: 0 }).toHex(); // '#ff0000'
```

## okhsl and okhsv plugins

[Okhsl and Okhsv](https://bottosson.github.io/posts/colorpicker/) are Björn Ottosson's color-picker spaces: the shape of HSL / HSV, where every `h`/`s`/`l` combination is a real sRGB color, with the perceptual behaviour of OKLCH. Same scale as `toHsl()` / `toHsv()`: h in degrees, s / l / v in 0–100. The `okhsl()` / `okhsv()` strings are this library's own (CSS has no such syntax), and objects carry a `colorSpace` brand because `{ h, s, l }` alone is HSL.

```ts
import okhsl from '@colordx/core/plugins/okhsl';
import okhsv from '@colordx/core/plugins/okhsv';

extend([okhsl, okhsv]);

colordx('#3d7a9f').toOkhsl();       // { h: 237.65615, s: 57.92201, l: 48.38305, alpha: 1, colorSpace: 'okhsl' }
colordx('#3d7a9f').toOkhsv();       // { h: 237.65615, s: 65.38077, v: 64.31605, alpha: 1, colorSpace: 'okhsv' }
colordx('#3d7a9f').toOkhslString(); // 'okhsl(237.65615 57.92201% 48.38305%)'
colordx('#3d7a9f').toOkhsvString(); // 'okhsv(237.65615 65.38077% 64.31605%)'
colordx('okhsl(237.65615 57.92201% 48.38305%)').toHex(); // '#3d7a9f'
colordx({ colorSpace: 'okhsv', h: 237.65615, s: 65.38077, v: 64.31605 }).toHex(); // '#3d7a9f'
colordx('#3d7a9f').toOkhsl(2);      // { h: 237.66, s: 57.92, l: 48.38, alpha: 1, colorSpace: 'okhsl' }
colordx('#3d7a9f').toOkhsl().h === colordx('#3d7a9f').toOklch().h; // true
```

<details>
<summary>Channels, precision and edge cases</summary>

`h` is exactly the OKLCH hue, so a hue ramp stays the same hue instead of drifting purple in the blues; Okhsl's `l` is a lightness estimate that tracks CIELab L (`toe(OKLab L)`); `s` remaps chroma onto 0–100 with the interior kept smooth across hues.

Both spaces are defined for sRGB only; a wide-gamut input reads as its sRGB clip, like `toHsl()`. The default precision is 5 dp rather than the 2 of `toHsl()`: the OKLCH hue is sensitive around the edges of the sRGB cube, and at 2 dp `rgb(0, 42, 204)` comes back as `rgb(7, 53, 190)`. Two edge behaviours are inherent to the spaces and shared with every implementation of the reference code: pure blues (`r = g = 0`) do not round-trip at any printed precision (`#0000ff` → `okhsl(264.05202 100% 36.65653%)` → `#0134e2` — at that hue and lightness the most chromatic sRGB color really is that one; the hue would need ~8 dp), and the reference approximates the gamut cusp with a polynomial, so ~0.7% of 8-bit colors report a raw `s` a little above 100 (at most ~101.2). `toOkhsl()` / `toOkhsv()` clamp it, the channel functions do not, and about 1 in 16 of the clamped colors comes back up to 5 bytes off.

</details>

The plugin entries also export channel functions — `rgbToOkhslChannels`, `okhslToRgbChannels`, `rgbToOkhsvChannels`, `okhsvToRgbChannels` and their `*Into` siblings — for per-pixel work. Same shape as the HSV ones (RGB in 0–1), so a picker plane is a drop-in:

```ts
import { okhslToRgbChannelsInto } from '@colordx/core/plugins/okhsl';

// 256×256 saturation / lightness plane for a fixed hue → RGBA bytes. Every cell is in gamut.
const buf = new Float64Array(3);
const plane = new Uint8ClampedArray(256 * 256 * 4);
let i = 0;
for (let y = 0; y < 256; y++) {
  for (let x = 0; x < 256; x++) {
    okhslToRgbChannelsInto(buf, 210, (x / 255) * 100, (1 - y / 255) * 100);
    plane[i++] = buf[0] * 255;
    plane[i++] = buf[1] * 255;
    plane[i++] = buf[2] * 255;
    plane[i++] = 255;
  }
}
```

## p3 plugin

Adds Display-P3 color space support. P3 has a wider gamut than sRGB and is natively supported by all modern browsers and most Mac/iOS displays.

```ts
import p3 from '@colordx/core/plugins/p3';

extend([p3]);

colordx('#ff0000').toP3(); // { r: 0.9175, g: 0.2003, b: 0.1386, alpha: 1, colorSpace: 'display-p3' }
colordx('#ff0000').toP3String(); // 'color(display-p3 0.9175 0.2003 0.1386)'

// Parse Display-P3 strings (alpha optional)
colordx('color(display-p3 0.9175 0.2003 0.1386)').toHex(); // '#ff0000'
colordx('color(display-p3 0.9175 0.2003 0.1386 / 0.5)').toHex(); // '#ff000080'
```

The plugin also exports standalone gamut utilities and low-level channel functions. `inGamutP3` and the channel helpers need no `extend()`. Gamut mapping is available as `Colordx.toGamutP3` after `extend([p3])`:

```ts
import { Colordx, extend } from '@colordx/core';
import p3, { inGamutP3, linearToP3Channels, oklchToP3Channels } from '@colordx/core/plugins/p3';

extend([p3]);

inGamutP3('oklch(0.64 0.27 29)');        // true — inside P3 but outside sRGB
Colordx.toGamutP3('oklch(0.5 0.4 180)'); // → Colordx at the P3 boundary

oklchToP3Channels(0.5, 0.2, 240); // [r, g, b] gamma-encoded P3, unclamped
```

Object parsing is also supported using the `colorSpace` discriminant:

```ts
colordx({ r: 0.9505, g: 0.2856, b: 0.0459, alpha: 1, colorSpace: 'display-p3' }).toHex();
```

## rec2020 plugin

Adds Rec.2020 (BT.2020) color space support. Rec.2020 is wider than Display-P3 and covers most of the visible spectrum. It uses the pure 2.4 gamma CSS Color 4 now defines for `rec2020` ([csswg-drafts#12574](https://github.com/w3c/csswg-drafts/issues/12574)), so `color(rec2020 …)` values differ from those of libraries still on the older BT.2020 curve (culori 4, for one).

```ts
import rec2020 from '@colordx/core/plugins/rec2020';

extend([rec2020]);

colordx('#ff0000').toRec2020(); // { r: 0.82346, g: 0.32843, b: 0.18034, alpha: 1, colorSpace: 'rec2020' }
colordx('#ff0000').toRec2020String(); // 'color(rec2020 0.82346 0.32843 0.18034)'

// Parse Rec.2020 strings (alpha optional)
colordx('color(rec2020 0.82346 0.32843 0.18034)').toHex(); // '#ff0000'
colordx('color(rec2020 0.82346 0.32843 0.18034 / 0.5)').toHex(); // '#ff000080'
```

The plugin also exports standalone gamut utilities and low-level channel functions. `inGamutRec2020` and the channel helpers need no `extend()`. Gamut mapping is available as `Colordx.toGamutRec2020` after `extend([rec2020])`:

```ts
import { Colordx, extend } from '@colordx/core';
import rec2020, { inGamutRec2020, linearToRec2020Channels, oklchToRec2020Channels } from '@colordx/core/plugins/rec2020';

extend([rec2020]);

inGamutRec2020('oklch(0.5 0.4 180)');        // false — outside Rec.2020
Colordx.toGamutRec2020('oklch(0.5 0.4 180)'); // → Colordx at the Rec.2020 boundary

oklchToRec2020Channels(0.5, 0.2, 240); // [r, g, b] gamma-encoded Rec.2020, unclamped
```

Object parsing is also supported using the `colorSpace` discriminant:

```ts
colordx({ r: 0.82346, g: 0.32843, b: 0.18034, alpha: 1, colorSpace: 'rec2020' }).toHex();
```

## a98rgb plugin

Adds A98 (Adobe RGB 1998) color space support. A98 shares sRGB's red and blue primaries but a wider green primary, so it extends mainly into the greens/cyans. It is a CSS Color 4 predefined space and a long-standing photography/print working space.

```ts
import a98rgb from '@colordx/core/plugins/a98rgb';

extend([a98rgb]);

colordx('#ff0000').toA98(); // { r: 0.8586, g: 0, b: 0, alpha: 1, colorSpace: 'a98-rgb' }
colordx('#ff0000').toA98String(); // 'color(a98-rgb 0.8586 0 0)'

// Parse A98 strings (alpha optional)
colordx('color(a98-rgb 0.8586 0 0)').toHex(); // '#ff0000'
colordx('color(a98-rgb 0.8586 0 0 / 0.5)').toHex(); // '#ff000080'
```

The plugin also exports standalone gamut utilities and low-level channel functions. `inGamutA98` and the channel helpers need no `extend()`. Gamut mapping is available as `Colordx.toGamutA98` after `extend([a98rgb])`:

```ts
import { Colordx, extend } from '@colordx/core';
import a98rgb, { inGamutA98, linearToA98Channels, oklchToA98Channels } from '@colordx/core/plugins/a98rgb';

extend([a98rgb]);

inGamutA98('oklch(0.7 0.25 150)');        // true — inside A98 but outside sRGB
Colordx.toGamutA98('oklch(0.5 0.4 180)'); // → Colordx at the A98 boundary

oklchToA98Channels(0.5, 0.2, 240); // [r, g, b] gamma-encoded A98, unclamped
```

Object parsing is also supported using the `colorSpace` discriminant:

```ts
colordx({ r: 0.8586, g: 0, b: 0, alpha: 1, colorSpace: 'a98-rgb' }).toHex();
```

## prophoto plugin

Adds ProPhoto (ROMM RGB) color space support. ProPhoto has an extremely wide gamut — wider than Rec.2020, covering most of the visible spectrum — and uses a D50 white point with a gamma-1.8 transfer curve. It is the standard working space for high-end RAW photo and print pipelines.

```ts
import prophoto from '@colordx/core/plugins/prophoto';

extend([prophoto]);

colordx('#ff0000').toProphoto(); // { r: 0.70225, g: 0.27572, b: 0.10355, alpha: 1, colorSpace: 'prophoto-rgb' }
colordx('#ff0000').toProphotoString(); // 'color(prophoto-rgb 0.70225 0.27572 0.10355)'

// Parse ProPhoto strings (alpha optional)
colordx('color(prophoto-rgb 0.70225 0.27572 0.10355)').toHex(); // '#ff0000'
colordx('color(prophoto-rgb 0.70225 0.27572 0.10355 / 0.5)').toHex(); // '#ff000080'
```

The plugin also exports standalone gamut utilities and low-level channel functions. `inGamutProphoto` and the channel helpers need no `extend()`. Gamut mapping is available as `Colordx.toGamutProphoto` after `extend([prophoto])`:

```ts
import { Colordx, extend } from '@colordx/core';
import prophoto, { inGamutProphoto, linearToProphotoChannels, oklchToProphotoChannels } from '@colordx/core/plugins/prophoto';

extend([prophoto]);

inGamutProphoto('oklch(0.5 0.4 180)');       // false — outside even ProPhoto
Colordx.toGamutProphoto('oklch(0.5 0.4 180)'); // → Colordx at the ProPhoto boundary

oklchToProphotoChannels(0.5, 0.2, 240); // [r, g, b] gamma-encoded ProPhoto, unclamped
```

Object parsing is also supported using the `colorSpace` discriminant:

```ts
colordx({ r: 0.70225, g: 0.27572, b: 0.10355, alpha: 1, colorSpace: 'prophoto-rgb' }).toHex();
```

## srgb-linear plugin

Adds the CSS Color 4 `srgb-linear` space: sRGB with the transfer curve removed. Same primaries and gamut as sRGB, so `inGamutSrgb()` and `Colordx.toGamutSrgb()` already apply. Values outside `[0, 1]` are kept as-is and only clip on sRGB output.

```ts
import srgbLinear from '@colordx/core/plugins/srgb-linear';

extend([srgbLinear]);

colordx('#3b82f6').toSrgbLinear(); // { r: 0.04374, g: 0.22323, b: 0.92158, alpha: 1, colorSpace: 'srgb-linear' }
colordx('#3b82f6').toSrgbLinearString(); // 'color(srgb-linear 0.04374 0.22323 0.92158)'
colordx('#3b82f6').toSrgbLinearString(4); // 'color(srgb-linear 0.0437 0.2232 0.9216)'

// Parse srgb-linear strings (alpha optional)
colordx('color(srgb-linear 1 0 0)').toHex(); // '#ff0000'
colordx('color(srgb-linear 100% none 0 / 0.5)').toHex(); // '#ff000080'

// Out-of-gamut values survive until sRGB output
colordx('oklch(0.7 0.3 150)').toSrgbLinearString(); // 'color(srgb-linear -0.1728 0.59844 -0.00771)'
inGamutSrgb('color(srgb-linear 1.2 0 0)'); // false
```

Object parsing is also supported using the `colorSpace` discriminant:

```ts
colordx({ r: 0.5, g: 0, b: 0, colorSpace: 'srgb-linear' }).toHex(); // '#bc0000'
```

For per-pixel work use the core channel helpers instead: `rgbToLinear()` and `oklchToLinear()` return the same linear channels without a `Colordx` instance, and `linearToRgbChannels()` encodes them back.

## a11y plugin

WCAG 2.x contrast:

```ts
import a11y from '@colordx/core/plugins/a11y';

extend([a11y]);

colordx('#000').isReadable('#fff'); // true  — AA normal (ratio >= 4.5)
colordx('#000').isReadable('#fff', { level: 'AAA' }); // true  — AAA normal (ratio >= 7)
colordx('#000').isReadable('#fff', { size: 'large' }); // true  — AA large (ratio >= 3)
colordx('#000').readableScore('#fff'); // 'AAA'
colordx('#e60000').readableScore('#ffff47'); // 'AA'
colordx('#949494').readableScore('#fff'); // 'AA large'
colordx('#aaa').readableScore('#fff'); // 'fail'
colordx('#777').minReadable('#fff'); // fixContrast at 4.5, or the input if nothing passes
```

`level` and `size` are read in any case (`'aaa'`, `'Large'`), and `'small'` means normal size, as in tinycolor2. An unknown value or option key throws instead of falling back to AA or normal size. `isReadableApca`, `apcaContrast` and `fixContrast` check their options the same way.

`fixContrast` finds the nearest color that passes a gate. It keeps hue, moves OKLCH lightness, lets the gamut map reduce chroma only when it must, and returns `null` when no color with that hue passes. A darker fg stays darker (APCA sign is kept) unless nothing on that side passes.

```ts
colordx('#3b82f6').fixContrast('#fff'); // #2c72e5 — WCAG 4.5 by default
colordx('#3b82f6').fixContrast('#fff', { apca: 75 }); // APCA only, |Lc| >= 75
colordx('#3b82f6').fixContrast('#fff', { wcag: 4.5, apca: 75 }); // #2168da — both
colordx('#999').fixContrast('#777', { wcag: 7 }); // null — no grey reaches 7:1 on #777
colordx('oklch(0.9 0.3 145)').fixContrast('#fff', { space: 'p3' }); // fix stays inside Display-P3
```

`contrast()` rounds **down** to 2 decimals, as WCAG asks and colord does, so a ratio is never shown above its true value: a true 4.496:1 shows 4.49 and fails AA, and `contrast() >= 4.5` agrees with `isReadable()`. `apcaContrast()` rounds to 1 decimal. Every `isReadable*` / `readableScore` gate uses the unrounded value. Pass a precision, as a number or `{ precision }` (also accepted by `luminance()` and `delta()`), to see more digits:

```ts
colordx('#d200d2').contrast('#fff'); // 4.49
colordx('#d200d2').contrast('#fff', 4); // 4.4958
colordx('#d200d2').isReadable('#fff'); // false
```

A translucent fg is composited over the bg first. The bg's own alpha is not read, because contrast is undefined without knowing what is behind it: a translucent bg is measured as if it were opaque. To check a stack (fg over a translucent surface over the page), flatten it bottom up with `over()`:

```ts
const surface = colordx('rgba(255, 255, 255, 0.2)').over('#000');
colordx('rgba(255, 255, 255, 0.6)').over(surface).contrast('#000');

colordx('#000').contrast('rgba(255, 255, 255, 0.1)'); // 21 — the bg's alpha is ignored
colordx('#000').contrast(colordx('rgba(255, 255, 255, 0.1)').over('#000')); // 1.2 — flattened first
```

Colors outside sRGB are gamut-mapped (not clipped) before the check. WCAG always runs on the sRGB-mapped color; APCA can run on the Display-P3-mapped color with its own coefficients via `{ space: 'p3' }`.

APCA (Accessible Perceptual Contrast Algorithm) — the projected replacement for WCAG 2.x in WCAG 3.0:

```ts
// Returns a signed Lc value: positive = dark text on light bg, negative = light text on dark bg
colordx('#000').apcaContrast('#fff'); //  106.0
colordx('#fff').apcaContrast('#000'); // -107.9
colordx('#202122').apcaContrast('#cf674a'); //  37.2  ← dark text on orange
colordx('#ffffff').apcaContrast('#cf674a'); // -69.5  ← white text on orange

// Checks readability using |Lc| thresholds: >= 75 for normal text, >= 60 for large text/headings
colordx('#000').isReadableApca('#fff'); // true
colordx('#777').isReadableApca('#fff'); // false
colordx('#777').isReadableApca('#fff', { size: 'large' }); // true

// Options: precision (default 1) and space ('srgb' | 'p3', default 'srgb')
colordx('#9900ff').apcaContrast('#fff', { precision: 3 }); // 74.956, or apcaContrast('#fff', 3)
colordx('oklch(0.8 0.3 145)').apcaContrast('#000', { space: 'p3' }); // -73.3 (P3-mapped), vs -74.8 in sRGB
colordx('#777').isReadableApca('#fff', { space: 'p3' }); // false
```

APCA is better suited than WCAG 2.x for dark color pairs and more accurately reflects human perception. See [Introduction to APCA](https://git.apcacontrast.com/documentation/APCAeasyIntro) for background.

## cvd plugin

Simulates colour vision deficiency. Machado 2009 for protanopia and deuteranopia, the same matrices Chrome and Firefox DevTools use; Brettel 1997 for tritanopia, where Machado is weak; relative luminance for achromatopsia. Runs on linear sRGB; wide-gamut input is gamut-mapped first. Full-severity values are checked against DaltonLens in the test suite.

```ts
import cvd from '@colordx/core/plugins/cvd';

extend([cvd]);

colordx('#ff0000').simulate('protanopia'); // #6d5f00
colordx('#ff0000').simulate('deuteranopia'); // #a39000
colordx('#0000ff').simulate('tritanopia'); // #006087
colordx('#ff0000').simulate('achromatopsia'); // #7f7f7f — no colour vision, luminance only

// A second argument sets the severity, 0 (unchanged) to 1 (the default): 0.5 is protanomaly, not protanopia
colordx('#ff0000').simulate('protanopia', 0.5); // #b45600
colordx('#ff0000').simulate('deuteranopia', 0.5); // #c37600
colordx('#0000ff').simulate('tritanopia', 0.5); // #0044ce

// Do two status colours collapse? Compare ΔE2000 before and after (lab plugin).
const [a, b] = [colordx('#ef4444'), colordx('#10b981')];
a.delta(b, 5); // 0.71465 — clearly distinct
a.simulate('deuteranopia').delta(b.simulate('deuteranopia'), 5); // ~0.14 — nearly the same colour
```

For protanopia and deuteranopia a partial severity uses Machado's own matrices, published in steps of 0.1 and interpolated between; for tritanopia and achromatopsia it blends the colour with its full simulation in linear light. An unknown type throws a `RangeError` naming it.

## mix plugin

Color mixing in sRGB, linear sRGB, Oklab, OKLCH, Lab and LCH, plus the tint, shade, tone and palette scales and a many-color `average()`.

```ts
import mix from '@colordx/core/plugins/mix';

extend([mix]);

colordx('#ff0000').tints(5); // [#ff0000, #ff4040, #ff8080, #ffbfbf, #ffffff]
colordx('#ff0000').shades(3); // [#ff0000, #800000, #000000]
colordx('#ff0000').tones(3);  // [#ff0000, #c04040, #808080]

// palette: N evenly-spaced stops toward any target (default: white)
colordx('#ff0000').palette(3, '#0000ff'); // [#ff0000, #800080, #0000ff]
// A fractional count is floored; 0, a negative count or NaN give []; Infinity throws a RangeError.
```

`mix()` interpolates in **sRGB**, matching CSS `color-mix(in srgb, ...)` and how browsers composite layers. Like `color-mix()`, it keeps the exact result rather than rounding it to bytes, and a wide-gamut input stays wide-gamut. Use `mixOklab()` for perceptually uniform blending, `mixOklch()` to blend along the hue circle and keep chroma, or `mixLab()` (lab plugin) for CIE Lab. All four premultiply by alpha as `color-mix()` does, so a transparent color contributes no hue: `colordx('rgba(255,0,0,0)').mix('#0000ff').toRgbString()` is `'rgb(0 0 255 / 0.5)'`.

```ts
colordx('#000000').mix('#ffffff').toHex();       // '#808080' — sRGB (CSS spec)
colordx('#000000').mixOklab('#ffffff').toHex();  // '#636363' — Oklab (perceptually uniform)
colordx('#ff0000').mixOklab('#0000ff').toHex();  // '#8c53a2' — the straight line through Oklab loses chroma
colordx('#ff0000').mixOklch('#0000ff').mapSrgb().toHex(); // '#b700be' — the arc through OKLCH keeps it

import lab from '@colordx/core/plugins/lab';
extend([lab]);
colordx('#000000').mixLab('#ffffff').toHex();    // '#777777' — CIE Lab
```

`mixOklch()` matches CSS `color-mix(in oklch, …)`. Its hue takes the shorter arc by default; pass `{ hue }` for one of the other CSS hue interpolation methods. An achromatic color has no hue of its own and takes the other color's. The result is not clipped, so it can leave sRGB even when both inputs are inside it:

```ts
colordx('#ff0000').mixOklch('#0000ff').toOklchString(3); // 'oklch(0.54 0.285 326.643)'
colordx('#ff0000').mixOklch('#0000ff', 0.5, { hue: 'longer' }).toOklchString(3); // 'oklch(0.54 0.285 146.643)'
colordx('#ff0000').mixOklch('#0000ff', 0.5, { hue: 'increasing' }); // hue only ever goes up
colordx('#ff0000').mixOklch('#0000ff', 0.5, { hue: 'decreasing' }); // hue only ever goes down
colordx('#808080').mixOklch('#0000ff').toOklchString(3); // 'oklch(0.526 0.157 264.052)' — grey takes blue's hue
```

### Choosing the space

`mix()` takes the space as a third argument, either a name or `{ space, hue }`. Spaces: `'srgb'` (default, `'rgb'` is an alias as in colord), `'srgb-linear'`, `'oklab'`, `'oklch'`, `'lab'` and `'lch'`. `lab` and `lch` need their plugins. `mixOklab()`, `mixOklch()` and `mixLab()` are shorthands for the same call.

```ts
colordx('#ff0000').mix('#0000ff', 0.5, 'oklab').toHex();                     // '#8c53a2'
colordx('#ff0000').mix('#0000ff', 0.5, { space: 'oklch', hue: 'longer' });  // same as mixOklch(…, { hue: 'longer' })
colordx('#000000').mix('#ffffff', 0.5, 'lab').toHex();                       // '#777777', needs extend([lab])
```

`tints()`, `shades()` and `tones()` take the same option as their second argument, `palette()` as its third. Without it they blend in sRGB.

```ts
colordx('#3498db').tints(5, 'oklch');
colordx('#3498db').palette(5, '#e74c3c', { space: 'oklch', hue: 'longer' });
```

The option is checked, never ignored: an unknown space, an unknown option key, a hue method on a rectangular space or a space whose plugin isn't loaded all throw.

### average

`average()` is a named export of the plugin. It mixes any number of colors in one space, with optional weights, premultiplying by alpha like `color-mix()`. In OKLCH and LCH the hue is a circular mean over the chromatic colors, so greys don't pull it and red with blue averages to magenta, not green.

```ts
import { average } from '@colordx/core/plugins/mix';

average(['#ff0000', '#0000ff']).toHex();                                 // '#800080'
average(['#ff0000', '#00ff00', '#0000ff'], { space: 'oklab' }).toHex();  // '#869290'
average(['#ff0000', '#0000ff'], { space: 'oklch', weights: [1, 3] });
```

Weights must be non-negative finite numbers, one per color, not all zero.

## harmonies plugin

Color harmony generation using hue rotation, in HSL by default. Every harmony includes a 0° entry, which is the input color itself — returned unchanged, so a wide-gamut input survives in its own harmony set.

```ts
import harmonies from '@colordx/core/plugins/harmonies';

extend([harmonies]);

colordx('#ff0000').harmonies();                              // complementary (default) — 2 colors
colordx('#ff0000').harmonies('complementary');               // [0°, 180°] — 2 colors
colordx('#ff0000').harmonies('analogous');                   // [−30°, 0°, 30°] — 3 colors
colordx('#ff0000').harmonies('split-complementary');         // [0°, 150°, 210°] — 3 colors
colordx('#ff0000').harmonies('triadic');                     // [0°, 120°, 240°] — 3 colors
colordx('#ff0000').harmonies('tetradic');                    // [0°, 90°, 180°, 270°] — 4 colors (square)
colordx('#ff0000').harmonies('rectangle');                   // [0°, 60°, 180°, 240°] — 4 colors
colordx('#ff0000').harmonies('double-split-complementary');  // [−30°, 0°, 30°, 150°, 210°] — 5 colors
```

An unknown type throws a `RangeError` naming it.

Harmonies rotate the HSL hue by default. Pass `'oklch'` or `{ space: 'oklch' }` to rotate in OKLCH, which gives every member the lightness and chroma of the base color. The members can leave sRGB, so map them when you need hex:

```ts
colordx('#ff0000').harmonies('triadic').map((c) => c.toHex()); // ['#ff0000', '#00ff00', '#0000ff']
colordx('#ff0000').harmonies('triadic', { space: 'oklch' }).map((c) => c.mapSrgb().toHex()); // ['#ff0000', '#00a836', '#5577ff']
```

## names plugin

CSS named color support (all 148 names from the CSS spec). Names parse case-insensitively. `toName()` returns `undefined` for colors with no CSS name, the first spelling when two names share a color (`aqua`, not `cyan`), and `'transparent'` for fully transparent black.

```ts
import names from '@colordx/core/plugins/names';

extend([names]);

colordx('red').toHex(); // '#ff0000'
colordx('rebeccapurple').toHex(); // '#663399'
colordx('#ff0000').toName(); // 'red'
colordx('#c06060').toName(); // undefined — no CSS name for this color
colordx('#c06060').toName({ closest: true }); // 'indianred' — nearest named color in OKLab, like nearest()
colordx('rgba(255, 0, 0, 0.5)').toName(); // undefined — a translucent color has no name
colordx('rgba(255, 0, 0, 0.5)').toName({ closest: true }); // 'red' — closest compares the color and ignores alpha
```

## minify plugin

Returns the shortest valid CSS representation of a color. By default tries hex, RGB, and HSL and picks the shortest.

A color outside sRGB (a wide-gamut `oklch()`, `oklab()`, `lab()`, `lch()` or `color()` input) has no hex, RGB, HSL or name form — each would clip it, while a wide-gamut display renders the original — so it minifies to its `oklch()` string instead, with leading zeros dropped: `oklch(0.5 0.2 240)` → `'oklch(.5 .2 240)'`.

```ts
import minify from '@colordx/core/plugins/minify';

extend([minify]);

colordx('#ff0000').minify(); // '#f00'
colordx('#ffffff').minify(); // '#fff'
colordx('#ff0000').minify({ name: true }); // 'red'  — requires names plugin
colordx({ r: 0, g: 0, b: 0, alpha: 0 }).minify({ transparent: true }); // 'transparent'
colordx({ r: 255, g: 0, b: 0, alpha: 0.5 }).minify({ alphaHex: true }); // '#ff000080'

// `none` is read as 0. keepNone returns such a color as written, for CSS where it mixes:
colordx('rgb(none 0 0)').minify(); // '#000'
colordx('rgb(none 0 0)').minify({ keepNone: true }); // 'rgb(none 0 0)'

// Disable specific formats to exclude them from candidates:
colordx('#ff0000').minify({ hsl: false }); // skips HSL, picks from hex/RGB (a preference: see the half-byte note below)
```

<details>
<summary>Rounding and wide-gamut edge cases</summary>

The `minify()` plugin preserves full HSL precision when building candidates, so minification is lossless — it only picks HSL when the string is genuinely shorter than hex/rgb. One exception: a color with a channel on an *inexact* half byte (`hsl(220, 80%, 50%)` has a green of 93.50000000000013) stays `hsl()` as written, even with `hsl: false`, because engines round such a channel either way — Chrome paints that color as `rgb(26 93 230)`, exact rounding gives `rgb(26 94 230)` — and hex, `rgb()` or a name would commit to one side. When no `hsl()` reproduces the channels exactly (most `hwb()` sources), they are printed as fractional legacy `rgb()` instead, the tie left for the engine. An exact tie (`rgb(50% 50% 50%)`, `hsl(270 100% 50%)`) comes from exact arithmetic, rounds up in every engine per WPT, and minifies to bytes as usual. Colors outside sRGB are never clipped to hex; they stay `oklch()`, or `color(srgb …)` when brighter than white or darker than black, since `oklch()` clamps its lightness at parse time. With every format option turned off, a visible alpha that hex would round to `00` falls back to `rgba()`.

</details>
