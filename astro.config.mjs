// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

// TODO: 部署前把默认域名换成你的真实域名，或在构建环境里设置 SITE_URL。
// 这个地址用于生成 canonical、Open Graph URL 和 sitemap。
const site = process.env.SITE_URL ?? 'https://felix.example.com';

export default defineConfig({
  site,
  output: 'static',

  integrations: [sitemap()],

  markdown: {
    // 代码块统一使用 GitHub Dark 配色，在深浅主题下都清晰可读。
    shikiConfig: {
      theme: 'github-dark',
      wrap: true,
    },
  },
});
