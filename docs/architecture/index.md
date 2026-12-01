---
kind: index
---

# Architecture

Compass splits its web application, schema contracts, content pipeline, interface kit, and sandboxed container runner into seven npm workspace packages with one-way dependencies.

```mermaid
flowchart TB
    web["@compass/web"] --> schema["@compass/schema"]
    web --> client["@compass/runner-client"]
    web --> ui["@compass/ui"]
    content["@compass/content"] --> schema
    content --> client
    client --> schema
    runner["@compass/runner"] --> schema
    convert["@compass/convert"] --> schema
```

One-way workspace package dependency graph across Compass.

## Workspace Packages

All workspace packages consume TypeScript source directly and validate boundary payloads with Zod schemas defined in `@compass/schema`. The table lists each workspace package, its repository directory, its workspace dependencies, and its responsibility.

| Workspace | Path | Workspace Dependencies | Responsibility |
|---|---|---|---|
| `@compass/schema` | `packages/schema/` | None | Zod schemas, TypeScript contracts, identifier patterns, and runner/environment registry. |
| `@compass/content` | `packages/content/` | `@compass/schema`, `@compass/runner-client` | Source discovery, pack loading, static and dynamic checks, index compiler, and `compass` CLI. |
| `@compass/runner-client` | `packages/runner-client/` | `@compass/schema` | Typed HTTP client (`createRunnerClient`) for runner health, job submission, long-polling, and cancellation. |
| `@compass/ui` | `packages/ui/` | None | Shared React primitives, split pane layout helpers, keybinding hooks, and Sternbild learn/dark CSS themes. |
| `@compass/runner` | `services/runner/` | `@compass/schema` | Standalone loopback HTTP runner service, FIFO job queue, Docker sandbox, and six runner images. |
| `@compass/convert` | `tools/convert/` | `@compass/schema` | Read-only CLI converter from legacy Verilog and VHDL track repositories into Compass packs. |
| `@compass/web` | `apps/web/` | `@compass/schema`, `@compass/runner-client`, `@compass/ui` | Next.js App Router catalog, course browser, exercise workspace, loopback API routes, and SQLite store. |

## Architectural Invariants

The repository enforces strict boundaries between content, presentation, and execution. `@compass/web` never imports `@compass/content` or `@compass/runner`. Instead, `@compass/content` compiles all configured packs into `.compass/content-index.json` and `.compass/content-assets/`, and `apps/web/src/server/content.ts` is the sole module in the web application that reads those artifacts.

Confidentiality of exercise checks relies on schema projection. `.compass/content-index.json` holds each item's `checks` file so the web server can forward it inside a runner job request, because the runner service is content-agnostic. Every page component and web API handler receives `CourseView` or `ItemView` objects constructed by `toCourseView` and `toItemView`, which strip `checks` before serialization.

Versioned kinds preserve behavioral stability across tool updates. Every course manifest references registered environment and runner kinds from `packages/schema/src/registry.ts`. Released container images keep fixed tool versions, and any incompatible upgrade creates a new `@2` kind in a new image directory alongside `@1`.

The complete system contract lives in [Compass Architecture](../ARCHITECTURE.md). Detailed specifications for container execution and the browser runtime live in [Runner Service](runner-service.md) and [Web Application](web-application.md).
