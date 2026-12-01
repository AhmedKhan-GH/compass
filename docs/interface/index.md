---
kind: index
---

# Interface

Compass builds its catalog, course browser, and exercise workspace on shared React primitives in `@compass/ui`. All styles use semantic Sternbild CSS role tokens across a light learn theme and a dark theme.

```mermaid
flowchart LR
    vendor["vendor/sternbild/1.0.0/"] -->|SHA-256 verify| sync["sync-assets.mjs"]
    themes["packages/ui/src/themes/"] --> sync
    deps["digitaljs, elkjs, Source Code Pro"] --> sync
    sync --> pub["apps/web/public/"]
    ui["@compass/ui"] --> web["@compass/web Views"]
    pub --> web
```

Theme, asset verification, and component flow into the Compass web interface.

## Shared UI Primitives

`@compass/ui` (`packages/ui/`) has no workspace package dependencies and peer-depends on `react` (`19.2.8`) and `react-dom` (`19.2.8`). Its visual language uses square corners, 1 px structural rules, and noun-phrase labels without surface explanations. Where a course or item icon is absent, the interface renders a dark square placeholder tile with a 1 px border.

| Category | Exports (`packages/ui/src/index.ts`) |
|---|---|
| Frame and Content | `AppFrame`, `CommandBar`, `Label`, `Meter`, `Prose`, `Spacer`, `StatusBar`, `StatusItem`, `Thumbnail`, `Trail`, `Wordmark` |
| Controls | `KeyButton`, `KeyHint`, `PrimaryButton`, `TabStrip`, `ThemeSwitch`, `WordButton` |
| Layout and Dialogs | `Pane`, `Split`, `Dialog`, `gridTracks`, `moveRule`, `normalizeShares`, `paneSpace`, `parseStoredShares`, `resolveSizes`, `sharesFromSizes` |
| Status | `Banner`, `StatusGlyph`, `StatusMark`, `statusWord` |
| Hooks and Keyboard | `useFocusedPane`, `useKeyBindings`, `usePlatform`, `useStoredValue`, `useTheme`, `writeStorage`, `parseChord`, `formatChord`, `matchChord`, `detectPlatform`, `keyLabel`, `isPlainChord` |

## Learn and Dark Themes

Compass ships two themes defined in `packages/ui/src/theme.ts` and `packages/ui/src/themes/`: `"learn"` (the default warm-ivory light scheme) and `"dark"` (the dark Sternbild scheme). The application sets `<html data-theme="learn">` or `<html data-theme="dark">` and persists the choice in `localStorage` under `"compass:theme"`.

An inline pre-paint script (`THEME_SCRIPT`) runs in the document head before first paint so a saved dark preference never flashes the light default. Bronze serves as the brand accent for keyboard focus, active selection, and the primary action. State colors mark only execution states and always appear next to a status word or glyph.

## Semantic CSS Role Variables

Components and stylesheets reference only semantic `--sb-*` CSS custom properties and never declare raw color literals or `--sb-palette-*` tokens outside theme files. Both `learn.css` and `dark.css` assign values to the same role families.

| Role Family | CSS Custom Properties |
|---|---|
| Surfaces and Grounds | `--sb-background-app`, `--sb-well`, `--sb-surface`, `--sb-surface-hover`, `--sb-selected`, `--sb-row-hover`, `--sb-status-ground`, `--sb-selection`, `--sb-scrim` |
| Rules and Text | `--sb-rule`, `--sb-rule-faint`, `--sb-text`, `--sb-text-muted`, `--sb-text-faint` |
| Brand Accent | `--sb-accent`, `--sb-accent-hover`, `--sb-focus`, `--sb-on-accent` |
| Execution States | `--sb-state-running`, `--sb-state-passed`, `--sb-state-failed`, `--sb-state-warning`, `--sb-state-information`, `--sb-state-neutral` (each with `-tint`) and `--sb-on-state` |
| Code Syntax | `--sb-syntax-ground`, `--sb-syntax-text`, `--sb-syntax-keyword`, `--sb-syntax-type`, `--sb-syntax-number`, `--sb-syntax-string`, `--sb-syntax-comment`, `--sb-syntax-definition`, `--sb-syntax-meta`, `--sb-syntax-operator`, `--sb-syntax-gutter`, `--sb-syntax-active-line`, `--sb-syntax-selection` |
| Waveform and Circuit | `--sb-wave-ground`, `--sb-wave-grid`, `--sb-wave-bit`, `--sb-wave-bus`, `--sb-wave-bus-tint`, `--sb-wave-unknown`, `--sb-wave-unknown-tint`, `--sb-wave-cursor`, `--sb-circuit-ground`, `--sb-circuit-cell`, `--sb-circuit-line`, `--sb-circuit-text`, `--sb-circuit-high`, `--sb-circuit-low`, `--sb-circuit-word`, `--sb-circuit-unknown`, `--sb-circuit-selected` |
| Marks | `--sb-mark-tile-light`, `--sb-mark-tile`, `--sb-mark-tile-dark`, `--sb-mark-tile-border`, `--sb-mark-parchment-*`, `--sb-mark-bronze-*`, `--sb-mark-interior`, `--sb-mark-hue-1` through `--sb-mark-hue-6` |

## Asset Synchronization and Verification

`apps/web/scripts/sync-assets.mjs` runs automatically during `predev` and `prebuild` (`npm run assets -w @compass/web`). Before it copies any file, it computes SHA-256 digests for every entry in `vendor/sternbild/1.0.0/SHA256SUMS` and aborts if any checksum differs.

After verification succeeds, the script copies `sternbild.css`, `tokens.json`, and Sternbild fonts into `apps/web/public/sternbild/`. It also copies `packages/ui/src/themes/*.css` into `apps/web/public/sternbild/themes/` for the sandboxed circuit iframe. Finally, it copies `digitaljs`, `elkjs` with `elk-worker.min.js`, and `@fontsource/source-code-pro` into `apps/web/public/vendor/`. Both public target folders stay git-ignored.

See [Workspace and Panes](workspace-and-panes.md) for the `code@1` exercise workstation, editor, waveform viewer, circuit iframe, and keyboard shortcuts.
