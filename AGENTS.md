# kdpan — agent notes

Personal site: Astro static, MDX for interactive articles, Cloudflare Pages
(`kdpan.pages.dev`) when published. Nothing here is live until the owner says
push/deploy.

- Read `DESIGN.md` before building or restyling any page/article.
- Articles: `src/content/writing/*.md(x)`, one file = one article,
  `draft: true` hides it from the build. Dates hidden in UI by design.
- Teaching components live in `src/components/` (Callout, Diagram/Pele,
  Compare, Stepper, NotThis, Quiz). Reuse before inventing.
- Verify with `npm run build`; check `dist/` for the page, inline SVG
  diagrams, and that drafts stay out.
- Public identity is `kdpan` only. No real name on pages or posts.
- **Projects are private by default (owner rule, 2026-12-22):** no project
  information in the site UI (no projects page/section) without the owner's
  explicit permission for that specific project content.
