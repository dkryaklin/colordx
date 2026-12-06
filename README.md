<p align="center">
  <img src="assets/logo.svg" width="96" height="96" alt="colordx" />
</p>

# colordx

Color tools built on OKLCH: a library, its GPU twin, and the site that shows both.

| You want | Folder | Install |
|---|---|---|
| A color library in your code | [`packages/core`](packages/core) | `npm i @colordx/core` |
| The same color math in WebGL shaders | [`packages/gpu`](packages/gpu) | `npm i @colordx/gpu` |
| To try it in the browser | [`apps/playground`](apps/playground) | [colordx.dev](https://colordx.dev) |

Each package's README has its docs or links to them.

## Repo layout

```
packages/   published to npm
apps/       sites, not published
```

## Working on it

```bash
pnpm install
pnpm build:packages    # packages only, dependencies first
pnpm test              # every package (gpu's parity tests need build:packages first)
pnpm build             # packages and the site
pnpm dev:playground    # builds the packages, then runs the site against them
```
