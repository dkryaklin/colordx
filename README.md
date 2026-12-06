<p align="center">
  <img src="assets/logo.svg" width="96" height="96" alt="colordx" />
</p>

# colordx

Color tools built on OKLCH: a library, and the site that shows it.

| You want | Folder | Install |
|---|---|---|
| A color library in your code | [`packages/core`](packages/core) | `npm i @colordx/core` |
| To try it in the browser | [`apps/playground`](apps/playground) | [colordx.dev](https://colordx.dev) |

The full library docs are in [packages/core/README.md](packages/core/README.md).

## Repo layout

```
packages/   published to npm
apps/       sites, not published
```

## Working on it

```bash
pnpm install
pnpm test              # every package
pnpm build             # every package, dependencies first
pnpm dev:playground    # builds core, then runs the site against it
```
