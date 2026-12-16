# @colordx/cli

[![npm version](https://img.shields.io/npm/v/@colordx/cli?labelColor=764be5&color=ffc200)](https://www.npmjs.com/package/@colordx/cli)
[![MIT license](https://img.shields.io/badge/license-MIT-ffc200?labelColor=764be5)](https://github.com/dkryaklin/colordx/blob/main/packages/cli/LICENSE)

[**@colordx/core**](https://github.com/dkryaklin/colordx) on the command line. One command per method: convert between color spaces, adjust, mix, map gamuts, measure contrast, generate palettes.

## Install

Run it once with `npx`, or install it and call `colordx`:

```bash
npx @colordx/cli convert '#3b82f6' --to oklch
npm install -g @colordx/cli
```

Node 18 or later.

## Quick start

```bash
colordx convert '#3b82f6' --to oklch            # oklch(0.62308 0.18801 259.81453)
colordx lighten '#3b82f6' 0.1                   # #6ca1f8
colordx mix '#f00' '#00f' --in oklab            # #8c53a2
colordx contrast '#777' '#fff'                  # 4.47
colordx fix-contrast '#777' '#fff'              # #767676
colordx to-gamut 'oklch(0.7 0.3 150)' p3 --to p3   # color(display-p3 0 0.7814 0.2008)
colordx shades '#3b82f6' 3
```

A color is one argument, so quote it. Any string `@colordx/core` parses works: hex, `rgb()`, `hsl()`, `oklch()`, `lab()`, `color(display-p3 ...)`, a CSS name.

## Output

A command prints one value per line.

- **A color** prints as hex. A color outside sRGB prints as `oklch()`, so nothing is clipped on the way out. `--to <format>` picks the format.
- **A list** prints one color per line.
- **A number** prints as core returns it. `--precision <n>` sets the decimals, on numbers and on color channels.
- **Yes or no** prints `true` or `false` and exits 0 or 1, so it works in `if` and `&&`.

`--json` prints JSON instead: the color object for `--to`, an array for a list.

```bash
colordx convert '#3b82f6' --to oklch --json     # {"l":0.62308,"c":0.18801,"h":259.81453,"alpha":1}
colordx chroma '#3b82f6' 0.35                   # oklch(0.62308 0.35 259.81453)
colordx readable '#777' '#fff'                  # false
```

Formats: `hex`, `hex8`, `number`, `number32`, `rgb`, `hsl`, `hsv`, `hwb`, `cmyk`, `lab`, `lch`, `oklab`, `oklch`, `okhsl`, `okhsv`, `p3`, `rec2020`, `a98`, `prophoto`, `srgb-linear`, `xyz`, `xyz-d65`.

Exit codes: 0 on success, 1 when the answer is no or there is nothing to print, 2 on bad input.

## Pipes

Give `-` in place of the color to read one color per line from stdin. Every line gets the same command.

```bash
colordx lighten '#3b82f6' 0.1 | colordx rotate - 30 | colordx convert - --to hsl   # hsl(247.29 90.91% 69.8%)
cat colors.txt | colordx to-gamut - p3 --to p3
```

## Commands

`colordx --help` lists them. `colordx <command> --help` shows the options of one.

### Convert and inspect

| Command | Prints |
| --- | --- |
| `convert <color> --to <format>` | the color in that format |
| `info <color>` | hex, rgb, hsl, oklch, alpha, luminance, brightness, gamut and the nearest name |
| `format <text>` | the format a string is written in, such as `hex` or `oklch` |
| `valid <text>` | whether a string parses as a color |
| `name <color> [--closest]` | the CSS color name |
| `luminance <color>` | WCAG relative luminance, 0 to 1 |
| `brightness <color>` | perceived brightness, 0 to 1 |
| `dark <color>`, `light <color>` | whether brightness is below 0.5, or not |

### Adjust

| Command | Does |
| --- | --- |
| `lighten <color> [amount]`, `darken` | moves HSL lightness. `--relative` scales it, `--space oklch` moves OKLCH lightness |
| `saturate <color> [amount]`, `desaturate` | moves HSL saturation, or OKLCH chroma with `--space oklch` |
| `rotate <color> [degrees]` | shifts the hue, in HSL or with `--space oklch` |
| `grayscale <color>` | drops the saturation, or the chroma with `--space oklch` |
| `invert <color>` | inverts each RGB channel |
| `alpha <color> [value]` | reads the alpha, or sets it |
| `hue <color> [value]` | reads the HSL hue, or sets it |
| `lightness <color> [value]`, `chroma` | reads the OKLCH channel, or sets it |

```bash
colordx rotate '#f00' -30                       # #ff0080
colordx alpha '#3b82f6' 0.5                     # #3b82f680
colordx lightness '#3b82f6'                     # 0.62308
```

### Combine and generate

| Command | Prints |
| --- | --- |
| `mix <color> <other> [ratio]` | the mix. `--in srgb\|srgb-linear\|oklab\|oklch\|lab\|lch`, and `--hue shorter\|longer\|increasing\|decreasing` with oklch or lch |
| `average <color> <others...>` | the average of all the colors. `--in` as for `mix`, `--weights 1,2,…` with one weight per color |
| `over <color> <background>` | a translucent color composited over a background |
| `tints <color> [count]`, `shades`, `tones` | steps to white, black or gray, with `--in` and `--hue` as for `mix` |
| `palette <color> <count> [target]` | steps to a target color, with `--in` and `--hue` |
| `harmonies <color> [type]` | `complementary`, `analogous`, `triadic`, `tetradic`, `split-complementary`, `double-split-complementary` or `rectangle`, in HSL or with `--space oklch` |
| `random` | a random opaque color |

```bash
colordx over 'rgb(0 0 0 / 0.5)' '#fff'          # #808080
colordx harmonies '#3b82f6' triadic --to oklch --precision 2
```

### Gamut

| Command | Prints |
| --- | --- |
| `to-gamut <color> [gamut]` | the color mapped into `srgb`, `p3`, `rec2020`, `a98` or `prophoto` with CSS Color 4 gamut mapping |
| `in-gamut <color> [gamut]` | whether the color is inside it |
| `clamp <color>` | the channels clipped into sRGB, as browsers render |

```bash
colordx to-gamut 'oklch(0.7 0.3 150)'           # #00c248
colordx clamp 'oklch(0.7 0.3 150)'              # #00cb00
colordx in-gamut 'oklch(0.7 0.3 150)' p3        # false
```

### Compare and accessibility

| Command | Prints |
| --- | --- |
| `contrast <color> <background>` | the WCAG 2 ratio, or the APCA Lc with `--apca` (`--space p3` for wide gamut) |
| `delta <color> <other>` | CIEDE2000 difference, 0 to 1 |
| `equal <color> <other>` | whether both are the same RGBA |
| `nearest <color> <candidates...>` | the candidate closest in OKLab |
| `readable <color> <background>` | whether text passes. `--level AA\|AAA`, `--size normal\|large`, or `--apca` |
| `score <color> <background>` | `AAA`, `AA`, `AA large` or `fail` |
| `min-readable <color> <background>` | the nearest color with the hue that reaches 4.5:1 |
| `fix-contrast <color> <background>` | the nearest color with the hue that reaches `--wcag <ratio>` and `--lc <n>` |
| `simulate <color> <type> [severity]` | the color under `protanopia`, `deuteranopia`, `tritanopia` or `achromatopsia` |

```bash
colordx contrast '#777' '#fff' --apca           # 71.1
colordx score '#777' '#fff'                     # AA large
colordx fix-contrast '#777' '#fff' --wcag 7     # #595959
colordx simulate '#f00' protanopia              # #6d5f00
colordx nearest '#f10' red green blue           # red
```

A contrast check reads a translucent background as opaque. Flatten it first with `over`.

### Output

| Command | Prints |
| --- | --- |
| `minify <color>` | the shortest CSS string. `--name`, `--alpha-hex` and `--transparent` allow more forms, `--no-hex`, `--no-rgb` and `--no-hsl` forbid one |

```bash
colordx minify 'rgb(255 0 0)'                   # #f00
colordx minify 'rgb(255 0 0)' --name            # red
```

## Not in the CLI

The channel functions (`oklchToRgbChannels` and the rest), the functional API and the tinycolor2 shim are for JavaScript hot loops and migration. Use [`@colordx/core`](https://github.com/dkryaklin/colordx/tree/main/packages/core) for those.

## License

MIT
