// Share cards (1200x630) generated at build time, so the repo stays text-only.
// Runs automatically before `npm run build` (prebuild). Add a card per article.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import satori from 'satori';
import { Resvg } from '@resvg/resvg-js';

const font = readFileSync('node_modules/@fontsource/newsreader/files/newsreader-latin-500-normal.woff');
const cards = {
  default: ['kdpan', 'Building with AI agents, in public. Teaching what I learn.', 'KDPAN · PERSONAL SITE'],
  'one-brain-many-agents': ['One brain, many agents', 'Stop re-explaining yourself to every AI tool.', 'KDPAN · WORKFLOW'],
  'agent-platform-2027': ['The agent platform of 2027', 'Explained simply, layer by layer.', 'KDPAN · SYSTEMS'],
  'embedded-payments-platform': [
    'Inside an embedded payments platform',
    'Mandates, terminals, dunning, bank feeds, and margin — layer by layer.',
    'KDPAN · PAYMENTS',
    'Visual essays on systems & product',
  ],
  'a-routine-mentioned-is-not-a-routine-running': [
    'A routine mentioned is not a routine running',
    'How to tell a promised agent routine from a running one — and prove it.',
    'KDPAN · WORKFLOW',
  ],
};
const el = (type, style, children) => ({ type, props: { style, children } });

// Pre-render PandaMark to base64 PNG for crisp Satori embedding
const pandaRawSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 48 48">
  <circle cx="13" cy="13" r="8" fill="#100f0f"/>
  <circle cx="35" cy="13" r="8" fill="#100f0f"/>
  <ellipse cx="24" cy="27" rx="17" ry="15" fill="#fffcf0" stroke="#100f0f" stroke-width="2.5"/>
  <ellipse cx="17" cy="25" rx="4.2" ry="5.2" fill="#100f0f" transform="rotate(-18 17 25)"/>
  <ellipse cx="31" cy="25" rx="4.2" ry="5.2" fill="#100f0f" transform="rotate(18 31 25)"/>
  <circle cx="17.6" cy="24.4" r="1.5" fill="#fffcf0"/>
  <circle cx="30.4" cy="24.4" r="1.5" fill="#fffcf0"/>
  <ellipse cx="24" cy="32.5" rx="3" ry="2.1" fill="#100f0f"/>
</svg>`;
const pandaPngUri = `data:image/png;base64,${new Resvg(pandaRawSvg, { fitTo: { mode: 'width', value: 112 } }).render().asPng().toString('base64')}`;

mkdirSync('public/og', { recursive: true });
for (const [slug, [title, sub, kicker, footerTag = 'Visual essays on AI agents']] of Object.entries(cards)) {
  const svg = await satori(
    el('div', {
      width: 1200,
      height: 630,
      boxSizing: 'border-box',
      display: 'flex',
      flexDirection: 'column',
      backgroundColor: '#fffcf0',
      color: '#100f0f',
      padding: '56px 80px 52px',
      borderTop: '10px solid #1d7a4f',
      fontFamily: 'Newsreader',
    }, [
      el('div', {
        display: 'flex',
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        width: 1040,
      }, [
        el('div', { fontSize: 24, letterSpacing: 5, color: '#1d7a4f' }, kicker),
        { type: 'img', props: { src: pandaPngUri, width: 52, height: 52, style: { width: 52, height: 52 } } },
      ]),
      el('div', { fontSize: 74, lineHeight: 1.1, marginTop: 64, maxWidth: 960 }, title),
      el('div', { width: 120, height: 3, backgroundColor: '#1d7a4f', marginTop: 30 }, ''),
      el('div', { fontSize: 34, color: '#6f6e69', marginTop: 26, maxWidth: 920, lineHeight: 1.35 }, sub),
      el('div', {
        display: 'flex',
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        width: 1040,
        marginTop: 'auto',
        paddingTop: 22,
        borderTop: '1px solid #e6e4d9',
        fontSize: 24,
        color: '#6f6e69',
      }, [
        el('div', {}, 'kdpan.pages.dev'),
        el('div', { color: '#1d7a4f' }, footerTag),
      ]),
    ]),
    { width: 1200, height: 630, fonts: [{ name: 'Newsreader', data: font, weight: 500, style: 'normal' }] },
  );
  const png = new Resvg(svg, { fitTo: { mode: 'width', value: 1200 } }).render().asPng();
  writeFileSync(`public/og/${slug}.png`, png);
  console.log('og', slug, png.length);
}
