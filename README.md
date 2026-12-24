# The Accelerate AI Project

Essays and arguments for open artificial intelligence.
Live at **[boljo.github.io/theaccelerateai](https://boljo.github.io/theaccelerateai/)**.

## Repository Layout

- [`content/`](./content/) — All published text (`home.md`, `manifesto.md`, `principles.md`, `about.md`, and `content/journal/*.md`).
- [`src/`](./src/) — Astro templates, typography, and layout components.
- [`scripts/validate.mjs`](./scripts/validate.mjs) — Automated Markdown, frontmatter, and build-route validator run in CI.

## Local Development

```bash
npm ci
npm run dev    # Start local dev server at http://localhost:4321
npm test       # Validate Markdown schemas and verify production build
```

## Contributing

Edits, counterarguments, and new Journal essays are welcome via pull request. See **[CONTRIBUTING.md](./CONTRIBUTING.md)** for file conventions and PR rules.

## License

Released under the **[MIT License](./LICENSE)**.
