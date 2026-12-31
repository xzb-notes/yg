import { defineConfig } from 'astro/config';

export default defineConfig({
  site: process.env.BLOG_SITE || undefined,
  base: process.env.BLOG_BASE || '/',
  output: 'static',
  trailingSlash: 'always',
  build: { inlineStylesheets: process.env.BLOG_SITE ? 'never' : 'always' },
});
