import { defineConfig } from 'astro/config';
import react from '@astrojs/react';

export default defineConfig({
  site: 'https://colordx.dev',
  // /palette, not /palette/ — the URLs the SPA already served
  trailingSlash: 'never',
  build: { format: 'file' },
  integrations: [react()],
});
