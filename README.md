# kdpan

kdpan's personal site: writing, projects, and links. Live address (once
deployed): https://kdpan.pages.dev

Built with [Astro](https://astro.build) — it turns the files in this repo
into plain HTML/CSS pages. No server, no database.

## The three pieces, in plain words

- **This repo** (GitHub) is where the site's files live: pages, articles,
  styles. It's the source of truth and the backup.
- **The site** is what visitors see. It's generated from this repo.
- **Hosting** (Cloudflare Pages) is the free service that serves the
  generated pages to visitors. GitHub stores; Cloudflare serves.

## Run it on your own computer

You need Node.js installed. Then, in this folder:

```bash
npm install     # one time: downloads Astro
npm run dev     # starts a local preview, usually http://localhost:4321
```

Open the address it prints. Edit any file and the preview refreshes itself.
Stop it with Ctrl+C.

To produce the final files exactly as visitors would get them:

```bash
npm run build   # output lands in dist/
```

## Add a new article

Articles are markdown files — plain text with simple formatting. One file =
one article.

1. Create a file in `src/content/writing/`, named like
   `my-article-title.md`. The file name becomes the address:
   `/writing/my-article-title/`.
2. Start it with this small header, then write:

   ```markdown
   ---
   title: "Your title"
   description: "One or two sentences. Shown in lists and search results."
   date: 2026-12-19
   ---

   Your article text here. Headings start with ##, **bold** looks like this,
   and links look like [this](https://example.com).
   ```

3. That's it. The writing page and home page pick it up automatically.
   Add `draft: true` to the header to keep an article hidden while you work
   on it.

A shape that works well for teaching articles: the problem, a plain
explanation, one real example, the steps, common mistakes, the takeaway.

## Write once, publish many

The full article lives here, on your own site. Then:

- **X / LinkedIn:** post a shortened version (the hook, the key steps, the
  takeaway) and link back to the full article.
- **Substack:** send the article (or a lightly trimmed version) by email to
  subscribers, linking back to the site.

One good piece of writing, three doors into it. The site is the original;
everything else points home.

## How deploying will work (later)

The site is not deployed yet. When ready, Cloudflare Pages connects to this
GitHub repo once, with two settings:

- Build command: `npm run build`
- Output directory: `dist`

After that, every push to the `main` branch rebuilds and publishes the site
automatically at kdpan.pages.dev. No manual uploading, no domain to buy —
a paid domain can be attached later if the site grows into one.

## Where things live

```
src/pages/            the five pages: home, projects, writing, about, links
src/content/writing/  articles, one markdown file each
src/layouts/          the shared frame (header, nav, footer)
src/components/       small reusable pieces (the panda mark)
src/styles/           one CSS file for the whole site's look
public/               files served as-is (favicon)
```
