<p align="center">
  <img src="https://raw.githubusercontent.com/dkryaklin/colordx/main/assets/logo.svg" width="128" height="128" alt="colordx" />
</p>

# @colordx/core

[![npm version](https://img.shields.io/npm/v/@colordx/core?labelColor=764be5&color=ffc200)](https://www.npmjs.com/package/@colordx/core)
[![used by cssnano](https://img.shields.io/badge/used_by-cssnano-ffc200?labelColor=764be5)](https://github.com/cssnano/cssnano)
[![used by oklch-picker](https://img.shields.io/badge/used_by-oklch--picker-ffc200?labelColor=764be5)](https://github.com/evilmartians/oklch-picker)
[![bundle size](https://img.shields.io/bundlejs/size/@colordx/core?labelColor=764be5&color=ffc200)](https://bundlejs.com/?q=@colordx/core)
[![npm downloads](https://img.shields.io/npm/dw/@colordx/core?labelColor=764be5&color=ffc200)](https://www.npmjs.com/package/@colordx/core)
[![zero dependencies](https://img.shields.io/badge/dependencies-0-ffc200?labelColor=764be5)](https://github.com/dkryaklin/colordx/blob/main/packages/core/package.json)
[![CI](https://img.shields.io/github/actions/workflow/status/dkryaklin/colordx/ci.yml?branch=main&label=ci&labelColor=764be5&color=ffc200)](https://github.com/dkryaklin/colordx/actions/workflows/ci.yml)

**[Try it on colordx.dev](https://colordx.dev)**

A modern color manipulation library built for the CSS Color 4 era, with first-class support for **OKLCH** and **OKLab**. **9.2 KB gzipped (6.8 KB for `colordx()` alone). 0 Dependencies.**

## Contents

- [Install](#install) · [Quick start](#quick-start)
- [API](https://github.com/dkryaklin/colordx/blob/main/packages/core/docs/api.md): [Parsing](https://github.com/dkryaklin/colordx/blob/main/packages/core/docs/api.md#parsing) · [Conversion](https://github.com/dkryaklin/colordx/blob/main/packages/core/docs/api.md#conversion) · [Precision](https://github.com/dkryaklin/colordx/blob/main/packages/core/docs/api.md#precision) · [Manipulation](https://github.com/dkryaklin/colordx/blob/main/packages/core/docs/api.md#manipulation) · [Getters](https://github.com/dkryaklin/colordx/blob/main/packages/core/docs/api.md#getters) · [Utilities](https://github.com/dkryaklin/colordx/blob/main/packages/core/docs/api.md#utilities)
- [Gamut](https://github.com/dkryaklin/colordx/blob/main/packages/core/docs/gamut.md)
- [Plugins](https://github.com/dkryaklin/colordx/blob/main/packages/core/docs/plugins.md)
- [Channel functions](https://github.com/dkryaklin/colordx/blob/main/packages/core/docs/channel-functions.md) · [Functional API](https://github.com/dkryaklin/colordx/blob/main/packages/core/docs/functional-api.md)
- [Migrating from tinycolor2](https://github.com/dkryaklin/colordx/blob/main/packages/core/docs/migrating-from-tinycolor2.md)
- [Performance](https://github.com/dkryaklin/colordx/blob/main/packages/core/docs/performance.md)
- [Roadmap](#roadmap) · [Ecosystem](#ecosystem)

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

`.toHex()` and `.toRgbString()` clip an out-of-gamut `oklch()` / `oklab()` the way browsers render it. For gamut mapping instead, see [Gamut](https://github.com/dkryaklin/colordx/blob/main/packages/core/docs/gamut.md).

## Roadmap

### CSS Color 4/5 completeness

- **`color-mix()`** — parse and evaluate `color-mix(in oklch, red 30%, blue)` strings, with support for all interpolation spaces and polar hue methods (`shorter`, `longer`, `increasing`, `decreasing`). The math is already here as `mix()`, `mixOklab()`, `mixLab()` and `mixOklch()`; what is missing is the string syntax
- **Relative color syntax** — `oklch(from red l c h)` and channel arithmetic like `oklch(from red l calc(c + 0.1) h)`

## Ecosystem

- [**@colordx/cli**](https://github.com/dkryaklin/colordx/tree/main/packages/cli) — this library on the command line, one command per method: `colordx convert '#3b82f6' --to oklch`, `colordx contrast '#777' '#fff'`, `colordx mix red blue --in oklch`. Colors come from arguments or stdin, so commands chain with pipes.
- [**@colordx/gpu**](https://github.com/dkryaklin/colordx/tree/main/packages/gpu) — colordx's color math on the GPU: conversions and gamut tests as generated GLSL, parity-tested against this library. For per-pixel workloads — picker charts, gamut visualizations, gradients — where you convert millions of colors per frame instead of one at a time.

## License

MIT
