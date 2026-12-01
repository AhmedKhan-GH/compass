# Compass Architecture

Compass is a technical skill practice platform. A course is an ordered list of short exercises. The learner edits source files in the browser, and a sandboxed runner checks each task. Published courses cover RTL design with Verilog and VHDL, and an in-development plan covers SystemVerilog.

This document is the contract between the parts. The types it names live in `packages/schema` and form the single definition. When this document and the types disagree, fix both in the same commit.

## Core Design Rules

1. **Courses are data.** The site holds no course-specific code. It knows the content schemas, the installed environment kinds, and the runner kinds. A new course never changes `apps/web`.
2. **Only `packages/content` reads packs.** The web application never opens `content/`. The build compiles every pack into one content index, and the web application reads only that index.
3. **The site never runs pack code.** Checks execute only inside the runner service containers.
4. **Runners and environments are versioned.** A course names them, for example `iverilog-cocotb@1`. A tool upgrade adds `@2`, while `@1` stays unchanged so older courses keep the same behavior.
5. **The runner is a separate service with a job queue.** A web request never waits on a simulation behind a lock.

## Layout

```text
apps/web/                 the Next.js site (App Router)
  src/app/                pages and API routes
  src/server/             server-only code: index access, the store, the runner client calls
  src/components/         the site components, composed from packages/ui
  src/lib/                browser-side logic: VCD parsing, drafts
packages/schema/          the contracts: pack manifests, the content index, the runner API, the web API
packages/content/         the source layer, the pack loader, the validator, the index compiler, the compass CLI
packages/runner-client/   a typed HTTP client for the runner service
packages/ui/              interface components on the Sternbild tokens
services/runner/          the runner service: the HTTP API, the queue, the sandbox, the images
  images/iverilog-cocotb-1/      the Verilog test image
  images/yosys-digitaljs-1/      the Verilog circuit image
  images/iverilog-native-1/      native Verilog testbenches
  images/ghdl-cocotb-1/          VHDL cocotb tests
  images/ghdl-native-1/          native VHDL testbenches
  images/ghdl-yosys-digitaljs-1/ VHDL circuits
content/                  the course packs kept in this repository
  verilog/
  vhdl/
  systemverilog/
tools/convert/            the converter from the legacy exercise format to an item folder
vendor/sternbild/1.0.0/   the pinned release of the Sternbild style guide
compass.config.toml       the content sources and the runner address
.compass/                 build output and local data (ignored by git): the content index, the SQLite store
```

Dependencies point one way. `packages/schema` depends on no workspace package. `packages/content`, `packages/runner-client`, `services/runner`, and `tools/convert` depend on `packages/schema`, while `packages/ui` depends on no workspace package. `apps/web` depends on `packages/schema`, `packages/runner-client`, and `packages/ui`. `apps/web` never imports `packages/content` or `services/runner`.

## Configuration

`compass.config.toml` at the repository root defines content sources and the runner address:

```toml
[[content.source]]
kind = "local"
path = "content"

[runner]
url = "http://127.0.0.1:3101"
```

A source kind turns a source entry into pack directories on disk. Only `local` exists in this release. Every direct child of `path` that holds a `course.toml` file is a pack. Future kinds (`git`, `url`, `atlas`) can fetch into a cache directory and yield pack directories in the same way. Nothing after the source layer knows where a pack came from.

Environment variables override `compass.config.toml`. `COMPASS_RUNNER_URL` overrides the runner base URL, and `COMPASS_RUNNER_PORT` sets the service port. `COMPASS_CONTENT_INDEX` sets the index path (default `.compass/content-index.json`), and `COMPASS_DATA_DIR` sets the local data directory (default `.compass/`). Relative paths resolve against the repository root. If `COMPASS_RUNNER_PORT` is set without `COMPASS_RUNNER_URL`, the content CLI client also uses that port on the configured host.

## Course Pack

```text
content/verilog/
  course.toml
  syllabus.md
  concepts/<slug>/introduction.md, about.md
  items/<slug>/
    item.toml
    intro.md            optional; the concept introduction shown with the exercise
    instructions.md     the story and the tasks
    hints.md            optional
    starter/            the files the learner starts from: the solution file and any support files
    checks/             the test file; runs only in the runner
    reference/          the exemplar (concept items) or example (practice items) solution
    wrong/              deliberately wrong solutions; each must fail
    stages/             optional; the reference after each task, for concept items
    notes.md            optional author notes; never compiled into the index
    icon.svg            optional; the item icon
  icon.svg              optional; the course icon
  category-icon.svg     optional; the icon of the course category
```

A pack is self-contained, and nothing in it refers to a file outside its directory.

### `course.toml`

```toml
id = "sternbild/verilog"          # namespace/name, lower-case slugs
version = "0.1.0"                 # semver of the pack
title = "RTL design with Verilog"
blurb = "One plain sentence."
language = "verilog"              # the editor language
environment = "code@1"
runner = "iverilog-cocotb@1"
circuit = "yosys-digitaljs@1"     # optional; omit for a course with no circuit view
syllabus = "syllabus.md"          # optional
status = "draft"                  # "draft", "published" or "in-development"; see below

[category]                        # optional; the catalog groups courses by category
id = "rtl-design"                 # courses in different packs share a category by using the same id
title = "RTL design"

[editor]
indent = 4

[[concept]]                       # every concept the course teaches or requires
slug = "constants"
name = "Constants"

[[item]]                          # the ordered exercise list
slug = "drive-high"
prerequisites = []                # concept slugs the learner should have met first
```

### `item.toml`

The directory name of an item is its slug.

```toml
id = "9a2fa263-5ac6-47ef-9388-b845860ca190"   # a UUID that never changes; progress is keyed by it
title = "First Light"
topic = "Drive high"              # optional; the plain subject
blurb = "Give a museum exhibit its first always-on power indicator."
kind = "concept"                  # "concept" or "practice"
concepts = ["constants"]          # taught (concept) or practiced (practice)
difficulty = 1                    # optional, 1 to 10
status = "active"                 # "active", "beta", "wip" or "deprecated"
runner = "iverilog-native@1"      # optional; overrides the course test runner

[design]
top = "top_module"                # the top module or VHDL entity name
solution = "top_module.v"         # the file in starter/ that the learner edits
support = []                      # optional; other files in starter/, read-only unless listed in editable
sourceOrder = ["top_module.v"]    # optional; HDL analysis order, every HDL source exactly once
editable = []                     # optional; support files the learner may edit
schematic = true                  # optional, default true; false hides the circuit view

[checks]
file = "test_output.py"           # in checks/
reference = "exemplar.v"          # in reference/; replaces the solution file
wrong = ["low.v"]                 # in wrong/; each replaces the solution file and must fail

[[task]]                          # optional; without tasks the item is checked as a whole
id = 1                            # contiguous from 1, in order
tests = ["output_port_is_one_bit"]
stage = "task_1.v"                # optional; in stages/: the reference after this task
```

When an item has editable support files, `reference/` holds a file of the same name for each one.

A `.json` entry in `checks.wrong` or a task `stage` is a multi-file solution bundle validated against `SolutionBundle`: `{"source": "solution text", "sourceFiles": {"editable-file.v": "replacement text"}}`. Its `source` replaces the solution file, and each `sourceFiles` key must name an editable support file. Other editable files use their reference versions, and no other keys are allowed. Non-JSON wrong and stage files replace only the solution file. The converter preserves legacy JSON bundles byte for byte, and JSON is never passed to the compiler as HDL. Bundles remain author-only data and never enter the content index.

An item without `[[task]]` runs as a whole and still counts as one task. The build inserts one implicit task in the index with `id` 1, the item title, `implicit: true`, an empty test list, and empty task text. The pack files and item revision do not change. The interface shows that item as one task. When the learner runs that task, the web application sends a job with no task map and no task selection. The full run verdict then becomes the task verdict. The content check expects no stage file and no task instruction heading for an implicit task.

Task titles and task text come from `instructions.md`. Each `## N. Title` heading starts task `N`, and the text before the first heading forms the preamble. The headings must match the `[[task]]` ids. `hints.md` splits in the same way.

### Courses in Development

A course with `status = "in-development"` is a plan. It has a `course.toml` file and may include icons, but it has no `[[item]]` entries, no `items/` folder, and no requirement for `environment` or `runner`. Any kind that it does name must still exist in the registry. It lists planned work as plain data:

```toml
status = "in-development"
description = "A few plain sentences for the course page."   # optional, for any course

[[stage]]
id = "signals-and-decisions"
name = "Signals and decisions"

[[planned]]
slug = "drive-high"
title = "First Light"
blurb = "Give a museum exhibit its first always-on power indicator."
kind = "concept"
stage = "signals-and-decisions"                               # optional; must be a declared stage
```

The catalog shows an in-development course with the label `"In development"`. Its course page lists the planned exercises by stage, and none of them open or run. Every other course requires `environment`, `runner`, and at least one `[[item]]`. Any course may carry `[[stage]]` and `[[planned]]` entries so a draft can list upcoming work. Stage ids and planned slugs are unique, and a planned slug cannot duplicate an item slug.

### Icons

Icons are course data. A pack may hold `icon.svg` at its root for the course, `category-icon.svg` at its root for the category, and `icon.svg` in each item folder. Each icon is optional, and the interface shows a placeholder tile when an icon is absent. No separate category file exists outside packs. A category comes from the `[category]` table of courses that name it. When multiple packs share a category id, the first pack in source order supplies the category icon.

An icon must be an SVG file of at most 256 KiB with a positive square `viewBox`. It must omit `script`, `foreignObject`, `image`, event handler attributes (`on*`), and document type or entity declarations. It must also omit `@import`, CSS escapes, `javascript:` or `data:` references, `attributeName="href"`, and any `href` or `url(...)` outside `#id`. The check reads the SVG file as text.

### `compass content check` Rules

The static checks run without a runner service:

- Both manifests parse and validate, ids, slugs, and versions are well formed, and item ids are unique in the pack.
- Every file named in a manifest exists, no path leaves the pack, symlinks are forbidden, and file sizes stay within limits.
- The course environment, test runner, and circuit runner exist in the `packages/schema` registry.
- Every concept named by an item is declared in `course.toml`, and every declared concept with a directory includes `introduction.md` and `about.md`.
- Every prerequisite is a declared concept taught by an earlier concept item. In a `draft` pack, an untaught prerequisite produces a warning so authors can convert exercises incrementally.
- Task headings in `instructions.md` match the `[[task]]` ids, every test in the checks file maps to exactly one task, and every mapped test exists.
- Relative links in Markdown files resolve inside the pack.
- The course language is accepted by every course and item runner, and course ids are unique across packs.
- File roles in an item are distinct, and an item has at most 16 starter files.
- A cocotb checks file defines at least one `async def` test under `@cocotb.test()`. A native runner checks file defines synchronous top-level `test_` functions without arguments or decorators. The check reads Python as text and never executes it.
- Hint headings name existing tasks at most once each, and task headings without any `[[task]]` declaration produce an error.
- Unreferenced files and declared concepts with no teaching item produce warnings.

The dynamic checks submit jobs to the runner service:

- The reference solution passes every test.
- Every wrong solution compiles and fails a test. A run that stops with an error and no test report does not count as a test failure.
- Each task stage passes the tests of its task and every earlier task.

Every dynamic run uses starter files with the solution file replaced. When an item declares editable support files, every run replaces each editable support file with `reference/<name>`. Thus a non-JSON wrong solution differs from the reference only in the solution file, while a JSON `SolutionBundle` replaces the solution file and its named editable support files.

`compass content check --static` runs only the static checks. Repeated `--item <slug>` options select a batch across the selected courses. Prerequisite validation still uses the full course order, and only the selected items appear in the report and runner submissions. An unknown slug produces an error. CI runs the full check on `content/`.

## Content Index

`compass content build` writes `.compass/content-index.json` using the `ContentIndex` schema in `packages/schema`. For every course, it stores manifest fields, the syllabus, and concept pages. For every item, it stores Markdown text, tasks, starter files, checks file, and a `revision` SHA-256 digest over everything that affects a run or learner instructions. It omits references, wrong solutions, stages, and `notes.md`.

The item revision covers the item id, title, topic, blurb, kind, concepts, design, task map, intro, instructions, hints, starter files, checks file, and effective test runner kind. It excludes slug, status, difficulty, prerequisites, and icon. Thus a new course order does not reset learner progress.

The checks file stays in the index because the runner is content-agnostic and receives the checks with each job. Checks must never reach the browser. Only `apps/web/src/server/content.ts` reads the index, and it returns `CourseView` and `ItemView` objects without `checks` to pages and API routes.

Icons are written beside the index in `.compass/content-assets/` as `<sha256>.svg`, and the index stores the filename in `icon`. The build removes unreferenced assets. The site serves icons at `/content-assets/<name>` as immutable files with a strict content security policy (`default-src 'none'; style-src 'unsafe-inline'; sandbox`). Pages render icons with `<img>` rather than inline SVG so internal gradient and filter ids never collide.

The content index is deterministic, and identical packs produce identical bytes.

## Runner Kinds and Environments

The registry in `packages/schema/src/registry.ts` lists every runner kind and environment kind known to this installation.

| Kind | Purpose | Image | Tools |
|---|---|---|---|
| `iverilog-cocotb@1` | test | `compass/iverilog-cocotb:1` | Python 3.12, Icarus Verilog 11.0, cocotb 2.0.0 |
| `yosys-digitaljs@1` | circuit | `compass/yosys-digitaljs:1` | Yosys 0.23, yosys2digitaljs 0.10.3 |
| `iverilog-native@1` | test | `compass/iverilog-native:1` | Python 3.12, Icarus Verilog 11.0-1.1+b1, native testbenches |
| `ghdl-cocotb@1` | test | `compass/ghdl-cocotb:1` | Python 3.12, GHDL 2.0.0+dfsg-6.2, cocotb 2.0.0 |
| `ghdl-native@1` | test | `compass/ghdl-native:1` | Python 3.12, GHDL 2.0.0+dfsg-6.2, native testbenches |
| `ghdl-yosys-digitaljs@1` | circuit | `compass/ghdl-yosys-digitaljs:1` | GHDL 2.0.0+dfsg-6.2, Yosys 0.23-6, yosys2digitaljs 0.10.3 |

| Environment | Panes |
|---|---|
| `code@1` | `instructions`, `editor`, `results`, `waveform`, `circuit` |

The image tag number matches the kind version. A released runner image never changes in a way that alters results. A tool upgrade adds a new directory under `services/runner/images/` and a new registry entry such as `@2`.

## Runner Service

The runner service is a standalone Node HTTP server in `services/runner`. It listens only on `127.0.0.1` (default port `3101`) with no authentication, and it never binds to another network interface.

### Runner API

All request and response bodies use JSON, with types defined in `packages/schema/src/runner.ts`.

| Request | Response |
|---|---|
| `GET /v1/health` | `200 RunnerHealth` with runner image availability and queue counts |
| `POST /v1/jobs` with `JobRequest` | `202 { job: Job }`, `400` for an invalid request, `415` without `application/json`, `429` when full |
| `GET /v1/jobs/:id` | `200 { job: Job }` or `404` when unknown or expired. Supports `?wait=<ms>` up to `30000` |
| `DELETE /v1/jobs/:id` | `200 { job: Job }` and cancels a queued or running job |

A `GET /v1/jobs/:id?wait=<ms>` request without `state` waits until the job reaches a terminal state or the timeout expires. A caller that tracks every step passes `&state=<state>` and, while queued, `&position=<n>`. The server then returns as soon as the job differs from the last seen state or queue position. Thus repeated calls observe `queued` positions, `running`, and the terminal state without a fixed polling interval.

Errors use the shape `{ error: { code, message } }`. `POST /v1/jobs` requires `Content-Type: application/json` (`415` otherwise) to block cross-site form submissions. Requests that fail launcher checks, such as a missing solution file or an undeclared task id, return `400` at submission time.

A `JobRequest` carries all inputs for the run: runner kind, top module or entity, source files, and optional `sourceOrder`. Test jobs also carry the checks file, task map, and optional task selection. The service never reads packs or the content index. When supplied, `sourceOrder` lists every HDL source file once and flows from the item design through the index to test and circuit jobs. Native graders import `nebula_native` inside the container image, and the host never imports that helper.

### Job States

```text
queued ──▶ running ──▶ succeeded     the sandbox produced a valid result (tests may have failed)
   │          ├──────▶ failed        the run could not produce a result: see job.error.kind
   └──────────┴──────▶ cancelled
```

The states `succeeded`, `failed`, and `cancelled` are terminal. A test job result holds a `RunReport` (`pass`, `fail`, or `error`), the simulation log, an optional VCD waveform, the image id, and duration. A circuit job result holds the DigitalJS circuit object, ports, warnings, image id, and duration. `job.error.kind` is one of `unavailable`, `timeout`, `execution`, `invalid-result`, or `design`. Test images stop simulations after 10 seconds and return an `error` report. The container launcher enforces a 20-second wall-clock timeout that produces `timeout`.

### Job Queue

The queue runs in memory in first-in, first-out order with a fixed worker count (default `2`, configured by `COMPASS_RUNNER_CONCURRENCY` from `1` to `64`). It caps queued jobs at `32` and retains finished jobs for `10` minutes. Jobs do not survive a runner restart. The web application marks any job unknown to the runner as `failed` with `unavailable`.

### Docker Sandbox

Each job runs in a fresh Docker container with `--rm`, `--pull never`, `--init`, `--network none`, `--cpus 1`, `--pids-limit 64`, `--read-only`, `--cap-drop ALL`, `--security-opt no-new-privileges`, and `--user 65534:65534`. Memory has no swap: `256m` for test profiles and `512m` for the circuit profile. File-size ulimits are `1 MiB` for Icarus test jobs, `8 MiB` for GHDL test jobs, and `4 MiB` for circuit jobs. `/tmp` mounts as a `64m` `tmpfs` (`exec` enabled for GHDL test images because the GCC backend runs an elaborated native binary).

The input directory mounts read-only at `/solution`, and one writable output directory mounts at `/output`. After completion, timeout, or cancellation, the launcher removes the container with `docker rm -f` and deletes temporary directories. Output files (`results.json`, `simulation.log`, `waveform.vcd`, `result.json`) use size-bounded reads with `O_NOFOLLOW` and `O_NONBLOCK` to reject symlinks and special files. The service validates every report against its schema before it returns a response.

## Web Application

### Pages

| Route | Page |
|---|---|
| `/` | Course catalog grouped by category |
| `/courses/[namespace]/[course]` | Course overview with exercises, concepts, syllabus, and planned items |
| `/courses/[namespace]/[course]/[item]` | Exercise workspace in the course environment |
| `/content-assets/[name]` | Static SVG icon from the content index assets |

### Web API

Request and response types live in `packages/schema/src/web.ts`. In the table, `{c}` stands for `/api/courses/[namespace]/[course]`.

| Request | Response |
|---|---|
| `POST {c}/items/[item]/runs` with `StartRunRequest` | `202 { run: RunRecord }` |
| `GET {c}/items/[item]/runs?cursor=` | `200 RunHistoryPage` |
| `GET /api/runs/[id]` | `200 { run: RunRecord }`. Supports `?wait=<ms>`, `&state=`, and `&position=` |
| `POST {c}/items/[item]/circuit` with `StartCircuitRequest` | `202 { circuit: CircuitRecord }` |
| `GET /api/circuits/[id]` | `200 { circuit: CircuitRecord }`. Supports `?wait=<ms>` and `&state=` |
| `GET {c}/progress` | `200 CourseProgress` |
| `POST {c}/items/[item]/reset` | `200 { progress: ItemProgress }` |
| `GET /api/runner` | `200 RunnerHealth`, or `503` when the runner is unreachable |

A run request validates submitted file names and sizes against the item, inserts a `queued` run record, submits a job to the runner, and returns `202` immediately. A read of a non-terminal run queries the runner and writes the terminal result and updated progress in one database transaction. The browser tracks updates with `?wait`.

A run has kind `test` (all tests or one task) or `submission` (all tests, where a pass completes the item). Progress derives from stored runs that match the item current `revision`.

### Local Store

The web application stores local state in SQLite (`better-sqlite3`) at `.compass/compass.db` (or `<COMPASS_DATA_DIR>/compass.db`) for one local learner with no user accounts. Records key on `course_id` and item UUID (`item_id`), so a slug change keeps history. Drafts stay in browser `localStorage`.

The store retains the latest `100` runs per item and preserves runs referenced by active progress. It stores up to `32 KiB` of log tail and `512 KiB` of waveform head, and caches up to `20` circuits per item. A reset advances `reset_seq` in `item_state` and clears rows in `completions` while history stays intact.

Each `TestResult` carries `test_code` for that single test function, and the workspace displays it. The full checks file never appears in a web response. Every API route verifies that the request host is a loopback address (`localhost`, `127.0.0.1`, or `[::1]`), `Origin` matches when present, and `Sec-Fetch-Site` is not `cross-site`.

## Interface

`packages/ui` uses only semantic Sternbild CSS role names (`--sb-surface`, `--sb-text`, `--sb-accent`, and state roles) and never hardcodes raw color values outside theme files. `apps/web/scripts/sync-assets.mjs` verifies `vendor/sternbild/1.0.0/SHA256SUMS` and copies Sternbild assets, theme stylesheets, DigitalJS, ELK, and Source Code Pro into `apps/web/public/` before `dev` and `build`.

The interface follows a dense workstation layout of docked panes with square corners and 1 px structural rules. The main subject of each view occupies most of the window. Controls use concise noun-phrase labels, and interface surfaces omit explanatory sentences.

## Conversion

`tools/convert` converts exercises from a legacy track repository (`tracks/{verilog,vhdl}/exercises/{concept,practice}/<slug>`) into Compass item folders and generates `course.toml` in `learning_path` order. The converter only reads the source repository and never modifies it.

`--all` converts the entire track. The converter maps legacy cocotb and native runner identifiers to registered Compass runner kinds and preserves VHDL top entities and `sourceOrder`. It copies stage files with the solution extension or `.json` only when attached to declared tasks. Native items override the course runner and disable the circuit pane unless source configuration enables it.

Code, checks, and JSON solution bundles copy byte for byte. Markdown files apply interface label substitutions (`**Schematic**` to `**Circuit**`, `**Waveforms**` to `**Waveform**`). Pack-owned icons survive reconversion. Full track conversion sets `status = "published"`, while partial conversion keeps `"draft"`. The Verilog syllabus comes from `VERILOG_SYLLABUS.md`, and the VHDL syllabus comes from `tracks/vhdl/README.md` before `## Run and author`. Relative syllabus links lose their targets so packs remain self-contained.

## Checks and CI

`npm run check` executes lint, typecheck, and unit tests without Docker. `npm run test:docker` executes container-backed runner tests. The CI workflow runs `check`, then builds the runner images, starts the runner service, runs `npm run test:docker`, and runs `compass content check` on `content/`.
