[@colordx/core](../README.md) › Migrating from tinycolor2

# Migrating from tinycolor2

`@colordx/core/tinycolor` is a drop-in replacement for [tinycolor2](https://github.com/bgrins/TinyColor). Swap the import (or the `require`) and keep the code:

```ts
import tinycolor from '@colordx/core/tinycolor'; // was: from 'tinycolor2'

tinycolor('#f00').lighten(20).toHexString();     // '#ff6666'
tinycolor('rgb 255 0 0').toHslString();          // 'hsl(0, 100%, 50%)'
tinycolor.mix('#f00', '#00f', 50).toHexString(); // '#800080'
tinycolor.isReadable('#777', '#fff');            // false
tinycolor('#f00').toColordx().toOklchString();   // 'oklch(0.62796 0.25768 29.23388)'
```

Same API, same input quirks (`f00`, `rgb 255 0 0`, `{ h: 0, s: 1, l: 0.5 }` read as fractions), same output strings, mutable instances (`lighten()` changes the instance and returns it). Types come along: `tinycolor.Instance`, `tinycolor.ColorInput`.

What is different:

- **Precision.** tinycolor2 truncates percentages to two decimals when it re-parses HSL between operations. colordx keeps full precision, so `lighten()`, `darken()`, `saturate()`, `desaturate()`, `spin()` and the harmony helpers can differ from tinycolor2 by 1/255 on a channel. The test suite checks every operation against tinycolor2 within that bound.
- **`toName()`** returns `'rebeccapurple'` for `#663399`; tinycolor2 returns `false` there (a lookup bug).
- **`tinycolor.names`** holds full hex (`ff0000`); tinycolor2 holds shortened hex (`f00`).
- **CSS angle units** on a hue (`hsl(0.5turn 100% 50%)`, `200grad`, `3.14rad`) convert to degrees. tinycolor2 rejects them as invalid.
- **`analogous()` / `monochromatic()`** always terminate. tinycolor2 loops forever on a negative or fractional count ([#280](https://github.com/bgrins/TinyColor/issues/280)); here it is floored, with anything below 1 treated as 1.
- **`.toColordx()`** is new: the immutable `Colordx` underneath, for oklch, gamut mapping and plugins. `tinycolor()` reads a `Colordx` back, as its sRGB clip.
