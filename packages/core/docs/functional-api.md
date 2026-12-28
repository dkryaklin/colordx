[@colordx/core](../README.md) › Functional API

# Functional API

`@colordx/core/fn` exports the parsers, converters, gamut mapping and color difference behind `colordx()` as plain functions. Nothing is shared with the `Colordx` class, so a bundle only carries what it imports — parsing a hex string and printing it back is about 0.7 KB gzipped.

```ts
import { parse, parseHex, rgbToHex, rgbToOklch } from '@colordx/core/fn';

parse('oklch(0.6279 0.2577 29.23)'); // { r, g, b, alpha } or null — every format colordx() accepts, plugins included
parseHex('#ff0000');                 // { r: 255, g: 0, b: 0, alpha: 1 }
rgbToHex({ r: 255, g: 0, b: 0, alpha: 0.5 }); // '#ff000080'
rgbToOklch(parseHex('#ff0000')!);    // { l: 0.6279…, c: 0.2576…, h: 29.23…, alpha: 1 } — unrounded
```

`RgbColor` here is the library's storage form: `r`, `g`, `b` on the 0–255 scale, unrounded and unclamped, so a wide-gamut color keeps its out-of-range channels.

To accept only some formats, compose the single-format parsers instead of calling `parse()`. Order them by how often each format shows up, and keep `parseNameString` last: every other parser rejects a foreign input on its first character or key, while a name lookup that misses has to trim and lowercase the string before it can say no.

```ts
import { parseHex, parseHsvObject, parseNameString, parseRgbObject } from '@colordx/core/fn';

const parsers = [parseHex, parseRgbObject, parseHsvObject, parseNameString];
const parseColor = (input: unknown) => {
  for (const p of parsers) {
    const rgb = p(input);
    if (rgb) return rgb;
  }
  return null;
};
```

Available: `parse`, `parseToOklab`, `parseHex`, `parseRgbString`, `parseRgbObject`, `parseSrgbColorString`, `parseHslString`, `parseHslObject`, `parseHsvString`, `parseHsvObject`, `parseHwbString`, `parseHwbObject`, `parseOklabString`, `parseOklabObject`, `parseOklchString`, `parseOklchObject`, `parseNameString`, `NAMES`, `deltaE2000`, `rgbToHex`, `rgbToHex8`, `rgbToHsl` / `hslToRgb`, `rgbToHsv` / `hsvToRgb`, `rgbToHwb` / `hwbToRgb`, `rgbToOklab` / `oklabToRgb`, `rgbToOklch` / `oklchToRgb`, `rgbToOkhsl` / `okhslToRgb`, `rgbToOkhsv` / `okhsvToRgb`, `parseOkhslString`, `parseOkhslObject`, `parseOkhsvString`, `parseOkhsvObject`, and the parsers and converters behind the color-space plugins, no `extend` needed: `parseLabString`, `parseLabObject`, `parseLchString`, `parseLchObject`, `parseXyzD50String`, `parseXyzD50Object`, `parseXyzD65String`, `parseXyzD65Object`, `parseCmykString`, `parseCmykObject`, `parseSrgbLinearString`, `parseSrgbLinearObject`, `parseP3String`, `parseP3Object`, `parseA98String`, `parseA98Object`, `parseProphotoString`, `parseProphotoObject`, `parseRec2020String`, `parseRec2020Object`, `rgbToLab` / `labToRgb`, `rgbToLch` / `lchToRgb`, `rgbToXyzD50` / `xyzD50ToRgb`, `rgbToXyzD65` / `xyzD65ToRgb`, `rgbToCmyk` / `cmykToRgb`, `rgbToSrgbLinear` / `srgbLinearToRgb`, `rgbToP3` / `p3ToRgb`, `rgbToA98` / `a98ToRgb`, `rgbToProphoto` / `prophotoToRgb`, `rgbToRec2020` / `rec2020ToRgb`. The [gamut functions](#gamut) are below.

The converters for Lab, LCH, XYZ, linear sRGB, P3, A98, ProPhoto and Rec.2020 don't round, and they keep out-of-gamut channels. CMYK doesn't round either, but it only describes sRGB, so `rgbToCmyk` and `cmykToRgb` clamp to it.

## Gamut

Each gamut has a check and a mapping for `RgbColor`, `OklabColor` and `OklchColor`. For P3:

| Takes | Does it fit? | Make it fit |
| --- | --- | --- |
| `RgbColor` | `rgbInGamutP3` | `rgbToGamutP3` |
| `OklabColor` | `oklabInGamutP3` | `oklabToGamutP3` |
| `OklchColor` | `oklchInGamutP3` | `oklchToGamutP3` |

The others end in `Srgb`, `Rec2020`, `A98` and `Prophoto`. Mapping lowers the chroma, which keeps lightness and hue closer than clamping does, and returns an `RgbColor`. One mapped into a gamut wider than sRGB can keep channels outside 0–255:

```ts
const green = { l: 0.7, c: 0.35, h: 150, alpha: 1 };

oklchInGamutP3(green);             // false
rgbToHex(oklchToGamutSrgb(green)); // '#00c248', for an sRGB screen
rgbToP3(oklchToGamutP3(green));    // r, g and b from 0 to 1, give or take a floating-point error
```

`parseToOklab` reads every format `parse` does, as OKLab. It keeps alpha as that format's parser reads it, while `parse` rounds it to 3 decimals. `oklch()` and `oklab()` skip RGB on the way, so use it to map those:

```ts
const oklab = parseToOklab('oklch(0.7 0.35 150)')!;
rgbToHex(oklabToGamutSrgb(oklab)); // '#00c248'
```

`rgbToGamutSrgb(parse(input)!)` is exact and usually faster for the other formats, but slower for those two when the color needs mapping. It also loses an absurd chroma like `oklch(0.9 1000 90)`, because the channels of an `RgbColor` stop at ±1,000,000.

Don't convert with `oklchToRgb` or `oklabToRgb` first: they clamp to sRGB, which turns this green from hue 150 to 142. The ones for Lab, P3 and the other wide-gamut spaces don't, so `rgbToGamutP3(labToRgb(lab))` is fine.

These functions read numbers as they are, so `rgbInGamutSrgb({ r: 300, g: 0, b: 0, alpha: 1 })` is `false`. `inGamutSrgb` and `Colordx.toGamutSrgb` parse the object first, which clamps it to sRGB.

## Color difference

`deltaE2000` is the CIEDE2000 difference behind [`delta()`](plugins.md#lab-plugin), unrounded and on the formula's own scale, where black to white is 100 rather than 1. The weights and the white point are options. The white point defaults to D65, as in `delta()`, while `rgbToLab` is D50, as in CSS `lab()`:

```ts
const a = parseHex('#ff0000')!;
const b = parseHex('#00ff00')!;

deltaE2000(a, b);                   // 86.6…: kL, kC and kH are 1, white is 'd65'
deltaE2000(a, b, { kL: 2 });        // textiles
deltaE2000(a, b, { white: 'd50' }); // print, or matching the values from rgbToLab()
```
