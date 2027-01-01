import { defineConfig } from 'astro/config';

// 即使同一终端设置过线上域名，双击预览也不连接服务端。
if (process.env.npm_lifecycle_event === 'offline') {
  for (const key of ['BLOG_SITE','BLOG_BASE','YG_WALINE_SERVER_URL','YG_VIEWS','YG_STATS_URL']) {
    delete process.env[key];
  }
}

export default defineConfig({
  site: process.env.BLOG_SITE || undefined,
  base: process.env.BLOG_BASE || '/',
  output: 'static',
  trailingSlash: 'always',
  build: { inlineStylesheets: process.env.BLOG_SITE ? 'never' : 'always' },
});
