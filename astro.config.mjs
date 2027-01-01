// @ts-check
import { defineConfig } from 'astro/config';
import { rehypeSections } from './src/lib/rehype-sections.mjs';

// https://astro.build/config
export default defineConfig({
  site: 'https://jdrhyne.me',
  // The home page lists every essay, so the old archive page points there.
  redirects: { '/thoughts': '/' },
  markdown: {
    rehypePlugins: [rehypeSections],
    shikiConfig: { theme: 'min-light' },
  },
});
