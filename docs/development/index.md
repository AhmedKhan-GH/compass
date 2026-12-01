---
kind: index
---

# Development

Development covers workspace verification, Docker runner image builds, content pack checks, local server startup, and strict documentation builds.

```mermaid
flowchart LR
    code["Workspace TypeScript"] -->|npm run check| verify["Lint, Typecheck, Unit Tests"]
    images["Runner Images"] -->|Docker and runner| dyn["test:docker and content:check"]
    docs["docs/ Markdown"] -->|uv run and mkdocs| site["build/docs-site"]
```

Local verification and build paths across workspace code, container runners, and documentation.

## Workspace Scripts and CI

Root scripts in `package.json` coordinate all seven npm workspaces. `npm run check` runs ESLint, TypeScript type checks, and unit tests (`node:test` via `tsx`) without Docker. `npm run dev` compiles `.compass/content-index.json`, verifies and synchronizes Sternbild and circuit viewer assets, and starts the Next.js site on `127.0.0.1:3100`.

Continuous integration in `.github/workflows/ci.yml` executes two sequential jobs on Node 22. The `check` job runs `npm ci`, `npm run lint`, `npm run typecheck`, and `npm test`. The `content` job runs `npm run runner:images`, starts `npm run runner`, polls `http://127.0.0.1:3101/v1/health`, and executes `npm run test:docker` and `npm run content:check`.

GitHub Pages deployment in `.github/workflows/pages.yml` installs pinned MkDocs packages with `sternbild-docs`, runs `sternbild-docs check-headings` and `mkdocs build --strict`, and publishes the static landing page at `/` and documentation at `/docs/`. See [Development Basics](development-basics.md) for step-by-step commands and troubleshooting.

## Runner Image Upgrades

Every runner kind pins fixed tool versions in `services/runner/images/<dir>/` and `packages/schema/src/registry.ts`. Released runner images never change in a way that alters simulation or synthesis output. A tool upgrade adds a new versioned kind such as `@2` in a new image directory alongside `@1` and updates [Compass Architecture](../ARCHITECTURE.md) in the same commit.
