# kdpan design system

Confirmed 2026-12-22 from a standalone prototype. Elegant, classy, contentful,
happy to read. Typography and spacing carry it — not effects.
Rule: **every visual must teach something, or it is cut.**

## Tokens
- Paper `#fffcf0`, ink `#100f0f`, muted `#6f6e69`, line `#e6e4d9`,
  surface `#f2f0e5`, one accent only: kdpan green `#1d7a4f` (soft `#e3efe7`)
- Serif: Newsreader Variable, self-hosted via Fontsource, for headlines + prose
- System sans for UI, mono for kickers/labels/tags
- Thin single-line strokes, generous whitespace, no gradients, no drop
  shadows, no 3D (Kami paper rules), respect `prefers-reduced-motion`

## Article shape (teach, don't decorate)
Hook question → one-line answer → panda asks the obvious question → drawn
diagram → predict, then reveal → step through it interactively →
misconceptions ("Not X") → check yourself → takeaway → sources.
Write once on kdpan; shorten for X/LinkedIn; email via Substack.
Article dates stay hidden in the UI (evergreen library); real date in file only.
Public identity is `kdpan`; keep the real name off pages and posts.

## Components (src/components/, plain CSS/JS, no React/shadcn foundation)
- `Callout` — one-line answer box
- `Diagram` — Mermaid text → static SVG at build time via Pele, zero reader JS
- `Compare` — two-way toggle (garden vs factory, before vs after)
- `Stepper` — tap-through layers/steps with progress
- `NotThis` — misconception cards
- `Quiz` — check-yourself question
- `PandaNote` — the panda as narrator: the curious reader asking the obvious
  question out loud (`curious`), the "aha" (`aha`) or a warning (`careful`).
  Max one per section; it must voice a real reader question, never decorate.
- `Predict` — guess-before-reveal in the middle of an article (Quiz checks at
  the end). No red "wrong" state; a guess is never a failure.
- `Term` — dotted-underline inline definition (hover/focus/tap), so jargon
  never blocks a beginner or slows an expert.
- `StageBadge` — garden growth stage (seedling/budding/evergreen) set via the
  `stage` frontmatter field; shown instead of dates. Legend at `/about/#garden`.
- Drawn metaphors (`GardenFactory`, animated `SecondBrainDiagram`): when the
  prose uses a metaphor, draw it. Hand-drawn feel comes from a subtle SVG
  displacement filter on shapes only (never on text), same thin strokes and
  tokens. Motion must show cause and effect (who carries context, what grows),
  is user-triggered for teaching flows, and is off under reduced motion.
- Backlinks: every article lists "Notes that link here" automatically.
Articles are `.md` by default; use `.mdx` when an article needs components.

## Tool layers, one job each
- Web: Astro + MDX + components above + Pele diagrams
- Taste check: Impeccable skill (critique/audit/polish) before shipping a page
- Paper/social export: Kami skill (PDF one-pagers, slides, X/LinkedIn cards)
- Data figures: Iris principles — reader's question first, show individuals
  not just averages, graphical abstract = one comparison + its qualification,
  never rely on colour alone, caption + alt text, verify numbers vs source
- Not for articles: Oil Motion (paid AI-video; later product hero only),
  Stageshow (benjitaylor/skills; faux product-UI stills/animated demos in
  React — park for product landing pages when a product is public and the
  owner approves showing it; borrow its restraint/poster-frame/motion-with-
  a-cause rules for any demo visual),
  Base UI/shadcn as foundation (borrow a primitive only for a hard widget)
- Owner explanations: answer-me-with-html skill (installed for Monty at
  `~/workspace/custom-skills/answer-me-with-html`, owner-approved 2026-12-22)
  renders a Markdown draft into a one-page HTML explainer for hard questions.
  One-off only, never always-on, never published as a kdpan article. If an
  explainer idea would clearly help article readers, rebuild it with the
  kdpan components above in kdpan style instead of shipping its page.

## Install on the Mac (for Claude Code / Codex agents there)
```bash
npx impeccable install
npx skills add tw93/kami -a claude-code codex cursor -g -y
```

## Share cards + accessibility
- OG/share card per published article: `public/og/<slug>.png` (1200x630),
  regenerate with `node scripts/make-og.mjs (runs on prebuild; PNGs are generated, not committed)`; wired in Base layout.
- AA contrast verified 2026-12-22 (ink/paper 18.6, muted 5.0, green 5.2);
  44px tap targets; visible focus ring; reduced-motion respected.

## Surfaces (one file until a surface earns its own)
- Article/site: this file + components above.
- Social cards, PDF, slides: Kami, same tokens, one accent, serif labels.
- Explainer for the owner: answer-me-with-html, never published as-is.
- Video: none yet. When real, start as a section here (script shape, pacing,
  captions, thumbnail); split to `design/video.md` only when it passes
  ~80 lines of its own rules or a different tool owns it.
- Split rule: one DESIGN.md while it stays under ~250 lines and one audience
  (agents building kdpan). Past that, `design/` folder: tokens shared,
  one file per surface, this file becomes the index. Splitting earlier only
  creates places for rules to disagree.
