import { defineConfig } from 'astro/config';

// On GitHub Pages the deploy workflow sets these two (same as the blog), so the
// site works at https://<user>.github.io/financial_studies/.
export default defineConfig({
  site: process.env.SITE_URL || 'http://localhost:4321',
  base: process.env.BASE_PATH || '/',
  trailingSlash: 'always',
});
