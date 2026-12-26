import { defineConfig } from 'astro/config';
import react from '@astrojs/react';

export default defineConfig({
  integrations: [react()],
  build: { inlineStylesheets: 'always' },
  // 让约 5.5 KB 的角色脚本随首页到达，省去请求动作图集前的一次往返。
  vite: { build: { assetsInlineLimit: 6 * 1024 } },
  devToolbar: { enabled: false },
  markdown: {
    shikiConfig: {
      theme: 'vesper',
      transformers: [
        {
          // Vesper 默认的半透明注释在夜间底色上对比度过低。
          preprocess(_, options) {
            options.colorReplacements = { '#8b8b8b94': '#a69f90' };
          },
        },
      ],
    },
  },
});
