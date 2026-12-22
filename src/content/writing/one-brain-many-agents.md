---
title: "One brain, many agents: stop re-explaining yourself to every AI tool"
description: "I use five AI agents. Each one used to start from zero. Here's the shared second brain I built so they all work from the same context — and how you can copy the idea."
date: 2026-12-19
---

I use several AI agents: Claude, Codex, Antigravity, Kilo Code, and Monty, a
personal agent who acts as my chief of staff. They're good at different
things. But there was a stupid problem underneath all of it.

## The problem

Every agent started from zero.

I'd explain my project to one agent, make decisions with it, then open
another agent the next day and explain everything again. Context lived in
scattered chat threads. Decisions got re-made. Work got redone. The more
agents I added, the more time I spent being the messenger between them.

If you use more than one AI tool, you probably know this feeling. The tools
are smart. The system around them is not.

## The plain explanation

The fix is boring, and that's why it works: **one shared home for context
that every agent reads before working and updates after.**

Mine is a private Git repo full of plain markdown files. Think of it as a
shared notebook:

- **Profile and preferences** — who I am, how I like to work, what to avoid.
- **Memory** — decisions made, facts learned, things in progress.
- **Tasks and routine** — what's open, what happens daily, what we're waiting on.
- **Projects** — one folder per project, with its own notes and status.
- **A wiki** — distilled knowledge, so agents read the summary, not the raw pile.

No database. No special app. Just text files, versioned with Git, so every
change is tracked and nothing is lost if a laptop dies.

One agent — Monty — is the chief of staff. Not another specialist, but the
one who keeps the notebook tidy: the task list current, the open loops
visible, the routine actually running. The other agents are specialists who
read the notebook, do their work, and write back what changed.

## A real example

Here's what changed in practice. Before: I'd research a product idea with one
agent, then a day later ask another agent to plan next steps — and spend the
first ten minutes re-pasting the research, the constraints, and the decision
we'd already made.

After: the research lives in the idea's folder in the repo. The second agent
reads it first. The conversation starts at "here's where we left off" instead
of "let me explain everything again."

The same goes for preferences. "Be concise, plain language, structure before
discussion" is written down once. Every agent follows it, because every agent
reads the same page.

## The steps

You don't need my exact setup. The shape is what matters:

1. **Create one private repo** (GitHub is fine) and treat it as the single
   source of truth. Not a backup — the actual home.
2. **Write the few files that matter first:** who you are, how you like to
   work, your current projects, your open tasks. Short beats complete.
3. **Give each agent access** — a clone on your machine for coding agents,
   a deploy key or connector for cloud agents. Read access first if you're
   cautious; write access once you trust the loop.
4. **Set one rule for every agent:** read the notebook before substantive
   work, append what changed after. Decisions, not transcripts.
5. **Pick one chief of staff.** One agent (or you) owns tidiness: tasks,
   routine, open loops. Without an owner, the notebook rots.
6. **Add structure only when it hurts.** Search, databases, fancy gateways —
   later, when plain files actually slow you down. Not before.

## Common mistakes

- **Building the system instead of using it.** A perfect taxonomy with no
  real notes in it helps nobody. Start with four files and real content.
- **Saving transcripts instead of decisions.** Raw chat logs are noise. What
  future-you needs is: what we decided, why, and what's next.
- **Letting every agent write everywhere.** Shared doesn't mean chaotic.
  Give each agent a lane — an inbox folder to append to, a project folder
  to own — and let the chief of staff consolidate.
- **Putting secrets in the repo.** Passwords, tokens, and API keys never go
  in the notebook. Use each platform's proper connection flow instead.
- **Waiting for the perfect tool.** Notes apps, vector databases, agent
  frameworks — the repo of markdown files works today and every agent
  already knows how to read it.

## The takeaway

Your agents don't need to be smarter. They need to stop starting from zero.

One shared notebook, plain text, versioned, with one owner keeping it tidy —
that's the whole trick. Every session starts where the last one ended, no
matter which agent you open. Build that first, and every new agent you try
becomes useful on day one instead of day thirty.
