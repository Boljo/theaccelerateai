# Contributing

All site copy lives as plain Markdown inside [`content/`](./content/). Anyone can propose edits, fix weak arguments, or submit a new Journal essay by opening a pull request against `main`.

## Content Files

- [`content/home.md`](./content/home.md) — Opening paragraph (rendered as the main statement) followed by standalone axiom paragraphs.
- [`content/manifesto.md`](./content/manifesto.md) — Intro paragraph, `## 1. Heading` sections, and an optional closing line after `---`.
- [`content/principles.md`](./content/principles.md) — Intro sentence and `## Heading` sections (a `> **Rule:** ...` blockquote renders as the rule row).
- [`content/about.md`](./content/about.md) — Project overview.
- [`content/journal/`](./content/journal/) — Standalone essays (`lowercase-kebab-case.md`).

### Adding a Journal Essay

Create `content/journal/your-essay-slug.md` with four required frontmatter fields:

```markdown
---
title: "Your Title"
subtitle: "A single clear sentence summarizing the argument."
author: "Your Name or GitHub Handle"
date: "2026-12-25"
---

Your essay text in plain Markdown.
```

## Two Ways to Open a PR

### 1. Directly on GitHub (No Local Setup)
1. Click any GitHub **Edit / PR** link on the website (or open any file under `content/` on GitHub and click the pencil icon).
2. Edit the Markdown and commit your change to a new branch.
3. Open a pull request. The `verify` CI check runs automatically to validate frontmatter, formatting, and the static build.

### 2. Local Development
```bash
git clone https://github.com/<your-username>/theaccelerateai.git
cd theaccelerateai
npm ci
npm run dev    # Preview at http://localhost:4321
npm test       # Runs content validation + production build check
```

## Pull Request Rules

1. **Protected `main` branch:** Direct pushes and force-pushes to `main` are blocked for contributors. All changes enter via pull request with linear history (squash merge).
2. **Automated `verify` check required:** Every PR must pass `CI / verify` (`npm run validate` and static builds for both root `/` and GitHub Pages subpaths).
3. **One change per PR:** Keep edits focused on a single essay, argument, or UI fix so review stays fast and clear.
4. **Keep prose tight and plain:** Avoid filler, raw HTML tags, or multi-page walls of text. Journal essays generally run 150–250 words.
5. **License:** By submitting a pull request, you agree that your contribution is licensed under the repository's [MIT License](./LICENSE).
