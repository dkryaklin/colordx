---
'@colordx/core': minor
---

Add a `keepNone` option to `minify()`. With it, a color written with a `none` component is returned unchanged instead of having `none` read as 0, so `rgb(none 0 0)` does not become `#000`, which mixes differently in `color-mix()`, gradients and transitions.
