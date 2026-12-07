import { defineConfig } from 'tsup';

export default defineConfig({
  entry: ['src/bin.ts'],
  format: ['esm'],
  target: 'node18',
  platform: 'node',
  clean: true,
  outExtension: () => ({ js: '.mjs' }),
});
