<p align="center">
  <img src="https://raw.githubusercontent.com/dkryaklin/colordx/main/assets/logo.svg" width="128" height="128" alt="colordx" />
</p>

# colordx

[![npm version](https://img.shields.io/npm/v/@colordx/core?labelColor=764be5&color=ffc200)](https://www.npmjs.com/package/@colordx/core)
[![used by cssnano](https://img.shields.io/badge/used_by-cssnano-ffc200?labelColor=764be5)](https://github.com/cssnano/cssnano)
[![used by oklch-picker](https://img.shields.io/badge/used_by-oklch--picker-ffc200?labelColor=764be5)](https://github.com/evilmartians/oklch-picker)
[![bundle size](https://img.shields.io/bundlejs/size/@colordx/core?labelColor=764be5&color=ffc200)](https://bundlejs.com/?q=@colordx/core)
[![npm downloads](https://img.shields.io/npm/dw/@colordx/core?labelColor=764be5&color=ffc200)](https://www.npmjs.com/package/@colordx/core)
[![zero dependencies](https://img.shields.io/badge/dependencies-0-ffc200?labelColor=764be5)](https://github.com/dkryaklin/colordx/blob/main/packages/core/package.json)
[![CI](https://img.shields.io/github/actions/workflow/status/dkryaklin/colordx/ci.yml?branch=main&label=ci&labelColor=764be5&color=ffc200)](https://github.com/dkryaklin/colordx/actions/workflows/ci.yml)

**[Try it on colordx.dev](https://colordx.dev)**

A modern color manipulation library built for the CSS Color 4 era, with first-class support for **OKLCH** and **OKLab**. **9.2 KB gzipped (6.8 KB for `colordx()` alone). 0 Dependencies.**

It parses the color strings browsers parse, converts between them, and manipulates colors in OKLCH as readily as in HSL. [cssnano](https://github.com/cssnano/cssnano) minifies colors with it, and [oklch-picker](https://github.com/evilmartians/oklch-picker) is built on it too.

## Why colordx

- **OKLCH is one option away.** `lighten`, `darken`, `saturate`, `desaturate`, `grayscale` and `rotate` take `{ space: 'oklch' }`, where equal steps look equal and a hue rotation keeps perceived lightness. See [Working in OKLCH](packages/core/docs/api.md#working-in-oklch).
- **Checked against the browsers' own tests.** The suite runs [6,113 cases](packages/core/tests/wpt-css-color.test.ts) taken from the web-platform-tests css-color parsing suite, and skips only syntax colordx does not claim to support, such as `calc()`, `currentcolor` and system colors.
- **Gamut is your call.** An out-of-gamut `oklch()` is stored as written and clipped at output the way browsers clip it. `.mapSrgb()` runs CSS Color 4 gamut mapping instead, and plugins add Display-P3, Rec.2020, A98 and ProPhoto. See [Gamut](packages/core/docs/gamut.md).
- **Pay for what you import.** The 9.2 KB core covers hex, RGB, HSL, OKLab and OKLCH. [18 plugins](packages/core/docs/plugins.md) add the rest, from CIE Lab and CMYK to WCAG and APCA contrast, color vision deficiency simulation and CSS minification.
- **A drop-in for tinycolor2.** Change the import to `@colordx/core/tinycolor` and keep the code. Every operation is tested against the real tinycolor2. See [Migrating from tinycolor2](packages/core/docs/migrating-from-tinycolor2.md).
- **Tests that are hard to fool.** Stryker [mutation testing](packages/core/stryker.config.json) covers the conversion and gamut math, a [compatibility suite](packages/core/tests/cssnano-compat.test.ts) mirrors how cssnano calls the library, and every `// value` comment in the docs [is executed](packages/core/tests/doc-examples.test.ts), the quick start below included.

## Packages

| Package | What you get | Install |
|---|---|---|
| [`@colordx/core`](packages/core) | The color library: parse, convert, manipulate, check contrast, map gamuts | `npm i @colordx/core` |
| [`@colordx/gpu`](packages/gpu) | The same color math as generated GLSL, plus a WebGL2 renderer for gamut slices and picker planes. [Parity tests](packages/gpu/test/parity.test.mjs) hold it to core's numbers | `npm i @colordx/gpu` |
| [`@colordx/cli`](packages/cli) | The library on the command line, one command per method: `colordx convert '#3b82f6' --to oklch` | `npx @colordx/cli` |
| [`apps/playground`](apps/playground) | The site where you can try all of it in the browser | [colordx.dev](https://colordx.dev) |

## Install

```bash
npm install @colordx/core
```

## Quick start

```ts
import { colordx } from '@colordx/core';

// Parse any CSS color string or color object, then chain conversions:
colordx('#ff0000').toRgbString();     // 'rgb(255 0 0)'
colordx('#ff0000').toHex();           // '#ff0000'
colordx('#ff0000').toOklch();         // { l: 0.62796, c: 0.25768, h: 29.23388, alpha: 1 }
colordx('#ff0000').toOklchString();   // 'oklch(0.62796 0.25768 29.23388)'

// Works from any input format — hex, rgb(), hsl(), oklch(), oklab(), plain objects:
colordx('oklch(0.5 0.2 240)').toHex();                     // '#0069c7'
colordx({ r: 255, g: 0, b: 0 }).toHslString();             // 'hsl(0 100% 50%)'

// Chain manipulations — each call returns a new immutable Colordx:
colordx('#ff0000').lighten(0.1).saturate(0.2).toHex();
colordx('#3d7a9f').rotate(30).darken(0.1).toRgbString();
```

`.toHex()` and `.toRgbString()` clip an out-of-gamut `oklch()` / `oklab()` the way browsers render it. For gamut mapping instead, see [Gamut](packages/core/docs/gamut.md).

## Performance

| Benchmark | **colordx** | @texel/color | colord | culori | chroma-js | color | tinycolor2 |
|---|---|---|---|---|---|---|---|
| Parse HEX → toHex | **38M** | 8.0M | 7.5M | 7.1M | 3.7M | 1.6M | 2.9M |
| Parse rgb() string → toHex | **12M** | — | 7.4M | 3.1M | 227K | 1.5M | 3.0M |
| Mix two colors | **19M** | 6.0M | 2.5M | 1.3M | 1.3M | 678K | 1.3M |
| WCAG contrast ratio | **21M** | — | 3.6M | 3.3M | 2.0M | — | 1.5M |
| Parse HEX → toOklch | **14M** | 6.6M | — | 4.7M | 1.3M | 2.6M | — |

These are 5 of 15 benchmarks against six other libraries, and colordx is the fastest in every one. All benchmarks, versions and method: [Performance](packages/core/docs/performance.md).

## Docs

**Core**

- [API](packages/core/docs/api.md): [Parsing](packages/core/docs/api.md#parsing) · [Conversion](packages/core/docs/api.md#conversion) · [Precision](packages/core/docs/api.md#precision) · [Manipulation](packages/core/docs/api.md#manipulation) · [Getters](packages/core/docs/api.md#getters) · [Utilities](packages/core/docs/api.md#utilities)
- [Gamut](packages/core/docs/gamut.md): clip, clamp or map into sRGB, Display-P3 and Rec.2020
- [Plugins](packages/core/docs/plugins.md): color spaces, contrast, mixing, harmonies, names, minification
- [Channel functions](packages/core/docs/channel-functions.md) · [Functional API](packages/core/docs/functional-api.md): the same conversions without a `Colordx` instance

**Guides and numbers**

- [Migrating from tinycolor2](packages/core/docs/migrating-from-tinycolor2.md)
- [Performance](packages/core/docs/performance.md)

**GPU**

- [@colordx/gpu](packages/gpu/README.md)

**CLI**

- [@colordx/cli](packages/cli/README.md)

## License

[MIT](LICENSE)
