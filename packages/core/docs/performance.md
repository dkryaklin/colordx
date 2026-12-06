[@colordx/core](../README.md) › Performance

# Performance

Apple M5 Pro, Node 24, using [mitata](https://github.com/evanwashere/mitata). Operations per
second — higher is better. Versions: colord 2.10.0, culori 4.0.2, chroma-js 3.2.0, color 5.0.3,
tinycolor2 1.6.0, @texel/color 1.1.11.

| Benchmark | **colordx** | @texel/color | colord | culori | chroma-js | color | tinycolor2 |
|---|---|---|---|---|---|---|---|
| Parse HEX → toHex | **38M** | 8.0M | 7.5M | 7.1M | 3.7M | 1.6M | 2.9M |
| Parse HEX → toHsl | **35M** | — | 29M | 7.7M | 3.8M | 3.4M | 2.8M |
| Parse RGB object → toHex | **50M** | — | 35M | 49M | 5.2M | 1.6M | 5.8M |
| Parse rgb() string → toHex | **12M** | — | 7.4M | 3.1M | 227K | 1.5M | 3.0M |
| Parse hsl() string → toHex | **11M** | — | 4.9M | 3.1M | 219K | 1.4M | 2.0M |
| Parse named color → toHex | **19M** | — | 4.5M | 3.9M | 4.5M | 1.3M | 2.6M |
| Parse HEX → lighten → toHex | **18M** | — | 13M | 5.2M | 1.9M | 1.2M | 1.1M |
| Mix two colors | **19M** | 6.0M | 2.5M | 1.3M | 1.3M | 678K | 1.3M |
| WCAG contrast ratio | **21M** | — | 3.6M | 3.3M | 2.0M | — | 1.5M |
| Parse HEX → toOklch | **14M** | 6.6M | — | 4.7M | 1.3M | 2.6M | — |
| inGamutP3 | **8.9M** | 3.9M | — | 1.5M | — | — | — |
| inGamutRec2020 | **8.7M** | 3.9M | — | 1.5M | — | — | — |
| CIEDE2000 delta | **6.0M** | — | — | 2.0M | 1.3M | — | — |
| OKLCH string → HEX | **6.3M** | 2.8M | — | 1.7M | 191K | — | — |
| Gamut map → sRGB | **1.7M** | — | — | 509K | — | — | — |

In the RGB object row culori gets its own `{ mode, r, g, b }` format, so it skips parsing.

Mean of two runs. Run `pnpm bench` to check.
