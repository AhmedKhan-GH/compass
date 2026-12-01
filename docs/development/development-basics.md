---
kind: procedure
---

# Development Basics

Install workspace dependencies, build runner images, launch local services, verify code and content packs, and build the documentation site.

```mermaid
sequenceDiagram
    participant D as Developer
    participant N as npm and Node
    participant R as Docker and Runner
    participant M as uv and MkDocs
    D->>N: npm install and npm run check
    N-->>D: lint, typecheck, and unit tests pass
    D->>R: npm run runner:images and npm run runner
    R-->>D: runner healthy on 127.0.0.1:3101
    D->>N: npm run test:docker and npm run content:check
    N-->>D: container and pack checks pass
    D->>M: sternbild-docs check-headings and mkdocs build --strict
    M-->>D: build/docs-site ready
```

Local build and verification sequence across npm, Docker, `sternbild-docs`, and MkDocs.

## Requirements

The table lists the tools required for a full local build and verification pass.

| Requirement | Detail |
|---|---|
| Node.js | Version `>=22.12.0` (`engines.node` in `package.json`) with npm |
| Docker | Required for `runner:images`, `runner`, `test:docker`, and dynamic `content:check` |
| Python | Python `3.12` for `sternbild-docs` heading checks and MkDocs builds |
| `uv` | `uv run --no-project` runner for isolated pinned documentation packages |

## Steps

### Dependency Install and Runner Images

1. Install all workspace dependencies from the repository root.

    ```bash
    npm install
    ```

    Use `npm ci` for a clean reproducible install from `package-lock.json`.

2. Build all six Docker runner images.

    ```bash
    npm run runner:images
    ```

    To build specific kinds only, pass kind names to the `@compass/runner` script: `npm run images -w @compass/runner -- iverilog-cocotb@1`.

### Local Runner and Web Application

1. Start the loopback runner service on `127.0.0.1:3101`.

    ```bash
    npm run runner
    ```

    Override the listening port with `COMPASS_RUNNER_PORT` and set `COMPASS_RUNNER_URL` to match when port `3101` is busy.

2. Compile the content index and start the web application on `127.0.0.1:3100` in a second terminal.

    ```bash
    npm run dev
    ```

    `npm run dev` runs `npm run content:build`, runs `sync-assets.mjs` via `predev`, and launches Next.js bound to `127.0.0.1:3100`.

### Workspace and Static Content Checks

1. Run lint, TypeScript type checks, and unit tests without Docker.

    ```bash
    npm run check
    ```

2. Validate all configured content packs statically without a runner service.

    ```bash
    npx compass content check --static
    ```

### Docker and Dynamic Content Checks

1. Run container-backed runner tests while Docker is active.

    ```bash
    npm run test:docker
    ```

2. Run full static and dynamic content checks while `npm run runner` listens on `127.0.0.1:3101`.

    ```bash
    npm run content:check
    ```

    `npm run content:check` verifies every reference solution, every wrong solution, and every declared task stage across all packs in `content/`.

### Documentation Checks and Build

1. Check every Markdown heading under `docs/` against the Title Case rule.

    ```bash
    uv run --no-project --python 3.12 \
      --with "git+https://github.com/AhmedKhan-GH/organization@docs-v2.3.2#subdirectory=packages/sternbild-docs" \
      sternbild-docs check-headings
    ```

    ```text
    0 of N docs headings break the title rule
    ```

2. Serve the documentation site locally with live reload for edits.

    ```bash
    uv run --no-project --python 3.12 \
      --with mkdocs==1.6.1 \
      --with mkdocs-material==9.8.1 \
      --with mkdocs-awesome-nav==3.3.0 \
      --with pymdown-extensions==13.1 \
      --with "git+https://github.com/AhmedKhan-GH/organization@docs-v2.3.2#subdirectory=packages/sternbild-docs" \
      mkdocs serve
    ```

3. Build the static documentation site in strict mode.

    ```bash
    uv run --no-project --python 3.12 \
      --with mkdocs==1.6.1 \
      --with mkdocs-material==9.8.1 \
      --with mkdocs-awesome-nav==3.3.0 \
      --with pymdown-extensions==13.1 \
      --with "git+https://github.com/AhmedKhan-GH/organization@docs-v2.3.2#subdirectory=packages/sternbild-docs" \
      mkdocs build --strict
    ```

`mkdocs.yml` sets `validation.anchors: warn`. Thus `--strict` fails on any broken internal link or missing heading anchor.

## Result

`npm run check`, `npx compass content check --static`, `npm run test:docker`, and `npm run content:check` exit with code `0`. Zero documentation headings fail `sternbild-docs check-headings`, and `mkdocs build --strict` writes the static documentation site to `build/docs-site` with exit code `0`.

## Errors

| Symptom | Cause | Remedy |
|---|---|---|
| Missing content index error in web app | `.compass/content-index.json` does not exist yet | Run `npm run content:build` or launch with `npm run dev` |
| Runner service fails to bind port `3101` | Another process already uses `127.0.0.1:3101` | Set matching `COMPASS_RUNNER_PORT` and `COMPASS_RUNNER_URL` values |
| Dynamic content check reports unavailable runner | Runner service is stopped or Docker image is not built | Start Docker, run `npm run runner:images`, and start `npm run runner` |
| `sync-assets.mjs` fails checksum check | A file in `vendor/sternbild/1.0.0/` does not match `SHA256SUMS` | Restore the vendored files to match `SHA256SUMS` and rerun `npm run dev` |
| Heading check exits `1` | A heading breaks Title Case, article, or punctuation rules | Rewrite the heading as a Title Case noun phrase without articles or colons |
| Strict MkDocs build fails on anchor warning | An internal link targets a missing page or heading anchor | Fix the target path or anchor in Markdown and rerun `mkdocs build --strict` |
| `uv: command not found` | `uv` is not installed on `PATH` | Install `uv` and repeat the documentation command |
