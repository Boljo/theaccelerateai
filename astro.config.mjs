import { defineConfig } from 'astro/config';
import tailwind from '@astrojs/tailwind';
import { normalizeBasePath } from './src/lib/site.js';

const siteUrl = new URL(process.env.SITE_URL || 'https://boljo.github.io');

export default defineConfig({
  site: siteUrl.origin,
  base: normalizeBasePath(process.env.BASE_PATH ?? siteUrl.pathname) || '/',
  integrations: [tailwind({ applyBaseStyles: false })],
});
