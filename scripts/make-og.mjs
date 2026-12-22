// Share cards (1200x630) generated at build time, so the repo stays text-only.
// Runs automatically before `npm run build` (prebuild). Add a card per article.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import satori from 'satori';
import { Resvg } from '@resvg/resvg-js';

const font = readFileSync('node_modules/@fontsource/newsreader/files/newsreader-latin-500-normal.woff');
const cards = {
  default: ['kdpan', 'Building with AI agents, in public. Teaching what I learn.'],
  'one-brain-many-agents': ['One brain, many agents', 'Stop re-explaining yourself to every AI tool.'],
  'agent-platform-2027': ['The agent platform of 2027', 'Explained simply, layer by layer.'],
};
const el = (type, style, children) => ({ type, props: { style, children } });

mkdirSync('public/og', { recursive: true });
for (const [slug, [title, sub]] of Object.entries(cards)) {
  const svg = await satori(
    el('div', {
      width: 1200, height: 630, display: 'flex', flexDirection: 'column',
      backgroundColor: '#fffcf0', color: '#100f0f', padding: '70px 80px',
      borderTop: '10px solid #1d7a4f', fontFamily: 'Newsreader',
    }, [
      el('div', { fontSize: 26, letterSpacing: 6, color: '#1d7a4f' }, 'KDPAN · WRITING'),
      el('div', { fontSize: 78, lineHeight: 1.12, marginTop: 70, maxWidth: 950 }, title),
      el('div', { width: 140, height: 4, backgroundColor: '#1d7a4f', marginTop: 36 }, ''),
      el('div', { fontSize: 36, color: '#6f6e69', marginTop: 32 }, sub),
      el('div', { fontSize: 26, color: '#6f6e69', marginTop: 'auto' }, 'kdpan.pages.dev'),
    ]),
    { width: 1200, height: 630, fonts: [{ name: 'Newsreader', data: font, weight: 500, style: 'normal' }] },
  );
  const png = new Resvg(svg, { fitTo: { mode: 'width', value: 1200 } }).render().asPng();
  writeFileSync(`public/og/${slug}.png`, png);
  console.log('og', slug, png.length);
}
