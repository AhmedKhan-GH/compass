---
kind: index
---

# Content Packs

Courses in Compass exist as self-contained directory packs read only by `@compass/content`. The content compiler validates every pack and writes a deterministic `.compass/content-index.json` file alongside SHA-256-named SVG icons in `.compass/content-assets/`.

```mermaid
flowchart LR
    cfg["compass.config.toml"] --> cli["@compass/content"]
    packs["content/* packs"] --> cli
    cli --> idx[".compass/content-index.json"]
    cli --> assets[".compass/content-assets/"]
    cli <-->|dynamic checks| runner["@compass/runner"]
```

Content discovery, validation, and compilation pipeline.

## Root Configuration

`compass.config.toml` at the repository root declares content sources and the default runner service address:

```toml
[[content.source]]
kind = "local"
path = "content"

[runner]
url = "http://127.0.0.1:3101"
```

Only `kind = "local"` (`LocalSource`) exists in this release. `@compass/content` scans each configured `path` and treats every direct non-hidden, non-symlink child directory that holds a `course.toml` file as a course pack.

## Environment Variable Overrides

Five environment variables override configuration file defaults across `@compass/content`, `@compass/runner-client`, `@compass/runner`, and `@compass/web`. Relative paths resolve against the repository root.

| Variable | Default | Scope and Effect |
|---|---|---|
| `COMPASS_RUNNER_URL` | `http://127.0.0.1:3101` | Overrides `[runner].url` in `@compass/content`, `@compass/runner-client`, and `@compass/web`. |
| `COMPASS_RUNNER_PORT` | `3101` | Sets the listening port for `@compass/runner`. In `@compass/content`, overrides the client URL port on the configured host when `COMPASS_RUNNER_URL` is unset. |
| `COMPASS_RUNNER_CONCURRENCY` | `2` | Sets the worker count in `@compass/runner` (integer from `1` to `64`). |
| `COMPASS_CONTENT_INDEX` | `.compass/content-index.json` | Sets the index path read by `@compass/web` and written by `compass content build`. |
| `COMPASS_DATA_DIR` | `.compass` | Sets the local directory for `compass.db` and content source caches. |

## Repository Course Packs

The `content/` directory holds three course packs that share category `rtl-design` (`RTL design`). `content/verilog/category-icon.svg` supplies the shared category icon because it appears first in source order.

| Pack Directory | Course ID | Status | Environment | Default Test Runner | Circuit Runner | Concepts | Items | Stages and Planned |
|---|---|---|---|---|---|---|---|---|
| `content/verilog/` | `sternbild/verilog` | `published` | `code@1` | `iverilog-cocotb@1` | `yosys-digitaljs@1` | 45 | 84 (45 concept, 39 practice) | 0 / 0 |
| `content/vhdl/` | `sternbild/vhdl` | `published` | `code@1` | `ghdl-cocotb@1` | `ghdl-yosys-digitaljs@1` | 49 | 88 (49 concept, 39 practice) | 0 / 0 |
| `content/systemverilog/` | `sternbild/systemverilog` | `in-development` | None | None | None | 0 | 0 | 13 stages, 130 planned |

Both published packs include `syllabus.md` and `icon.svg`, and every shipped item has status `active`. In `content/verilog/`, 72 items use `iverilog-cocotb@1`, and 12 items override the runner with `iverilog-native@1`. Forty-five Verilog items define explicit `[[task]]` lists (103 tasks total), and 39 items use an implicit single task. In `content/vhdl/`, 76 items use `ghdl-cocotb@1`, and 12 items override the runner with `ghdl-native@1`. Forty-nine VHDL items define explicit `[[task]]` lists (111 tasks total), and 39 items use an implicit single task.

See [Pack Format](pack-format.md) for manifest schemas, limits, and icon validation rules. See [Content CLI and Track Conversion](cli-and-conversion.md) for `compass` commands and `@compass/convert` usage.
