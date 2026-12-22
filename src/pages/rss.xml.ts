import { getCollection } from 'astro:content';

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export async function GET(context: { site: URL }) {
  const posts = (await getCollection('writing', ({ data }) => !data.draft)).sort(
    (a, b) => b.data.date.valueOf() - a.data.date.valueOf(),
  );
  const items = posts
    .map((post) => {
      const link = new URL(`/writing/${post.id}/`, context.site).href;
      return `    <item>
      <title>${esc(post.data.title)}</title>
      <link>${link}</link>
      <guid>${link}</guid>
      <description>${esc(post.data.description)}</description>
      <pubDate>${post.data.date.toUTCString()}</pubDate>
    </item>`;
    })
    .join('\n');
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>kdpan — writing</title>
    <link>${context.site.href}</link>
    <description>Building with AI agents, learning AI engineering by building, and teaching what I learn.</description>
${items}
  </channel>
</rss>
`;
  return new Response(xml, { headers: { 'Content-Type': 'application/rss+xml' } });
}
