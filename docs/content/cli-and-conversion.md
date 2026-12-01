# Content CLI and Track Conversion

`@compass/content` exposes the `compass` command-line tool for pack listing, validation, and index compilation. `@compass/convert` provides a read-only migration tool that converts legacy Verilog and VHDL track repositories into Compass packs.

## `compass` CLI Commands

The `compass` binary (`packages/content/bin/compass.mjs`) provides three subcommands under `content`.

| Command | Options | Behavior |
|---|---|---|
| `compass content build` | `[--out <path>]` | Runs static checks on configured packs, then writes the content index and `content-assets/` atomically. Writes nothing when errors exist and removes unreferenced asset hashes. |
| `compass content check` | `[--static] [--source <dir>] [--item <slug>...] [<course-id>...]` | Runs static checks and, unless `--static` is set, submits dynamic test runs to the runner service. |
| `compass content list` | None | Lists configured packs, versions, statuses, item counts, and ordered items. |

`--source <dir>` checks packs under `<dir>`, or `<dir>` itself when it holds `course.toml`, instead of `compass.config.toml`. Repeated `--item <slug>` flags limit reporting and dynamic execution to specific items across the selected courses while static prerequisite validation still inspects the complete course order. Positional `<course-id>...` arguments filter to named courses.

Exit codes follow three states: `0` for success, `1` for validation errors or an unreachable runner service, and `2` for CLI usage errors.

## Static and Dynamic Validation

Static checks require no Docker daemon and no runner service. They verify manifest schemas, unique item UUIDs, unique course ids across packs, bounded file sizes, absence of symlinks, and distinct starter file roles up to 16 files. They also check registered environment and runner kinds, compatible runner languages, declared concepts and concept pages, relative Markdown links, and static SVG icons.

Static prerequisite checks verify that every prerequisite concept is taught by an earlier concept item. In a `draft` pack, an untaught prerequisite emits a warning so authors can convert items incrementally. In a `published` pack, an untaught prerequisite fails validation.

Static test inspection parses Python checks files as text without execution. Cocotb runners (`iverilog-cocotb@1`, `ghdl-cocotb@1`) require at least one `async def` test under `@cocotb.test()`. Native runners (`iverilog-native@1`, `ghdl-native@1`) require top-level synchronous `test_` functions without arguments or decorators. Every parsed test must map to one declared `[[task]]` entry when tasks exist, and hint headings must reference valid task ids at most once each.

Dynamic checks run against the runner service with a default client concurrency of `4` and a `10`-minute job timeout (`packages/content/src/dynamic.ts`). Items with blocking static errors in `manifest`, `files`, `design`, `tasks`, or pack-level `kinds` skip dynamic runs. For each eligible item, the CLI verifies three conditions:

- The reference solution passes every test.
- Every wrong solution compiles and fails a test. A simulator error without a test report fails the check.
- Every task stage passes its own task and every earlier task.

Dynamic runs assemble starter files with the solution replaced by the variant and every editable support file replaced by `reference/<name>`. JSON `SolutionBundle` variants override the solution file and their named editable support files.

## Track Converter CLI

`@compass/convert` (`tools/convert/src/cli.ts`) converts exercises from a legacy track repository (`tracks/{verilog,vhdl}/exercises/{concept,practice}/<slug>`) into Compass item folders, `course.toml`, and `syllabus.md`. It reads the source repository without writes and refuses an `--out` directory located inside `--from`.

```bash
npm run convert -w @compass/convert -- \
  --from <old repo> \
  --track <track> \
  --out <pack dir> \
  (--all | <slug>...)
```

Relative `--out` paths resolve against the Compass repository root (`compass.config.toml`). The command exits with `0` on full conversion, `1` if any exercise is refused or fails or a fatal error occurs, and `2` on invalid CLI arguments.

## Conversion Rules and Mapping

The converter reads `tracks/<track>/config.json`, per-exercise `.meta/config.json`, `.docs/{introduction,instructions,hints}.md`, `.meta/design.md` (written as `notes.md`), and `.meta/stages/`. It validates legacy runner names against a fixed mapping and refuses unknown or cross-language runners.

| Legacy Runner | Compass Runner Kind | Language | Default `design.schematic` |
|---|---|---|---|
| `icarus-cocotb-v1` | `iverilog-cocotb@1` | `verilog` | `true` |
| `icarus-native-v1` | `iverilog-native@1` | `verilog` | `false` |
| `ghdl-cocotb-v1` | `ghdl-cocotb@1` | `vhdl` | `true` |
| `ghdl-native-v1` | `ghdl-native@1` | `vhdl` | `false` |

Native items emit an item-level `runner` override and set `design.schematic = false` unless the source configuration explicitly enables a schematic. For VHDL exercises, the converter preserves `top_entity`, `source_order` as `sourceOrder`, and `.vhd`/`.vhdl` stage files. It copies stage snapshots only when attached to declared tasks and validates `.json` wrong and stage `SolutionBundle` files before output.

Source code, checks files, and JSON bundles copy byte for byte. Markdown files apply two label substitutions: `**Schematic**` becomes `**Circuit**`, and `**Waveforms**` becomes `**Waveform**`. Pack-owned icons survive reconversion because item `icon.svg` files and root `icon.svg` and `category-icon.svg` files remain untouched.

Generated `course.toml` manifests follow the legacy `learning_path` order, validate against `CourseManifest` and `ItemManifest`, and assign category `id = "rtl-design"` (`RTL design`). Full conversion sets `status = "published"`, and partial conversion keeps `"draft"`. The Verilog syllabus copies from `VERILOG_SYLLABUS.md`, and the VHDL syllabus copies from `tracks/vhdl/README.md` before `## Run and author`. `unlinkOutsideDocuments` removes external relative links so every pack remains self-contained.
