[@colordx/core](../README.md) › Functional API

# Functional API

`@colordx/core/fn` exports the parsers and converters behind `colordx()` as plain functions. Nothing is shared with the `Colordx` class, so a bundle only carries what it imports — parsing a hex string and printing it back is about 0.7 KB gzipped.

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

Available: `parse`, `parseHex`, `parseRgbString`, `parseRgbObject`, `parseSrgbColorString`, `parseHslString`, `parseHslObject`, `parseHsvString`, `parseHsvObject`, `parseHwbString`, `parseHwbObject`, `parseOklabString`, `parseOklabObject`, `parseOklchString`, `parseOklchObject`, `parseNameString`, `NAMES`, `inGamutSrgb`, `inGamutP3`, `inGamutRec2020`, `inGamutA98`, `inGamutProphoto`, `toGamutSrgb`, `toGamutP3`, `toGamutRec2020`, `toGamutA98`, `toGamutProphoto`, `deltaE2000`, `rgbToHex`, `rgbToHex8`, `rgbToHsl` / `hslToRgb`, `rgbToHsv` / `hsvToRgb`, `rgbToHwb` / `hwbToRgb`, `rgbToOklab` / `oklabToRgb`, `rgbToOklch` / `oklchToRgb`, `rgbToOkhsl` / `okhslToRgb`, `rgbToOkhsv` / `okhsvToRgb`, `parseOkhslString`, `parseOkhslObject`, `parseOkhsvString`, `parseOkhsvObject`, and the parsers and converters behind the color-space plugins, no `extend` needed: `parseLabString`, `parseLabObject`, `parseLchString`, `parseLchObject`, `parseXyzD50String`, `parseXyzObject`, `parseXyzD65String`, `parseXyzD65Object`, `parseCmykString`, `parseCmykObject`, `parseSrgbLinearString`, `parseSrgbLinearObject`, `parseP3String`, `parseP3Object`, `parseA98String`, `parseA98Object`, `parseProphotoString`, `parseProphotoObject`, `parseRec2020String`, `parseRec2020Object`, `rgbToLab` / `labToRgb`, `rgbToLch` / `lchToRgb`, `rgbToXyz` / `xyzToRgb`, `rgbToXyzD65` / `xyzD65ToRgb`, `rgbToCmyk` / `cmykToRgb`, `rgbToSrgbLinear` / `srgbLinearToRgb`, `rgbToP3` / `p3ToRgb`, `rgbToA98` / `a98ToRgb`, `rgbToProphoto` / `prophotoToRgb`, `rgbToRec2020` / `rec2020ToRgb`.

The converters behind the color-space plugins don't round, and they keep out-of-gamut channels. CMYK is the exception: it only describes sRGB, so `rgbToCmyk` and `cmykToRgb` clamp to it.

`toGamutSrgb`, `toGamutP3`, `toGamutRec2020`, `toGamutA98` and `toGamutProphoto` fit a color into that gamut by lowering its chroma, which keeps lightness and hue closer than clamping does. Like every converter here they take and return `RgbColor`, so a color mapped into a gamut wider than sRGB can keep channels outside 0–255:

```ts
rgbToHex(toGamutSrgb(rgb)); // for an sRGB screen
rgbToP3(toGamutP3(rgb));    // for a P3 screen: every channel is 0–1
```

`inGamutSrgb`, `inGamutP3`, `inGamutRec2020`, `inGamutA98` and `inGamutProphoto` say whether an `RgbColor` already fits.

`deltaE2000` is the CIEDE2000 difference behind [`delta()`](plugins.md#lab-plugin), unrounded and on the formula's own scale, where black to white is 100 rather than 1. The weights and the white point are options:

```ts
deltaE2000(a, b);                   // kL, kC and kH are 1, white is 'd65'
deltaE2000(a, b, { kL: 2 });        // textiles
deltaE2000(a, b, { white: 'd50' }); // print, or matching values from CSS lab()
```
