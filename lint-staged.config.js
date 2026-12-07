// One config at the root: lint-staged runs every task from here, so globs are repo paths.
// ESLint runs inside the package so it picks up that package's flat config and tsconfig.
const quote = (files) => files.map((f) => JSON.stringify(f)).join(' ');

export default {
  'packages/core/src/**/*.ts': (files) => [
    `prettier --write ${quote(files)}`,
    `pnpm --filter @colordx/core exec eslint --fix ${quote(files)}`,
  ],
  'packages/cli/{src,tests}/**/*.ts': (files) => [
    `prettier --write ${quote(files)}`,
    `pnpm --filter @colordx/cli exec eslint --fix ${quote(files)}`,
  ],
};
