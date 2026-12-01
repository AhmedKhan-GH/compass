# Workspace and Panes

The `code@1` environment renders each exercise inside a keyboard-first, resizable workstation built from `AppFrame`, `CommandBar`, `Split`, `Pane`, and `StatusBar`. The editor receives focus on load so the learner can edit, test, inspect waveforms, and view synthesized circuits without mouse travel.

```mermaid
flowchart TB
    cmd["CommandBar (Trail, Exercise Nav, Run Task, Run Tests, Submit)"]
    subgraph body["Split Workspace"]
        direction LR
        inst["Instructions Sidebar / 52 px Rail"]
        subgraph right["Right Split"]
            direction TB
            ed["CodeMirror 6 HDL Editor"]
            dock["Dock Tabs: Results | Waveform | Circuit | History"]
        end
    end
    status["StatusBar (Run State, Runner Health, File, Cursor, Draft, Revision, Theme)"]
    cmd --> body --> status
```

Docked pane structure of the `code@1` exercise workspace.

## `code@1` Five-Pane Workstation

`packages/schema/src/registry.ts` registers `code@1` with five panes: `instructions`, `editor`, `results`, `waveform`, and `circuit`. In `apps/web/src/components/workspace/workspace.tsx`, the left split displays the collapsible `Instructions` pane with lesson header, intro, task sections, and hints. It collapses to a `52` px task rail persisted under `compass:sidebar` in `localStorage`.

The right split places the `Editor` pane above a tabbed lower dock with `Results`, `Waveform`, `Circuit`, and `History`. The `Circuit` tab appears only when the course declares a circuit runner and `design.schematic` is `true`. The top `CommandBar` holds breadcrumb navigation, previous/next exercise controls, `Run task`, `Run tests`, and `Submit`.

The bottom `StatusBar` shows the live run phase, runner availability, active filename, cursor `line:column`, draft state (`"Starter"`, `"Draft saved"`, or `"Draft not saved"`), the 7-character revision prefix, and the theme switch. The status bar tints during an active run and reflects the run outcome until the next edit or run. A modal reset dialog confirms resets, advances the server reset marker, clears completions, restores starter code, and preserves prior runs in `History`.

## CodeMirror 6 HDL Editor

`CodeEditor` (`apps/web/src/components/workspace/code-editor.tsx`) wraps CodeMirror 6 with legacy stream modes for `verilog`, `vhdl`, and `python`. Any other course language opens as plain text. The editor displays editable files first (`design.solution` followed by `design.editable`), then read-only `design.support` files, using `Source Code Pro` and the indentation width configured by `[editor].indent` in `course.toml`.

One `EditorView` serves all open tabs, while a map stores one `EditorState` per document key. As a result, tab switches retain independent undo history for each file. External replacements from a reset or a restored historical run dispatch as one undoable document change. A click on a cell in the circuit pane calls `select(from, to)` to highlight that source span and scroll it into view.

## Client-Side VCD Waveform Viewer

`WaveformPane` (`apps/web/src/components/workspace/waveform-pane.tsx`) and `parseWaveform` (`apps/web/src/lib/waveform.ts`) parse VCD simulator text directly in the browser with bounds independent of runner limits.

| Bound | Value | Behavior at Limit |
|---|---|---|
| Input VCD size | `512 KiB` | Slices input and sets `truncated: true`. |
| Parsed signals | `64` | Ignores additional signal declarations and sets `truncated: true`. |
| Signal bit width | `64` bits | Skips declarations wider than `64` bits. |
| Value-change events | `12,000` | Stops parsing further events and sets `truncated: true`. |
| Displayed signals | `32` | Shows the first `32` signals matching the signal filter. |

The parser preserves four-state `x` and `z` logic values and never coerces them to zero. Single-bit signals draw step transitions, multi-bit words draw hexadecimal bus envelopes when free of `x` and `z`, and unknown states render with dedicated warning colors. Learners can filter signals by substring, scrub the time cursor with the pointer, and download the raw `.vcd` dump. Keyboard navigation steps between signal edges with `ArrowLeft`, `ArrowRight`, `Home`, and `End`.

## Sandboxed DigitalJS Circuit Viewer

`CircuitPane` (`apps/web/src/components/workspace/circuit-pane.tsx`) renders synthesized circuits inside an isolated `<iframe sandbox="allow-scripts">` loaded from `/circuit/viewer.html` with an opaque origin. The frame loads vendored `digitaljs` (`0.14.2`) and `elkjs` (`0.11.0`) layout worker bundles from `/vendor/` alongside Sternbild theme stylesheets from `/sternbild/themes/`.

The workspace and iframe exchange typed `postMessage` payloads tagged `compass-circuit`. The parent sends synthesized circuit JSON, tab visibility (`active`) to pause simulation when hidden, and theme updates (`learn` or `dark`). The iframe reports load completion, drawing errors, clicked cell source positions (`onSelectSource`), and keyboard events so workspace shortcuts continue to function while focus sits inside the circuit frame.

Inside the frame, controls provide `Pause`/`Resume`, `Reset`, and zoom buttons (`-`, `+`, `Fit` with a `0.8` minimum legible fit scale). The side panel adds interactive input toggles and fields, live output readouts, and a signal color key tied to the waveform palette.

## Workspace Keyboard Shortcuts

`Workspace` registers seventeen keyboard bindings through `useKeyBindings`. `Mod` maps to `Cmd` on macOS and `Ctrl` on other platforms.

| Shortcut | Action |
|---|---|
| `Mod+Enter` | Run all tests. |
| `Alt+Enter` | Run the selected task (when tasks exist). |
| `Mod+Shift+Enter` | Submit all tests for completion. |
| `Alt+Shift+Enter` | Build the DigitalJS circuit (when enabled). |
| `Alt+Digit1` | Collapse or expand the Instructions sidebar. |
| `Alt+Digit3` | Focus the Editor pane. |
| `Alt+Digit4` | Show and focus the Results dock tab. |
| `Alt+Digit5` | Show and focus the Waveform dock tab. |
| `Alt+Digit6` | Show and focus the Circuit dock tab (when enabled). |
| `Alt+Digit7` | Show and focus the History dock tab. |
| `F6` | Move focus to the next visible pane. |
| `Shift+F6` | Move focus to the previous visible pane. |
| `Alt+BracketLeft` | Select the previous task. |
| `Alt+BracketRight` | Select the next task. |
| `Alt+Shift+BracketLeft` | Open the previous exercise in the course. |
| `Alt+Shift+BracketRight` | Open the next exercise in the course. |
| `Alt+Shift+KeyR` | Open the exercise reset dialog. |
