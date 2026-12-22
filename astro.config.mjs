import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';

// Static site: builds to plain HTML/CSS in dist/. No adapter, no server code.
// When we deploy later, Cloudflare Pages runs `npm run build` and serves dist/.
// MDX lets articles (.mdx) drop interactive teaching components into the text.
export default defineConfig({
  site: 'https://kdpan.pages.dev',
  integrations: [mdx()],
});
