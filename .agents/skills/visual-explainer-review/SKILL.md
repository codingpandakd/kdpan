---
name: visual-explainer-review
description: >-
  Review, critique, or upgrade an article or blog page so a reader can
  understand and enjoy it as if a smart friend were explaining it visually.
  Use when asked to evaluate a blog/article, make technical writing more visual,
  interactive, or "digital garden"-like, or plan visual upgrades before editing.
---

# Visual Explainer Review & Upgrade

Turn "clean documentation" into an interactive, memorable visual explanation —
without breaking `DESIGN.md` tokens or adding decorative clutter.

## Core Rule

**Every visual must teach something, or it is cut.** Do not add gradients, drop
shadows, stock photos, or motion without cause. Respect `DESIGN.md` tokens and
`prefers-reduced-motion`.

## The 6-Lens Audit Rubric ("Explain it to a friend")

When evaluating a live page or article draft, inspect it through all six lenses
before proposing changes:

1. **Emotional feel (not just correctness):** Does it feel like a living garden
   a person tends, or like tidy enterprise docs? Name what works and what feels
   impersonal.
2. **Undrawn metaphors:** Scan the prose for every metaphor the author *wrote*
   (e.g., "garden, not factory", "you are the messenger"). If a metaphor is a
   core hook and only exists as text, flag it to be drawn.
3. **Character in the frame:** Is there a guide or human presence inside the
   explanation? Prefer using the site's narrator (`PandaNote`: `curious`,
   `aha`, `careful`) to voice the obvious question a friend would ask out loud
   (max one per section), or placing the character inside diagrams as "you".
4. **Motion that shows cause and effect:** Ask *"what moves, flows, or
   compounds over time?"* Replace static box-and-arrow charts with hand-drawn
   strokes and user-triggered motion + a live counter when movement makes the
   difference obvious in 3 seconds.
5. **Active-learning mechanics:**
   - Add a **predict-then-reveal** (`Predict`) *before* a key explanation so
     the answer lands as a small surprise (no red "wrong" state).
   - Define jargon inline with **hover/tap tooltips** (`Term`) so beginners
     aren't blocked and experts aren't slowed down.
6. **Digital-garden cues:** Show a growth stage (`seedling` / `budding` /
   `evergreen` via `StageBadge`, keeping dates hidden per `DESIGN.md`) and
   surface automatic **"Notes that link here"** backlinks.

## Reference Exemplars (steal structures, never content)

- **Character as narrator:** Wait But Why, Julia Evans (`wizardzines.com`)
- **Animated cause-and-effect flows:** Sam Rose (`samwho.dev`), Bartosz Ciechanowski (`ciechanow.ski`)
- **Playful interactive polish:** Josh W. Comeau (`joshwcomeau.com`)
- **Digital garden metadata & backlinks:** Maggie Appleton (`maggieappleton.com/garden`)
- **Hand-drawn clarity:** Excalidraw / `rough.js` aesthetic (wobbly lines, clear color coding)

## Review Output Format

Keep evaluations concise and scannable:

1. **One-line verdict** (score/10 + the single biggest gap).
2. **What's working** — short 2-column table (`Area | Verdict`).
3. **What's holding it back** — short 2-column table (`Problem | Why it matters for "explain it to a friend"`).
4. **Suggestions, ranked by impact** — numbered table (`# | Change | How`), highest leverage first.
5. **Exemplars to borrow from** — compact table (`Feature | Look at`).

## Implementation & Visual QA Checklist

When implementing approved changes in this repo:

1. Reuse existing components in `src/components/` (`PandaNote`, `Predict`,
   `Term`, `StageBadge`, `Callout`, `Compare`, `Stepper`, `NotThis`, `Quiz`,
   `Diagram`) before inventing new ones.
2. Keep SVG hand-drawn filters on **shapes only** (never on text) so labels
   stay crisp. Scope icon SVGs inside `<figure>` explicitly (e.g.
   `.flow-play svg { width: 12px; height: 12px; }`) so global `.figure svg`
   rules do not stretch button icons.
3. Verify `npm run build` passes cleanly and check `dist/` for expected pages
   and inline SVGs.
4. Run a local preview (`npx astro preview`) and delegate visual QA to the
   `browser` subagent (`flash`) at **both desktop (`1280×800`) and mobile
   (`390×844`)**, checking:
   - Zero console errors and zero horizontal overflow on mobile.
   - Interactive animations, counters, toggles, and `Predict` reveals update
     cleanly.
   - Inline `Term` tooltips stay inside the viewport on `390px` mobile and only
     one tooltip stays open at a time.
   - Buttons/pills stay single-line with `>= 44px` tap height.
5. Fix every reported issue and re-verify before committing and opening a PR.
