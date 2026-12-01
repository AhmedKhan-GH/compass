# Web Application

The web application (`@compass/web`) is a Next.js App Router server in `apps/web/` on `127.0.0.1:3100`. It serves the course catalog, course pages, exercise workspace, content assets, and loopback API routes. It stores learner runs, cached circuits, and completion state in a local SQLite database and submits jobs to `@compass/runner` through `@compass/runner-client`.

```mermaid
flowchart LR
    browser["Browser"] <-->|HTML and JSON| next["@compass/web (127.0.0.1:3100)"]
    next -->|reads views| index[".compass/content-index.json"]
    next <-->|SQLite WAL| db[".compass/compass.db"]
    next <-->|runner-client| runner["@compass/runner (127.0.0.1:3101)"]
```

Runtime dependencies of the Compass web application.

## App Router Pages

Four App Router entries serve all learner views and static pack icons. Only `apps/web/src/server/content.ts` reads `.compass/content-index.json`. It converts indexed records to `CourseView` and `ItemView` objects before page components receive them.

| Route | File | Role |
|---|---|---|
| `/` | `apps/web/src/app/page.tsx` | Course catalog grouped by category with exercise counts, progress meters, and `"In development"` tags. |
| `/courses/[namespace]/[course]` | `apps/web/src/app/courses/[namespace]/[course]/page.tsx` | Course overview, progress meter, and tabs for exercises, concepts, syllabus, and planned items by stage. |
| `/courses/[namespace]/[course]/[item]` | `apps/web/src/app/courses/[namespace]/[course]/[item]/page.tsx` | Exercise workspace in the `code@1` environment. Returns `404` for `in-development` courses. |
| `/content-assets/[name]` | `apps/web/src/app/content-assets/[name]/route.ts` | Serves SHA-256-named SVG icons from `.compass/content-assets/` with immutable caching and strict CSP. |

Icon responses set `Content-Type: image/svg+xml`, `Cache-Control: public, max-age=31536000, immutable`, `X-Content-Type-Options: nosniff`, and `Content-Security-Policy: default-src 'none'; style-src 'unsafe-inline'; sandbox`.

## Loopback API Routes

Every API route under `apps/web/src/app/api/` calls `assertLocalRequest` before it processes a request. That guard accepts only loopback hostnames (`localhost`, `127.0.0.1`, or `[::1]`), verifies that any `Origin` header matches the request origin, and rejects requests where `Sec-Fetch-Site` is `cross-site` with `403 forbidden`. JSON request bodies require `Content-Type: application/json` and cannot exceed `1 MiB` (`BODY_LIMIT_BYTES`). All API JSON responses set `Cache-Control: no-store`.

In the table, `{c}` represents `/api/courses/[namespace]/[course]`.

| Endpoint | Request or Query Parameters | Response |
|---|---|---|
| `POST {c}/items/[item]/runs` | `StartRunRequest` (`files`, optional `taskId`, optional `submit`) | `202 { run: RunRecord }` |
| `GET {c}/items/[item]/runs` | `?cursor=<seq>` (page size `20`) | `200 RunHistoryPage` (`runs`, `total`, `nextCursor`) |
| `GET /api/runs/[id]` | `?wait=<ms>&state=<JobState>&position=<int>` | `200 { run: RunRecord }` |
| `POST {c}/items/[item]/circuit` | `StartCircuitRequest` (`files`) | `202 { circuit: CircuitRecord }` |
| `GET /api/circuits/[id]` | `?wait=<ms>&state=<JobState>` | `200 { circuit: CircuitRecord }` |
| `GET {c}/progress` | None | `200 CourseProgress` |
| `POST {c}/items/[item]/reset` | None | `200 { progress: ItemProgress }` |
| `GET /api/runner` | None | `200 RunnerHealth` or `503 runner-unavailable` |

A `POST` run request validates submitted filenames and byte sizes against editable item files and merges them over starter files. The handler then persists a `queued` row in SQLite, submits a `TestJobRequest` to the runner service, and returns `202` immediately. A `GET /api/runs/[id]` request for a non-terminal run observes the runner job with `?wait` long-polling and writes the terminal result, task verdicts, and completion row inside one SQLite transaction.

`StartRunRequest` rejects `taskId` combined with `submit: true`. A test run checks either all tests or one task, while a submission runs all tests and marks the item completed when all tests pass. Each `TestResult` exposes `test_code` for that single test function, but the full checks file never leaves the server.

## Local SQLite Store

The server persists local learner data with `better-sqlite3` at `<COMPASS_DATA_DIR>/compass.db` (default `.compass/compass.db`). `openDatabase` creates the directory with mode `0700` and sets the database file mode to `0600`. It enables `WAL` journal mode, sets `synchronous = FULL` and `foreign_keys = ON`, and runs forward migrations up to schema version `1` (`user_version`).

All records key on `course_id` and item UUID (`item_id`) rather than slug alone, so a slug change preserves history. The database holds four tables.

| Table | Primary Key or Uniqueness | Retention and Storage Bounds |
|---|---|---|
| `runs` | `seq` (`AUTOINCREMENT`), unique `id` | Keeps latest `100` runs per item (`RUNS_KEPT_PER_ITEM`) plus runs needed for current-revision progress or completions. Truncates `log` tail to `32 KiB`, `waveform` head at line boundary to `512 KiB`, and error `message`/`diagnostics` to `32 KiB`. |
| `circuits` | `seq` (`AUTOINCREMENT`), unique `(course_id, item_id, revision, runner, source_hash)` | Keeps latest `20` circuits per item (`CIRCUITS_KEPT_PER_ITEM`). Reuses cached rows that are open, `succeeded`, or `failed` with `kind === "design"`. Rejects circuits larger than `3 MiB` (`CIRCUIT_BYTES`). |
| `item_state` | `(course_id, item_id)` | Holds `reset_seq` and `reset_at`. Reset advances `reset_seq` to the latest run sequence number without deleting historical rows in `runs`. |
| `completions` | `(course_id, item_id, revision)` | Records the first passing submission (`run_id`, `completed_at`) per revision. Reset deletes all completion rows for that item. |

If the runner service restarts or forgets an active job, `observeJob` settles the stored run or circuit as `failed` with error kind `"unavailable"`.

## Revision-Scoped Progress and Browser Drafts

Progress calculation (`deriveItemProgress` in `apps/web/src/server/progress.ts`) inspects only runs for the item's current `revision` whose sequence number exceeds `item_state.reset_seq`. Each task receives its status (`"untested"`, `"passed"`, or `"failed"`) from the latest run that covered it, while item status transitions across `"not-started"`, `"in-progress"`, and `"completed"`.

Item revision hashes exclude course order, slug, difficulty, prerequisites, and icon. As a result, a new course order keeps existing learner progress intact. A change to instructions, starter files, checks, or the effective runner changes the revision and starts fresh progress for the updated exercise.

Uncommitted editor changes live in the browser under `window.localStorage` rather than SQLite. `useDraft` stores editable files (`design.solution` and `design.editable`) under the key `compass:draft:<courseId>:<itemId>:<revision>` with a `250` ms write debounce and flushes pending edits on `pagehide`. When the draft matches starter files exactly, the client removes the storage key. The workspace status bar reflects the persistence state as `"Starter"`, `"Draft saved"`, or `"Draft not saved"`.
