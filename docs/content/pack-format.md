# Pack Format

A Compass course pack is a self-contained folder that holds manifests, learner documentation, starter files, test checks, verification variants, and optional SVG icons. `@compass/content` validates every file against strict schemas in `@compass/schema` before it writes the content index.

## Directory Layout

Every pack keeps all course and exercise files under one root directory:

```text
<pack>/
  course.toml
  syllabus.md              # optional, named in course.toml
  icon.svg                 # optional course icon
  category-icon.svg        # optional category icon (requires [category])
  concepts/<slug>/
    introduction.md        # required if concepts/<slug>/ exists
    about.md               # required if concepts/<slug>/ exists
  items/<slug>/
    item.toml
    intro.md               # optional
    instructions.md        # required
    hints.md               # optional
    notes.md               # optional author notes; excluded from content index
    icon.svg               # optional item icon
    starter/               # solution file and support files (at most 16 files)
    checks/                # test file; never exposed to the browser
    reference/             # reference solution and reference editable support files
    wrong/                 # deliberately wrong solutions or .json SolutionBundle files
    stages/                # optional per-task reference snapshots or .json SolutionBundle files
```

Packs cannot contain symbolic links anywhere along a file path, and relative paths cannot escape the pack directory. The loader enforces strict UTF-8 decoding, removes any leading UTF-8 byte-order mark, and normalizes CRLF and CR line ends to LF for deterministic cross-platform builds.

## `course.toml` Schema

`CourseManifest` in `packages/schema/src/pack.ts` defines the root manifest of a pack.

| Field | Type and Constraints | Purpose |
|---|---|---|
| `id` | `namespace/name` lowercase slugs | Globally unique course identifier across packs. |
| `version` | Semver string | Pack version string. |
| `title` | String, 1–80 chars | Display title for catalog and course views. |
| `blurb` | String, 1–240 chars | Short course summary. |
| `language` | Slug | Editor syntax language, validated against runner languages. |
| `description` | Optional string, 1–600 chars | Extended plain text shown on the course page. |
| `environment` | Registered `Kind` | Workspace environment such as `code@1`. Required unless `in-development`. |
| `runner` | Registered `Kind` | Default test runner kind. Required unless `in-development`. |
| `circuit` | Optional registered `Kind` | Optional circuit synthesis runner kind. |
| `syllabus` | Optional filename | Markdown syllabus file at the pack root. |
| `status` | `"draft" \| "published" \| "in-development"` | Course lifecycle state. Defaults to `"draft"`. |
| `[category]` | Optional `{ id, title }` | Catalog grouping shared across packs with the same `id`. |
| `[editor]` | `{ indent }` integer 1–8 | Editor tab size and indent width. Defaults to `4`. |
| `[[concept]]` | Array of `{ slug, name }` | Every concept taught or required by items in the course. |
| `[[item]]` | Array of `{ slug, prerequisites }` | Ordered exercise list. Empty only for `in-development` courses. |
| `[[stage]]` | Array of `{ id, name }` | Named stages that group planned items. |
| `[[planned]]` | Array of `{ slug, title, blurb, kind, stage? }` | Planned exercises listed on the course page. |

## `item.toml` Schema

The directory name under `items/` serves as the item slug, and `ItemManifest` validates `item.toml`.

| Field | Type and Constraints | Purpose |
|---|---|---|
| `id` | UUID | Permanent identifier used as the primary key for progress and drafts. |
| `title` | String, 1–80 chars | Exercise title displayed in the course and workspace. |
| `topic` | Optional string, 1–80 chars | Plain technical topic label. |
| `blurb` | String, 1–240 chars | Short exercise summary. |
| `kind` | `"concept" \| "practice"` | Distinguishes concept-teaching items from practice items. |
| `concepts` | Non-empty slug array | Concepts taught (`concept`) or practiced (`practice`). |
| `difficulty` | Optional integer 1–10 | Optional difficulty rating. |
| `status` | `"active" \| "beta" \| "wip" \| "deprecated"` | Item lifecycle state. Defaults to `"active"`. |
| `runner` | Optional registered `Kind` | Overrides the course default test runner for this item. |
| `[design]` | `top`, `sourceOrder?`, `solution`, `support`, `editable`, `schematic` | Top module or entity name, optional HDL analysis order, starter file roles, and circuit toggle (default `true`). |
| `[checks]` | `file`, `reference`, `wrong` | Checks file in `checks/`, reference file in `reference/`, and wrong variants in `wrong/`. |
| `[[task]]` | Optional array of `{ id, tests, stage? }` | Explicit task map with contiguous ids from `1`, test names, and optional stage file in `stages/`. |

When an item lists files in `design.editable`, `reference/` must include a reference version of each editable support file under the same filename.

## Explicit and Implicit Tasks

Items with explicit `[[task]]` blocks split `instructions.md` and `hints.md` at `## N. Title` headings outside fenced code blocks. Text before the first task heading forms the exercise preamble or general hints. Every task heading in `instructions.md` must match a declared `[[task]]` id, and every test defined in `checks/` must map to exactly one task.

Items without `[[task]]` blocks evaluate as a whole and still represent one task in the index and workspace. During compilation, `@compass/content` inserts one implicit task with `id: 1`, `title` equal to the item title, `instructions: ""`, `tests: []`, and `implicit: true`. The pack files and item revision do not change. When the learner runs that task, the web server sends a job with no task map and no task selection. The full run verdict then applies to task 1. Content checks expect no stage files and forbid task headings in `instructions.md` when `[[task]]` is absent.

## Multi-File `SolutionBundle` Files

A `.json` file listed in `checks.wrong` or in a task `stage` represents a multi-file variant validated against `SolutionBundle`:

```json
{
  "source": "// replacement text for design.solution",
  "sourceFiles": {
    "editable_helper.v": "// replacement text for an editable support file"
  }
}
```

The `source` string replaces `design.solution`, and each key in `sourceFiles` must appear in `design.editable`. Any other editable support file falls back to its file in `reference/`. Strict validation rejects unknown keys. Non-JSON files in `wrong/` and `stages/` replace only `design.solution`. Solution bundles stay author-only test data and never enter `.compass/content-index.json`.

## Courses in Development

A course with `status = "in-development"` represents a curriculum plan without playable exercises. It contains `course.toml` and optional icons, omits `[[item]]` entries and the `items/` directory, and may omit `environment` and `runner`. Any runner or environment kind that it does name must still exist in the registry.

Planned items declare `slug`, `title`, `blurb`, `kind`, and an optional `stage` that names a declared `[[stage]]` id. Stage ids and planned slugs are unique, and a planned slug cannot collide with an item slug. The web catalog marks the course with an `"In development"` label. The course page renders planned items grouped by stage, and requests to `/courses/[namespace]/[course]/[item]` return `404`.

## File Size Limits

`@compass/content` and `@compass/schema` enforce fixed byte and count bounds when packs load.

| Resource | Limit | Constant |
|---|---|---|
| Manifests (`course.toml`, `item.toml`) | `64 KiB` | `LIMITS.manifestBytes` |
| Markdown files | `256 KiB` | `LIMITS.markdownBytes` |
| Starter, reference, wrong, stage, and bundle text fields | `64 KiB` | `SOURCE_LIMITS.fileBytes` |
| Checks file | `256 KiB` | `SOURCE_LIMITS.checksBytes` |
| Starter files per item | `16` files | `SOURCE_LIMITS.files` |
| Total bytes read per pack | `32 MiB` | `LIMITS.packBytes` |
| SVG icon file | `256 KiB` | `ICON_LIMIT_BYTES` |

## Static SVG Icon Rules

Packs may include optional `icon.svg` files at the pack root and inside each item folder, plus `category-icon.svg` at the pack root when `[category]` is present. When multiple packs share a `[category].id`, the first pack in source order supplies the category icon.

`checkIcon` in `packages/content/src/icons.ts` inspects every SVG file as plain text and never runs or renders it. Each icon must stay within `256 KiB`, use `svg` as the root element, and declare a positive square `viewBox`. A missing `xmlns="http://www.w3.org/2000/svg"` attribute produces a warning.

Validation rejects `<script>`, `<foreignObject>`, `<image>`, any `on*` event handler attribute, `<!DOCTYPE` or entity declarations, and non-XML processing instructions. It also rejects `javascript:` or `data:` references, `@import`, CSS backslash escapes, `attributeName="href"`, and any `href` or `url(...)` value outside an in-file `#id`.

During compilation, `@compass/content` writes each icon to `<index-dir>/content-assets/<sha256>.svg` and deletes unreferenced files. The web server serves icons at `/content-assets/<name>` with `Cache-Control: public, max-age=31536000, immutable`, `X-Content-Type-Options: nosniff`, and `Content-Security-Policy: default-src 'none'; style-src 'unsafe-inline'; sandbox`.
