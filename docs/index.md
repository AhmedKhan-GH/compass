---
kind: index
---

# Introduction

Compass is the technical skill practice platform from Sternbild. Each course presents an ordered sequence of short exercises. The learner edits source files in the browser, and an isolated container runner checks each task.

```mermaid
flowchart LR
    packs["content/"] -->|validate and compile| content["@compass/content"]
    content -->|writes| index[".compass/content-index.json"]
    index -->|reads| web["@compass/web"]
    web <-->|HTTP jobs on 127.0.0.1| runner["@compass/runner"]
```

Core data flow across the Compass content pipeline, web application, and runner service.

## Shipped and Planned Courses

Compass ships two published hardware design courses in the `rtl-design` category (`RTL design`) under the `code@1` workspace environment. Each published course pairs a default cocotb test runner with a native testbench runner and a DigitalJS circuit synthesis runner.

The `sternbild/verilog` course (`RTL design with Verilog`) ships 84 active exercises across 45 concepts. It includes 45 concept exercises and 39 practice exercises. Seventy-two items use the default `iverilog-cocotb@1` runner, and 12 items override the test runner with `iverilog-native@1`. Circuit synthesis runs on `yosys-digitaljs@1`.

The `sternbild/vhdl` course (`RTL design with VHDL`) ships 88 active exercises across 49 concepts. It includes 49 concept exercises and 39 practice exercises. Seventy-six items use the default `ghdl-cocotb@1` runner, and 12 items override the test runner with `ghdl-native@1`. Circuit synthesis runs on `ghdl-yosys-digitaljs@1`.

The `sternbild/systemverilog` course (`RTL design with SystemVerilog`) ships as an `in-development` plan in the same category. It defines 13 stages and 130 planned items. The catalog displays the plan with an `"In development"` label, and the course page lists each planned exercise by stage without playable item routes.

## Core Boundaries

Five structural rules separate course data, browser code, and container execution across the repository. Courses stay pure data, so `apps/web` and `packages/ui` hold no course-specific logic, names, or exercise lists. Only `packages/content` reads course packs from disk, while `apps/web` reads only the compiled `.compass/content-index.json` file through `apps/web/src/server/content.ts`.

Checks files stay confidential to the server and runner. Pages and web API responses return `CourseView` and `ItemView` records that omit the `checks` payload. The web server never executes pack code because every test and circuit job runs inside a fresh Docker container controlled by `services/runner`.

Runner and environment kinds carry explicit versions such as `iverilog-cocotb@1` and `code@1`. A tool upgrade introduces a new versioned kind such as `@2` while `@1` stays unchanged to keep existing courses reproducible. The runner service operates as a separate loopback process with an in-memory queue so web requests never block behind a simulation lock.

## Documentation Map

The table maps each section of the Compass documentation.

| Section | Scope |
|---|---|
| [Architecture](architecture/index.md) | Package layout, dependency direction, and system boundaries. |
| [Compass Architecture](ARCHITECTURE.md) | Full contract between schemas, content packs, runner service, and web app. |
| [Runner Service](architecture/runner-service.md) | Registered runner kinds, loopback HTTP API, job queue, and Docker sandbox profiles. |
| [Web Application](architecture/web-application.md) | Next.js pages, loopback API routes, SQLite store, progress, and browser drafts. |
| [Content Packs](content/index.md) | Configuration, pack layout, manifest schemas, `compass` CLI, and track conversion. |
| [Interface](interface/index.md) | `@compass/ui` primitives, themes, semantic CSS roles, and workspace panes. |
| [Development](development/index.md) | Requirements, workspace commands, container tests, and documentation builds. |
