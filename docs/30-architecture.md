# Lattice Architecture (v2)

Lattice is a local-first Markdown editor built with **Tauri**, combining a **Rust** backend for system interactions and performance with a **React (TypeScript)** frontend for the user interface. This document reflects the current architecture, including the introduction of a more robust file tracking system, new UI components, and a formal testing and CI pipeline.

## Table of Content (Structure of document)
<!-- TOC -->
- [Table of Content (Structure of document)](#table-of-content-structure-of-document)
- [Technology Stack](#technology-stack)
- [High-Level Architecture](#high-level-architecture)
- [Key Components & Diagrams](#key-components-diagrams)
  - [1. File Operation & Concurrency](#1-file-operation-concurrency)
  - [2. Class and Instance Diagram (UML)](#2-class-and-instance-diagram-uml)
- [Theme Design](#theme-design)
  - [Editor Theme](#editor-theme)
  - [Preview Theme](#preview-theme)
  - [Independence Guarantee](#independence-guarantee)
  - [Adding a New Theme Variant](#adding-a-new-theme-variant)
- [Testing Architecture](#testing-architecture)
- [Continuous Integration (CI) Architecture](#continuous-integration-ci-architecture)
  - [CI Pipeline Flow](#ci-pipeline-flow)
  - [Key CI Steps:](#key-ci-steps)
- [Feature: Table of Contents (TOC)](#feature-table-of-contents-toc)
  - [Overview](#overview)
  - [Rust Backend — `toc.rs`](#rust-backend-tocrs)
  - [Frontend Glue](#frontend-glue)
  - [TOC Flow Diagram](#toc-flow-diagram)
- [Feature: Table Padding](#feature-table-padding)
  - [Overview](#overview-1)
  - [Rust Backend — `table_format.rs`](#rust-backend-table_formatrs)
  - [Frontend Glue](#frontend-glue-1)
  - [Table Padding Flow Diagram](#table-padding-flow-diagram)
- [SPECIAL TEST / INSTRUMENTED BUILDs](#special-test-instrumented-builds)
  - [Feature: Conflict Reproduction Test](#feature-conflict-reproduction-test)
    - [Overview](#overview-2)
    - [Actors](#actors)
    - [How It Works](#how-it-works)
    - [Activity Diagram](#activity-diagram)
    - [Production Safety](#production-safety)
- [Architectural Decisions](#architectural-decisions)
  - [ADR-01: External Image Fetches Blocked by Default](#adr-01-external-image-fetches-blocked-by-default)
<!-- /TOC -->

## Technology Stack

- **Frontend**: React, TypeScript, Vite, CodeMirror, Vitest
- **Backend**: Rust, Tauri, `notify` (file watching)
- **Data Persistence**: Local file system (Markdown files).
- **Concurrency Control**: Hash-based optimistic locking (SHA-512) managed by the `FileState` module.

## High-Level Architecture

The application remains split into the Rust Core process and the Frontend WebView process. Communication is handled via Tauri's IPC bridge. The backend now contains a dedicated `FileState` manager to handle concurrency and file tracking.

```mermaid
%%{init: {'theme': 'base', 'themeVariables': {
  'signalColor':     '#1a1a1a',
  'signalTextColor': '#1a1a1a',
  'lineColor':       '#1a1a1a',
  'actorLineColor':  '#1a1a1a',
  'fontSize':        '16px'
}}}%%

graph TD
    subgraph "Frontend (WebView)"
        UI[React UI]
        Editor[Markdown Editor]
        FS_Service[FileSystem Service]
        
        UI --> Editor
        Editor --> FS_Service
    end

    subgraph "Backend (Rust Core)"
        IPC[Tauri Command Handler]
        FS_Cmd[File IO Commands]
        FileState_Manager[File State Manager]
        Watch_Cmd[Watcher System]
        
        IPC --> FS_Cmd
        FS_Cmd -- Uses --> FileState_Manager
        IPC -- Manages --> Watch_Cmd
    end
    
    FS_Service -- "IPC (invoke)" --> IPC
    Watch_Cmd -- "Events (emit)" --> UI
    FileState_Manager -- "Read/Write" --> Disk[(Local File System)]
```

## Key Components & Diagrams

### 1. File Operation & Concurrency

The concurrency model remains optimistic-locking but is now encapsulated within the `file_state.rs` module on the backend. The `FileTrackerState` holds a map of all known files, their last-seen hashes, and which windows are viewing them.

```mermaid


sequenceDiagram
    participant FE as Frontend (Editor)
    participant BE as Backend (Rust Commands)
    participant FSM as File State Manager
    participant FS as FileSystem

    Note over FE, FS: Read Flow
    FE->>BE: read_text_file(path)
    BE->>FSM: read_text_file_internal(path)
    FSM->>FS: read_to_string()
    FS-->>FSM: content
    FSM->>FSM: compute_hash(content)
    FSM->>FSM: update_tracker(path, hash)
    FSM-->>BE: { content, hash }
    BE-->>FE: { content, hash }

    Note over FE, FS: Write Flow (No Conflict)
    FE->>BE: write_text_file(path, new_content)
    BE->>FSM: write_text_file_internal(path, new_content)
    FSM->>FS: read_to_string()
    FS-->>FSM: current_content_on_disk
    FSM->>FSM: current_hash = compute_hash(current_content_on_disk)
    FSM->>FSM: expected_hash = get_hash_from_tracker(path)
    
    alt Hash Matches (Safe to Overwrite)
        FSM->>FS: write(path, new_content)
        FSM-->>BE: { path, new_hash }
        BE-->>FE: { path, new_hash }
    else Hash Mismatch (Conflict)
        FSM->>FSM: generate_conflict_filename()
        FSM->>FS: write(new_path, new_content)
        FSM-->>BE: { new_path, new_hash } (Conflict Resolved)
        BE-->>FE: { new_path, new_hash }
    end
```

### 2. Class and Instance Diagram (UML)

This diagram is updated to include new UI components (`Menu`, `Settings`, `Mermaid`) and the new backend modules (`FileTrackerState`, `FileState`, `TextHashingModule`).

```mermaid
classDiagram
    namespace Backend_Rust_Core {
        class TauriApp {
            <<src-tauri/src/lib.rs, Singleton>>
            +run()
            +manage(WatcherState)
            +manage(FileTrackerState)
        }
        
        class WatcherState {
            <<State>>
            +watchers: HashMap
        }

        class FileTrackerState {
            <<file_state.rs, State>>
            +files: HashMap<String, FileState>
        }

        class FileState {
            <<file_state.rs, Struct>>
            +last_hash: String
            +window_ids: Vec<String>
            +wished_format: FileWishedFormat
        }

        class TextHashingModule {
            <<textcontent_hashing.rs>>
            +compute_hash(content)
        }

        class RustCommands {
            <<src-tauri/src/lib.rs, Module>>
            +read_text_file(path)
            +write_text_file(path)
            +open_new_window(path)
            +watch_file(path)
            +save_image(path, data)
            +find_vault_settings_file()
            +initialize_vault_settings()
        }
    }

    namespace Frontend_WebView {
        class WindowFrontend {
            <<src/App.tsx, React App>>
            +App()
        }

        class EditorComponent {
            <<src/components/Editor.tsx>>
        }

        class MenuComponent {
            <<src/components/Menu.tsx>>
        }

        class SettingsComponent {
            <<src/components/Settings.tsx>>
        }

        class MermaidComponent {
            <<src/components/Mermaid.tsx>>
        }

        class FileSystemService {
            <<src/services/FileSystem.ts>>
            +readTextFile()
            +writeTextFile()
            +watchFile()
            +saveImage()
            +findVaultSettingsFile()
            +initVaultSettingsPath()
        }
    }

    %% Relationships
    TauriApp *-- WatcherState : Manages
    TauriApp *-- FileTrackerState : Manages
    FileTrackerState o-- FileState : Contains 0..*
    
    WindowFrontend --o EditorComponent
    WindowFrontend --o MenuComponent
    WindowFrontend --o SettingsComponent
    WindowFrontend --o MermaidComponent
    WindowFrontend ..> FileSystemService : Uses
    
    FileSystemService ..> RustCommands : Invokes (IPC)
    RustCommands ..> WatcherState : Modifies/Reads
    RustCommands ..> FileTrackerState : Modifies/Reads
    RustCommands ..> TextHashingModule : Uses
```

## Theme Design

Lattice uses an **orthogonal, two-theme model**: the editor (app) theme and the preview pane theme are fully independent of each other and of the OS color scheme.

### Editor Theme

Controlled by the `m_theme` state (`'dark' | 'light'`) in `App.tsx`, loaded from vault settings on startup and toggled via the toolbar. It is applied by setting `data-theme` on the root `.container` div, which cascades to all editor UI elements (toolbar, CodeMirror, dividers, etc.) via CSS attribute selectors.

### Preview Theme

Controlled by a separate `m_previewTheme` state (`'dark' | 'light'`) in `App.tsx`, defaulting to `'light'`. It is applied via:

- `data-preview-theme` on the `.preview-pane` div — drives background/text colors.
- `data-theme` on the inner `.markdown-body` div — drives `github-markdown-css` rendering.
- An explicit `color-scheme` CSS declaration on each `[data-preview-theme]` variant — this prevents the OS or root `color-scheme: light dark` from overriding the pane's rendering.

### Independence Guarantee

The two themes do not influence each other. A dark editor with a light preview, or any other combination, is valid. This is enforced at the CSS level: `.preview-pane[data-preview-theme]` rules carry their own `color-scheme` declaration, isolating the pane from both the ancestor `data-theme` cascade and the OS preference.

```
OS color scheme
      │  (blocked by color-scheme declaration on .preview-pane)
      ▼
.container [data-theme]          ← Editor / App theme
      │
      ├── toolbar, dividers, CodeMirror ...
      │
      └── .preview-pane [data-preview-theme]   ← Preview theme (independent)
                │
                └── .markdown-body [data-theme=previewTheme]
```

### Adding a New Theme Variant

To add a new preview theme (e.g. `'sepia'`):
1. Extend the `ViewMode`-style union type for `m_previewTheme` in `App.tsx`.
2. Add a `.preview-pane[data-preview-theme="sepia"] { color-scheme: light; ... }` block in `App.css`.
3. Add the matching `.markdown-body[data-theme="sepia"]` overrides in `App.css`.

No changes to `App.tsx` rendering logic are needed beyond wiring `setPreviewTheme` to a UI control.

## Testing Architecture

> Full details of the test strategy, pipeline commands, and rationale are in
> **[01-test-strategy.md](01-test-strategy.md)**.

The pipeline (`scripts/build-test.sh` / `build-test.ps1`) covers three Rust
phases (unit, integration, E2E conflict reproducer) plus frontend Vitest
coverage, a Clippy linter pass, and a combined `llvm-cov` HTML report.
The E2E phase runs the full compiled application under coverage instrumentation
to validate the file-conflict detection flow end-to-end.

## Continuous Integration (CI) Architecture

The CI pipeline is defined in `.github/workflows/buildAndTest.yml` and is triggered by a pushed tag `v*.*.*` or manually (no branch triggers; ARCH-LTTCE-FOS-00009). It uses a matrix strategy to ensure the application builds and passes tests across all major desktop platforms.

### CI Pipeline Flow

```mermaid
graph TD
    T["Pushed tag v*.*.* or manual run"] --> S{"Setup: kind, use_legattice, deep, build matrix"};
    S --> L["Build & Test legs: Windows x64/ARM64, macOS ARM64/Intel, Linux x64/ARM64, Android, iOS - committed notices"];
    S -->|use_legattice false| G["FOSS Compliance, lightweight: licence gate, notices drift, SBOMs, vulnerability audit"];
    S -->|use_legattice true| FS["Legattice scan: broker, 11 shards, merge - keeps the ort-store"];
    FS --> FR["FOSS Compliance with the scan's notice additions: changed?"];
    L --> A["Artifacts: installers, documentation, coverage"];
    L --> M["MSIX bundle - tags only"];
    L --> RG{"Release gate"};
    M --> RG;
    G --> RG;
    FS --> RG;
    FR --> RG;
    FR -->|scan succeeded, notices changed| N["Pull request with the scan's notices: into dev for a tag, into the built branch otherwise"];
    RG -->|"release vX.Y.Z, nothing blocks"| P["Publish release"];
```

The build legs and the licence check run side by side; only the release gate waits for both. Which licence
check runs, the gate and the notices pull request are described in ARCH-LTTCE-FOS-00009; the FOSS compliance job
and step 390 (licence files inside every installer) in
[Feature: Third-Party Licence Compliance](#feature-third-party-licence-compliance-foss-line).

### Key CI Steps:
1.  **Setup Job**: A preliminary job determines which platforms (e.g., `windows-desktop`, `linux-desktop`, `all`) to run on based on the manual trigger input (a pushed tag builds all of them). It generates a JSON matrix for the next job, and decides the kind of build and the licence check (ARCH-LTTCE-FOS-00009).
    Every desktop leg builds natively on a runner of its own architecture — `windows-11-arm` and
    `ubuntu-24.04-arm` for the ARM64 Windows and Linux legs — except `macos-intel`, which is
    cross-built on an arm64 macOS runner.
    The published Linux legs are pinned to Ubuntu 24.04 (`ubuntu-24.04`, `ubuntu-24.04-arm`;
    CSTR-LTTCE-BLD-00003). Two more legs, `linux-u2604-desktop` and `linux-u2604-arm-desktop`, build
    and test the same code on Ubuntu 26.04 (`ubuntu-26.04`, `ubuntu-26.04-arm`) and are **test-only**
    (matrix field `"publish": "no"`): they run the build, the full test pipeline and the install checks
    (steps 390, 393, 395), but upload nothing a release collects (steps 375, 391/392, 400 are skipped)
    and use a Rust cache of their own (step 120), since `rust-cache` keys on OS family and architecture,
    not on the image. Test-only does not mean optional: a failing test-only leg fails `build-and-test`
    and so blocks `release-gate` on a release tag. They test packages built on 26.04, not the published
    24.04 packages installed on 26.04. The Linux-only steps are selected by the matrix field `"linux"`
    (`x64` | `arm64`, `""` on the other legs); `"publish"` is `"yes"` on every published leg.
2.  **Build & Test Job**: This job runs in parallel for each configuration in the matrix.
    -   **Environment**: Sets up Node.js, Rust (including cross-compilation targets if needed), and caches dependencies.
    -   **Build**: Compiles the Rust backend and builds the frontend, finally bundling them into a native application (`.exe`, `.dmg`, `.AppImage`).
    -   **Test**: Executes `scripts/build-test.sh` (Linux/macOS) or `build-test.ps1` (Windows), which runs the full multi-phase test pipeline — see [60-test-strategy.md](60-test-strategy.md) for the complete pipeline description.
    -   **Artifacts**: The final compiled applications and documentation are uploaded as artifacts for download and deployment.

---

## Feature: Table of Contents (TOC)

### Overview

The TOC feature lets a user insert a `<!-- TOC -->` / `<!-- /TOC -->` marker pair anywhere in the document and have Lattice auto-generate (and later regenerate) a linked heading list inside it. The feature follows the same architectural pattern as all pure-logic features: **all parsing and rewriting logic lives in Rust**; the frontend is a thin glue layer that hands text to the backend and dispatches the result back into CodeMirror.

### Rust Backend — `toc.rs`

The module exposes one public entry-point:

```
update_toc_in_document(content: &str) -> String
```

It performs a single-pass scan of the document and replaces the body of every `<!-- TOC … -->` / `<!-- /TOC -->` block with a freshly generated bulleted list of headings. Key properties:

- **Marker parsing**: The opening marker accepts optional `minLevel=N` and `maxLevel=N` key-value options (defaults: H2–H6). Unknown options are silently ignored for forward compatibility.
- **Heading collection**: Headings are gathered only from text that lies outside fenced code blocks (` ``` ` / `~~~`). Headings that themselves sit inside the TOC body are skipped, so the generated list never references its own entries.
- **Slug generation**: Each heading is converted to a GitHub-style anchor slug (lowercase, non-alphanumerics stripped, spaces to hyphens). Duplicate headings are disambiguated with `-1`, `-2`, … suffixes.
- **Idempotency**: Running the command on an already up-to-date document produces a string-equal result — the caller can rely on this to avoid spurious CodeMirror dispatches.
- **Newline preservation**: CRLF line endings in the original document are preserved in the output.

The Tauri command `update_toc` is a thin wrapper that calls `update_toc_in_document` and returns the result string.

### Frontend Glue

| Layer                | File                                   | Responsibility                                                                                                                                                                                                                                                                                                                                                          |
| -------------------- | -------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Service              | `src/services/Toc.ts`                  | Wraps `invoke('update_toc', { content })`. Also exports `TOC_OPEN_MARKER` / `TOC_CLOSE_MARKER` constants so other layers don't duplicate the literal strings.                                                                                                                                                                                                           |
| CodeMirror extension | `src/editor-extensions/toc-tooltip.ts` | A `StateField` + `showTooltip` that re-evaluates on every cursor move. If the cursor's line is between a TOC open marker and its matching close marker, a tooltip reading *"Press Ctrl/Cmd+Shift+T to refresh TOC"* is shown. Detection is intentionally done on the frontend (not via IPC) to keep the tooltip latency imperceptible.                                  |
| Editor handle        | `src/components/Editor.tsx`            | Exposes `updateToc()` and `insertTocBlock()` on the imperative `EditorHandle`. Both call `refreshTocFromBackend()`, which snapshots the document, calls `Toc.update`, then guards the dispatch: if the document changed during the IPC round-trip, the stale result is discarded instead of clobbering the user's edits. `Mod-Shift-T` is bound to the refresh command. |
| Menu                 | `src/App.tsx`                          | "Insert TOC" triggers `insertTocBlock()` (inserts the marker pair then immediately refreshes). "Refresh TOC" triggers `updateToc()`.                                                                                                                                                                                                                                    |

### TOC Flow Diagram

```mermaid
%%{init: {'theme': 'base', 'themeVariables': {
  'signalColor':     '#1a1a1a',
  'signalTextColor': '#1a1a1a',
  'lineColor':       '#1a1a1a',
  'actorLineColor':  '#1a1a1a',
  'fontSize':        '16px'
}}}%%

sequenceDiagram
    participant User
    participant Menu as Menu / Keyboard (Mod-Shift-T)
    participant Editor as Editor.tsx (EditorHandle)
    participant Toc as Toc.ts (Service)
    participant Rust as Rust — toc.rs
    participant CM as CodeMirror View

    User->>Menu: "Refresh TOC" or Mod-Shift-T
    Menu->>Editor: updateToc()
    Editor->>CM: snapshot doc text (before)
    Editor->>Toc: Toc.update(before)
    Toc->>Rust: invoke('update_toc', { content })
    Rust->>Rust: update_toc_in_document(content)
    Rust-->>Toc: updated content (string)
    Toc-->>Editor: after

    alt doc unchanged since snapshot
        Editor->>CM: dispatch full-document replace with after
    else doc changed during IPC (race)
        Editor->>Editor: discard stale result (no dispatch)
    end
```

---

## Feature: Table Padding

### Overview

The Table Padding feature reformats any GFM pipe table in the document so that every column is space-padded to the width of its widest cell, making tables easier to read in raw Markdown. Like TOC, all detection and rewriting logic is **pure Rust**; the frontend layer is a minimal IPC wrapper.

### Rust Backend — `table_format.rs`

The module exposes one public entry-point:

```
pad_tables_in_document(content: &str) -> String
```

It performs a linear scan looking for table candidates and rewrites each one in place. Key properties:

- **Table detection**: A table candidate is a run of consecutive non-blank lines where (1) the first line contains at least one `|`, (2) the second line is a GFM alignment-separator row (each cell matches `:?-+:?`), and (3) all subsequent lines in the run also contain at least one `|`. Lines inside fenced code blocks are unconditionally skipped.
- **Column alignment**: The `Alignment` enum captures four states — `Default` (no marker), `Left` (`:---`), `Right` (`---:`), and `Center` (`:---:`). Cell content is padded on the appropriate side; the separator row is regenerated with the correct number of `-` characters (minimum 3) and `:` markers.
- **Row normalisation**: Rows with fewer cells than the widest row are right-extended with empty cells. Rows with extra cells keep their extra cells.
- **Output shape**: Every rewritten row uses the canonical `| cell | cell |` form — leading and trailing pipes are always present, cells are surrounded by a single space.
- **Width measurement**: Column width is measured in Unicode scalar value count (`char`), not bytes — a practical approximation for typical Markdown content without pulling in a `unicode-width` dependency.
- **Idempotency**: Tables that are already in canonical padded form are emitted unchanged; the caller can detect a no-op by comparing the returned string to the input.

The Tauri command `pad_tables` is a thin wrapper that calls `pad_tables_in_document` and returns the result string.

### Frontend Glue

| Layer         | File                                      | Responsibility                                                                                                                                                                                                                                                               |
| ------------- | ----------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Service       | `src/services/TableFormat.ts`             | Wraps `invoke('pad_tables', { content })`. Mirrors the shape of `Toc.ts` so both document-rewriting operations are interchangeable at call sites.                                                                                                                            |
| Editor handle | `src/components/Editor.tsx`               | Exposes `padTables()` on `EditorHandle`. Internally `padTablesFromBackend()` uses the same snapshot → IPC → guarded-dispatch pattern as the TOC refresh: if the document changed during the round-trip the stale result is discarded. `Mod-Shift-L` is bound to the command. |
| Menu          | `src/components/Menu.tsx` + `src/App.tsx` | A "Pad Tables" menu item calls `padTables()` on the editor handle.                                                                                                                                                                                                           |

### Table Padding Flow Diagram

```mermaid
%%{init: {'theme': 'base', 'themeVariables': {
  'signalColor':     '#1a1a1a',
  'signalTextColor': '#1a1a1a',
  'lineColor':       '#1a1a1a',
  'actorLineColor':  '#1a1a1a',
  'fontSize':        '16px'
}}}%%


sequenceDiagram
    participant User
    participant Menu as Menu / Keyboard (Mod-Shift-L)
    participant Editor as Editor.tsx (EditorHandle)
    participant Svc as TableFormat.ts (Service)
    participant Rust as Rust — table_format.rs
    participant CM as CodeMirror View

    User->>Menu: "Pad Tables" or Mod-Shift-L
    Menu->>Editor: padTables()
    Editor->>CM: snapshot doc text (before)
    Editor->>Svc: TableFormat.pad(before)
    Svc->>Rust: invoke('pad_tables', { content })
    Rust->>Rust: pad_tables_in_document(content)
    Rust-->>Svc: padded content (string)
    Svc-->>Editor: after

    alt doc unchanged AND content differs
        Editor->>CM: dispatch full-document replace with after
    else doc changed during IPC (race) OR no tables found
        Editor->>Editor: discard / no-op
    end
```
---

## SPECIAL TEST / INSTRUMENTED BUILDs

### Feature: Conflict Reproduction Test

#### Overview

Lattice includes an end-to-end integration test that validates the **file-conflict detection pipeline** — i.e., it proves the app correctly detects and reacts when a file it has open is modified externally (by another process, a sync tool, etc.). The test is driven by a compile-time feature flag (`--cfg integration_test`) that activates an "internal bad actor" in the Rust backend while the full application is running.

#### Actors

The test involves three cooperating actors:

| Actor                  | Source File                                                                  | Role                                                                                                     |
| ---------------------- | ---------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| **Test Harness**       | `src-tauri/examples/reproduce_conflict.rs`                                   | Orchestrator — creates a test file, launches the app with the feature flag, polls for a success marker   |
| **Internal Bad Actor** | `src-tauri/src/lib.rs` → `test_utils::maybe_sabotage_file`                   | Simulates an external process modifying the file behind the app's back (30 writes, one every 2 s) — only a file named `conflict_test.md`; any other document a test opens is left alone |
| **Success Reporter**   | `src/services/StaticRuntime/StaticRuntime.dev.ts` → `setupTestModeListeners` | Frontend listener — detects the `file-changed` event and writes `conflict_success.txt` to signal success |

#### How It Works

1. **`reproduce_conflict.rs`** creates `conflict_test.md` with initial content, then launches `npm run tauri dev` with `RUSTFLAGS="--cfg integration_test"`. This compile-time flag enables the sabotage code path.
2. During app startup, **`setup_handler`** in `lib.rs` calls `test_utils::maybe_sabotage_file(&fpath)`. With the `integration_test` cfg active, the real implementation runs: a background thread waits 2 seconds, then **mutates the file on disk every 2 seconds for 1 minute** (30 iterations), appending `[TEST MODE CONFLICT TRIGGER]` each time.
3. The app's **`watch_file`** command (using the `notify` crate) is watching that file. When the sabotage thread writes to it, `notify` fires a `Modify` event → the Rust backend emits a `"file-changed"` Tauri event to the frontend.
4. On the frontend, **`setupTestModeListeners`** (DEV-only) is listening for `"file-changed"`. When it fires, it writes `conflict_success.txt` via the `write_text_file` Tauri command.
5. Back in `reproduce_conflict.rs`, the harness is **polling** for `conflict_success.txt` (up to 5 minutes to allow for a cold build). Once detected → **PASS**. Timeout → **FAIL**.

#### Activity Diagram

```mermaid
%%{init: {'theme': 'base', 'themeVariables': {
  'signalColor':     '#1a1a1a',
  'signalTextColor': '#1a1a1a',
  'lineColor':       '#1a1a1a',
  'actorLineColor':  '#1a1a1a',
  'fontSize':        '16px'
}}}%%

flowchart TB
    subgraph Harness ["Test Harness (reproduce_conflict.rs)"]
        H1["Create conflict_test.md"] --> H2["Launch app with --cfg integration_test"]
        H2 --> H3["Poll for conflict_success.txt (up to 5 min)"]
        H3 --> H4{"File found?"}
        H4 -- Yes --> H5["PASS — exit 0"]
        H4 -- No / Timeout --> H6["FAIL — exit 1"]
    end

    subgraph Backend ["Rust Backend (lib.rs)"]
        B1["setup_handler calls maybe_sabotage_file"] --> B2["Spawn background thread"]
        B2 --> B3["Sleep 2 s"]
        B3 --> B4["Append CONFLICT TRIGGER to file"]
        B4 --> B5{"30 iterations done?"}
        B5 -- No --> B3
        B5 -- Yes --> B6["Thread exits"]
        B4 -.-> W1
    end

    subgraph Watcher ["File Watcher (notify crate)"]
        W1["Detect Modify event"] --> W2["Emit 'file-changed' Tauri event"]
    end

    subgraph Frontend ["Frontend (StaticRuntime.dev.ts)"]
        F1["Receive 'file-changed' event"] --> F2["invoke write_text_file"]
        F2 --> F3["Write conflict_success.txt"]
    end

    H2 -.-> B1
    W2 -.-> F1
    F3 -.-> H3
```

#### Production Safety

The sabotage code is **completely compiled out** in production builds:

- **Backend**: `#[cfg(not(integration_test))]` provides a no-op `maybe_sabotage_file` stub.
- **Frontend**: The production `StaticRuntime` has `setupTestModeListeners` as a no-op.
- The `integration_test` cfg is only activated when `RUSTFLAGS="--cfg integration_test"` is explicitly passed, which only happens inside the `reproduce_conflict` example or via `Test-Conflict.ps1` / `build-test.sh`.

---

## Feature: Preview Link Routing

<!--ARCH-LTTCE-LNK-00001-->
### Overview

Every link click in the preview pane is intercepted by a custom `a` renderer inside `previewComponents`
(defined in `src/App.tsx`). The renderer classifies the href and applies one of four routing strategies,
ensuring the Tauri WebView never navigates away from the application.

| href pattern | Strategy | Outcome |
| --- | --- | --- |
| `http://…` | Blocked — rendered as `<span>` | Struck-through, dimmed, tooltip, no action |
| `https://…`, `mailto:…` | External | Opens in system browser via `openUrl` |
| `#id` | In-page anchor | Scrolls preview to matching heading element |
| `./file.md`, `../x.txt` | Local document | Opens resolved path in a new Lattice window |
| `./file.pdf`, `./img.png` | Local non-document | Silently ignored |

<!--ARCH-LTTCE-LNK-00002-->
### Path Resolution

The pure helper `resolveRelativePath(href, currentFilePath)` in `src/lib/link-utils.ts` handles
relative path resolution:

- Strips any `#fragment` suffix before resolving.
- Detects the platform path separator (`\` vs `/`) from `currentFilePath`.
- Normalises forward-slash hrefs (the Markdown convention) to the platform separator.
- Walks the combined `dir + sep + href` string segment-by-segment, handling `..` and `.` correctly.
- Returns `null` for pure fragment hrefs or when `currentFilePath` is empty.

The companion predicate `isDocumentLink(filePart)` checks whether the extension is `.md`, `.markdown`,
or `.txt` (case-insensitive). Both functions are pure and independently unit-tested.

### Integration Point

`previewComponents` is a `useMemo`-stabilised object in `App.tsx`, keyed on `m_currentFilePath` (among
other deps). The `a` renderer closes over `m_currentFilePath` so path resolution always uses the path of
the currently open file. `resolveRelativePath` and `isDocumentLink` are imported from `src/lib/link-utils.ts`.

---

## Feature: GFM[^gfm] Linter

<!--ARCH-LTTCE-LNT-00001-->
### Overview

The GFM Linter is a live, in-editor diagnostic system that surfaces GitHub Flavored Markdown ambiguities and errors directly in the CodeMirror 6 editing surface. It follows the same design principle as all frontend-only features in Lattice: pure logic stays in TypeScript, no new runtime dependencies are introduced, and the feature is wired into the existing extension system.

**Key design decisions:**

- `@codemirror/lint` was already a transitive dependency (via `lintKeymap`). The linter activates it fully with zero new packages.
- The linter runs as a CM6 `ViewPlugin` via the `linter()` factory, debounced automatically by the framework after each document change.
- All 12 rules are contained in a single file (`src/editor-extensions/gfm-linter.ts`) to keep the extension self-contained and independently testable.

<!--ARCH-LTTCE-LNT-00002-->
### Severity Visualisation

Three severity levels map to distinct wavy underline colours via CSS `background-image` overrides on the CM6 lint mark classes:

| Severity  | Colour             | CSS class                         | Meaning                                                |
| --------- | ------------------ | --------------------------------- | ------------------------------------------------------ |
| `hint`    | Green (`#3fb950`)  | `cm-gfm-lint`                     | Low-risk ambiguity; renders differently across parsers |
| `warning` | Orange (`#f0883e`) | `cm-gfm-lint cm-gfm-lint-warning` | Commonly stripped or mishandled by renderers           |
| `error`   | Red (CM6 default)  | —                                 | Will render broken in all GFM-compliant renderers      |

The SVG wavy underlines are inline `data:` URIs in `App.css` — no server requests, no external resources.

<!--ARCH-LTTCE-LNT-00003-->
### Tree-Walk Rules

The following rules are implemented by traversing the Lezer syntax tree produced by `@codemirror/lang-markdown`. Each fires on a specific Lezer node type:

| Lezer node                           | Rule                              | Severity | REQ               |
| ------------------------------------ | --------------------------------- | -------- | ----------------- |
| `SetextHeading1`, `SetextHeading2`   | Setext heading ambiguity          | hint     | REQ-LTTCE-LNT-0000A |
| `CodeBlock`                          | Indented code block               | hint     | REQ-LTTCE-LNT-0000B |
| `HTMLBlock`                          | Raw HTML block (not rendered)     | warning  | REQ-LTTCE-LNT-0000C |
| `HTMLTag` (whitelisted)              | Inline tag rendered by Lattice; portability risk | hint    | REQ-LTTCE-LNT-0000D |
| `HTMLTag` (non-whitelisted)          | Inline tag not rendered (shown as text)          | warning | REQ-LTTCE-LNT-0000D |
| `Table` → `TableHeader` / `TableRow` | Column count mismatch             | error    | REQ-LTTCE-LNT-0000E |
| `BulletList`, `OrderedList`          | Loose list (blank line in list)   | hint     | REQ-LTTCE-LNT-00011 |
| `FencedCode` (no `CodeInfo` child)   | Missing language tag              | warning  | REQ-LTTCE-LNT-00012 |
| `Image` (empty `![](…)`)             | Empty alt text                    | warning  | REQ-LTTCE-LNT-00013 |
| `ATXHeading*`[^atx], `SetextHeading*` | Duplicate heading (two-pass)     | warning  | REQ-LTTCE-LNT-00014 |

<!--ARCH-LTTCE-LNT-00004-->
### Text-Scan Rules

Three rules operate on the raw document string rather than the Lezer tree, because the patterns they detect appear as plain text and produce no dedicated syntax node. To avoid false positives, positions inside `Link`, `Image`, `Autolink`, `InlineCode`, `FencedCode`, and `CodeBlock` nodes are collected as exclusion ranges before scanning.

| Pattern                              | Rule                       | Severity | REQ                 |
| ------------------------------------ | -------------------------- | -------- | ------------------- |
| `https?://…` in plain prose          | Bare URL                   | hint     | REQ-LTTCE-LNT-0000F |
| `~text~` (single tilde, not `~~`)    | Single-tilde strikethrough | hint     | REQ-LTTCE-LNT-00010 |
| Opening fence with no matching close | Unclosed fenced code block | error    | REQ-LTTCE-LNT-00015 |

<!--ARCH-LTTCE-LNT-00005-->
### Line-Scan Rules — Invisible Characters

Two rules scan the document **line by line** (`doc.line(n)`), because what they detect is precisely the
*absence* of a syntax node: a task item broken by an invisible character parses as an ordinary list
item, indistinguishable in the Lezer tree from one the author wrote deliberately. Positions inside the
same exclusion ranges used by the text scans are skipped, so a character shown on purpose inside a code
fence is not reported.

| Position                                       | Rule                              | Severity | REQ                 |
| ---------------------------------------------- | --------------------------------- | -------- | ------------------- |
| Task-list marker (gap / inside `[]` / after `]`) | Invisible char breaks the checkbox | error   | REQ-LTTCE-LNT-00016 |
| Line-leading whitespace                        | Invisible char used as indentation | warning  | REQ-LTTCE-LNT-00017 |

The character table itself is **not** owned by the linter. It lives in `src/lib/invisible-chars.ts`
(`INVISIBLE_CHARS`, `isInvisibleChar`, `isZeroWidthChar`, `describeInvisibleChar`,
`INVISIBLE_CHAR_CLASS`) because the Show Whitespace extension needs exactly the same set — see
ARCH-LTTCE-WSP-00001 part 7. Both consumers depend on that module's contract only, never on each
other, and neither carries its own copy of the code points (DRY). `INVISIBLE_CHAR_CLASS` is exported as
a regex *source string* rather than a `RegExp`, because a shared `/g` RegExp carries mutable
`lastIndex` state and cannot be used by two scanners safely.

Detection is factored into two exported pure functions — `findTaskMarkerInvisible(line)` and
`findIndentInvisible(line)` — so the rules are unit-testable without constructing an `EditorView`, the
same pattern already used by `countTableCells`.

### Integration Point

`gfmLinter` is registered as a CM6 extension in `src/components/Editor.tsx` `getExtensions()`. The existing `lintKeymap` (already present) provides keyboard access (`Mod-Shift-m`) to the lint panel without any additional wiring.

---

## Feature: Dual-View Cursor Flash

<!--ARCH-LTTCE-DVW-00001-->
### Overview

Covers REQ-LTTCE-DVW-00001 / 00002 / 00003. When the editor cursor changes line in any dual view mode, the
innermost preview block containing that source line is flashed with inverted colors, then fades out after a
~2 s hold. The feature is composed of four cooperating parts, all in the frontend layer (a per-keystroke IPC
round-trip to the Rust backend would add latency on the hot editing path for pure DOM bookkeeping, so the
"logic in Rust" default is deliberately not applied here; the pure selection algorithm is still isolated in
its own module for headless unit testing):

1. **Source-range tagging** — `rehypeAddSourceLines` (App.tsx) already tags every preview element with
   `data-source-line` (start line). It is extended to also emit `data-source-line-end` from
   `node.position.end.line`, giving every preview block a closed source-line interval `[start, end]`.
   **Display-math exception**: `rehype-katex` *replaces* the tagged math host element
   (`<pre><code class="language-math math-display">`) with generated KaTeX nodes, destroying the tags. A
   dedicated plugin `rehypeWrapMathBlocks` (App.tsx, registered between `rehypeAddSourceLines` and
   `rehypeKatex`) wraps every display-math host in a `<div class="math-block-anchor">` carrying a copy of
   the interval; the wrapper survives the KaTeX splice, so `$$...$$` blocks stay flashable. Inline math
   needs no wrapper (its paragraph keeps its own tags).

2. **Cursor-line notification** — `Editor.tsx` accepts a new optional prop `onCursorLineChange(line)`.
   The CodeMirror `updateListener` computes the 1-based cursor line on every `selectionSet` / `docChanged`
   update and invokes the callback only when the line actually changed (deduplicated; callback held in a
   ref so the listener never goes stale).

3. **Innermost-block selection** — pure module `src/lib/cursor-block.ts`:
   `findInnermostBlockIndex(ranges, line)` returns the index of the smallest `[start, end]` interval
   containing `line` (tie → later start; none → `-1`), and `cursorLineOf(state)` derives the cursor line
   from a headless CodeMirror `EditorState`. No DOM, no React — fully unit-testable.

4. **Flash application & lifetime** — a `useEffect` in App.tsx (active only when `isDual(viewMode)`)
   reacts to cursor-line changes: it queries `[data-source-line]` elements in the preview pane, builds the
   interval list, selects the innermost match and applies class `lattice-cursor-flash`. Timers: after
   `FLASH_HOLD_MS` (2000) the class `lattice-cursor-flash--fade` is added (CSS transition back to normal,
   `FLASH_FADE_MS` = 400), after which both classes are removed. A new cursor-line change clears both
   timers, removes classes from the previous element and re-applies. Because typing re-renders the preview
   (ReactMarkdown replaces DOM nodes), the effect also re-applies the class after each `previewContent`
   change while the hold period is still running.

### Inversion CSS

`App.css` implements "inverted" as `filter: invert(1)` on the flashed element, with an explicit per-theme background color (`#ffffff` light / `#0d1117` dark — the `PREVIEW_THEME_COLORS` values) so the inversion produces a solid negative block rather than inverting text alone over an unchanged page background. `<mark>` spans inside the block are inverted together with the rest of the inline content (their amber background turns blue-ish — unmistakably "inside the flash"). `img` and `.mermaid svg` descendants get a counter `filter: invert(1)`, which composes with the parent inversion back to natural colors. The counter rule is deliberately scoped to Mermaid's container — KaTeX renders stretchy glyphs (root bars, wide braces) as inline `<svg>`, and those must invert *with* the math text, so bare `svg` must never appear in the counter-invert selector. The fade is a `transition` on `filter` triggered by the `--fade` modifier class.

### Integration Point

`<Editor onCursorLineChange={...}>` in App.tsx's main layout; the flash effect lives next to the existing "Dual View Scroll Synchronization" effect and shares its view-mode gating (`isDual`). The scroll-sync line map is unaffected: it keys on `[data-source-line]` presence only, and the added end attribute is inert for it.

---

## Feature: Preview Code Syntax Highlighting

<!--ARCH-LTTCE-PRV-00001-->
### Overview

Covers REQ-LTTCE-PRV-00001 / 00003. Fenced code blocks in the preview pane are highlighted by **reusing
the exact Lezer parser registry the edit pane already uses** (`@codemirror/language-data`), instead of
adding a second highlighting engine (highlight.js / Prism / Shiki). This guarantees tag-for-tag identical
language matching in both panes and adds no new dependency (`@lezer/highlight` was already in the tree;
it is now an explicit dependency). The feature is frontend-only by necessity — highlighting decorates the
ReactMarkdown render tree, so a Rust round-trip would serialize DOM concerns over IPC for no gain. Three
cooperating parts:

1. **Pure logic** — `src/lib/code-highlight.ts` (IMPL-LTTCE-PRV-00001): `findCodeLanguage(tag)` resolves
   a fence tag through `LanguageDescription.matchLanguageName` (same matcher the editor's markdown
   `codeLanguages` uses); `loadCodeLanguage(tag)` lazy-loads the parser bundle (dynamic import, identical
   to the editor's lazy path) and degrades to `null` on failure; `highlightTokens(code, language)` runs
   `highlightCode` with Lezer's `classHighlighter`, returning flat `(text, classes)` pairs. DOM-free and
   React-free — fully unit-testable headless.

2. **React glue** — `src/components/HighlightedCode.tsx` (IMPL-LTTCE-PRV-00002): renders plain
   `<code>` immediately, swaps in `tok-*` spans when the language bundle resolves (module-level
   per-session promise cache, one load per language). Unknown tags stay plain forever; unmount/tag-change
   races are guarded by an effect cancellation flag. Wired into the existing `code` renderer override in
   App.tsx **after** the `mermaid` special case, and only for `language-*` classNames — inline code and
   untagged fences keep the previous plain rendering.

<!--ARCH-LTTCE-PRV-00002-->
### Token Theming

Covers REQ-LTTCE-PRV-00002. `classHighlighter` emits stable class names (`tok-keyword`, `tok-string`,
…), so colors live in plain CSS — `preview-theme.css` (IMPL-LTTCE-PRV-00003; part of `App.css` until the
HTML export needed it too, ARCH-LTTCE-XPT-00004) defines the palette twice, scoped to
the existing `.markdown-body[data-theme="light"]` / `[data-theme="dark"]` preview-theme selectors that
github-markdown-css overrides already use. The palettes are GitHub's light/dark syntax colors, matching
both the block's `github-markdown-css` chrome and the editor pane's `githubLight`/`githubDark` themes.
Because theming is pure CSS keyed on the preview's `data-theme` attribute, a preview theme switch
recolors highlighted blocks with **no re-parse and no re-render** — the Independence Guarantee of the
Theme Design chapter is preserved.

### Integration Point

`code(props)` inside `previewComponents` (App.tsx). `HighlightedCode` is a stable import, so the
`previewComponents` `useMemo` identity is unchanged — the cursor-flash and scroll-sync machinery, which
rely on stable component identities across re-renders, are unaffected. The flash inversion CSS composes
with token colors (both are plain CSS on descendants).

<!--ARCH-LTTCE-PRV-00003-->
### Code Block Copy Buttons

Covers REQ-LTTCE-PRV-00004 / 00005 / 00006 / 00007. A `pre(props)` renderer in `previewComponents` (App.tsx) wraps
every `<pre>` — a Mermaid fence included — in `<div class="code-block">` and lays a bar of buttons
(`<div class="code-copy-bar">`) over its top-right corner: "Copy code" on every block, and before it
"Copy PNG image" and "Copy SVG" on a Mermaid fence. The `<pre>` itself is passed through unchanged — its `data-source-line`
attributes stay where scroll sync and the cursor flash look for them. Four parts, split like the
highlighting above:

1. **Pure logic** — `src/lib/code-block-copy.ts` (IMPL-LTTCE-PRV-00004):
   - `fenceText(node)` takes the text of the `<pre>`'s hast node — the Markdown source between the
     fences, one trailing line break dropped. Not the DOM: a Mermaid fence shows an SVG there, and a
     highlighted fence has its text split into `tok-*` spans that may not have arrived yet; the hast
     node is the same for every kind of block. `isMermaidFence(node)` picks the blocks that also get
     "Copy PNG image" and "Copy SVG".
   - `diagramSvgText(block)` gives the SVG for "Copy SVG": the *copy SVG* recorded for the diagram's
     container (below), or the SVG on screen while none is recorded yet; `null` for a diagram that
     failed to render. `serializeSvg` writes it with `XMLSerializer` — not `outerHTML`, which leaves
     the `<br>` in Mermaid's HTML labels unclosed — after removing literal `xmlns` attributes, which
     the serialiser would otherwise write a second time next to its own namespace declarations.
   - `copyText(text)` first copies **synchronously** through a focused off-screen textarea and
     `document.execCommand('copy')`, before anything is awaited — so, called from a click handler, it
     runs inside the user gesture WebKit (WKWebView, WebKitGTK) requires for the copy command. Only if
     that fails does it try `navigator.clipboard.writeText`; awaiting that first and falling back after
     a rejection could reach the copy command after the gesture had expired. The textarea route puts
     the user's previous focus and text selection back afterwards. It resolves a success flag and
     never rejects.
   - `copyDiagramImage(block)` (REQ-LTTCE-PRV-00007) copies the diagram's cached PNG
     (IMPL-LTTCE-MRC-00001) as a picture. The `<img>` comes from `diagramImage` in `preview-copy.ts`,
     the same function the selection copy substitutes diagrams with, so both paste the same picture.
     Two routes, both *started* before anything is awaited, so both run inside the click: first the
     copy command with that `<img>` in the HTML flavour (`execCommandCopy` with `html`, which fills
     `text/plain` and `text/html` from a `copy` listener on its textarea and fails when the WebView gives it
     no `clipboardData`), then `navigator.clipboard.write` with an `image/png` `ClipboardItem` built
     synchronously from the data URI (`pngBlob`), which replaces the first. If the image route is
     missing or refused (e.g. a WebView without image support on the clipboard), the HTML copy stays
     and decides the result. If it has not settled after `IMAGE_COPY_TIMEOUT_MS` (20 s, `settleWithin`),
     the copy counts as failed: the write may still land later or never, so the clipboard's content is
     unknown and success is not claimed. No PNG yet → failure, clipboard untouched; the PNG is rasterised in an
     idle slot after rendering, so this is only possible in the first moments after a diagram appears.

   No new dependency: no clipboard plugin, no icon library — the icons are inline SVG paths.
2. **React glue** — `src/components/CodeBlock.tsx` (IMPL-LTTCE-PRV-00005): the wrapper and the bar; one
   `CopyButton` component for all buttons (on a diagram: "Copy PNG image", "Copy SVG", "Copy Mermaid Code"), each
   with its own `idle | busy | copied | failed` state shown as
   icon, `title` and `aria-label`. `busy` (an hourglass, "Copying…", `aria-busy`) lasts from the click
   until the copy function resolves — for a text copy no longer than the click itself, for a picture
   up to `IMAGE_COPY_TIMEOUT_MS` — and ignores further clicks, so copies never overlap. The outcome is
   reset after `COPY_FEEDBACK_MS` — restarted by every click, also one
   with the same outcome as the last (each click sets a new feedback object). A button runs its copy
   function synchronously in the click and shows the flag it resolves; nothing to copy counts as a
   failed copy. A `mousedown` default is suppressed so clicking does not
   destroy the user's selection.
3. **The copy SVG** — `src/components/Mermaid.tsx` (IMPL-LTTCE-PRV-00007): the diagram's PNG cache
   (IMPL-LTTCE-MRC-00001) already chooses the SVG the clipboard should carry — the light re-render in
   dark theme with "Copy Diagrams On Light Background" on, else the one on screen. It now records that
   same SVG (`rememberDiagramSvg`) before rasterising it, so picture and SVG copies always agree, and
   drops it (`forgetDiagramSvg`) whenever the diagram renders again, so a new chart can never copy the
   old one's SVG. The record is a module-level `WeakMap` keyed by the container element — no attribute,
   so an export or a selection copy does not carry kilobytes of duplicated markup.
4. **CSS** — `App.css` (IMPL-LTTCE-PRV-00006): buttons hidden (`opacity: 0`) until `.code-block:hover`,
   `:focus-visible`, a non-idle state, or `@media (hover: none)`; GitHub's light/dark button colours on
   the preview's `data-theme`; the bar `display: none` in `@media print`, which also covers the PDF export.
   The `<pre>`'s block margin moves to `.code-block`, which is now the element github-markdown-css's
   `:first-child` / `:last-child` margin rules match (body, blockquote, table cell, alert).

**Keeping the buttons out of the document (REQ-LTTCE-PRV-00005).** The bar carries `PREVIEW_UI_ATTR`
(`data-lattice-ui`, defined in `preview-copy.ts` next to the other attributes the preview and its
serialisers share). `stripPreviewUi` removes every element so marked, and both serialisers call it:
`buildExportHtml` (HTML export, which carries only `preview-theme.css` and so could not hide it by CSS)
and `buildCopyHtml` (the diagram-copy rewrite). A selection copied by the WebView's own path
(REQ-LTTCE-MRC-00003) is not rewritten, so there the buttons are kept out by holding no text at all —
`aria-label` and `title` are attributes, the icons are SVG paths — and by `user-select: none`.

---

## Feature: Show Whitespace

<!--ARCH-LTTCE-WSP-00001-->
### Overview

Covers REQ-LTTCE-WSP-00001 / 00002 / 00003 / 00007. Ordinary whitespace (spaces and tabs) is visualized
in the edit pane by **reusing CM6[^cm6]'s built-in `highlightWhitespace()` extension** from
`@codemirror/view` — no new dependency. Invisible characters, which that extension does not know about,
are added by a small `MatchDecorator` + `ViewPlugin` pair from the same package (part 7 below) — still
no new dependency. The built-in extension marks stretches of spaces
with `.cm-highlightSpace` (rendered as a small centered dot per space) and each tab with
`.cm-highlightTab` (rendered as an arrow background image). Both are **mark decorations only**: no
widget insertion, no text mutation, no metric change — satisfying the "purely decorative" requirement by
construction. The feature is frontend-only by necessity (it decorates the CodeMirror render path; there
is no logic that could live in Rust beyond the persisted flag itself). Three cooperating parts:

1. **Extension** — `src/editor-extensions/show-whitespace.ts` (IMPL-LTTCE-WSP-00001):
   `showWhitespaceExtension` bundles `highlightWhitespace()` with an `EditorView.baseTheme` that dims
   the CM6 default marks to VS-Code-like subtlety, with separate `&light` / `&dark` scopes so the marks
   fit both GitHub editor themes (grey dot at 50 % alpha; tab arrow faded via opacity).

2. **Editor wiring** — `Editor.tsx` (IMPL-LTTCE-WSP-00002): new `showWhitespace` prop; the extension
   lives in a dedicated CM6 `Compartment` (same pattern as word-wrap and highlight-mark), so a settings
   toggle dispatches a `reconfigure` effect on the live view — immediate effect, no editor-state
   recreation, undo history preserved.

3. **Setting persistence** — `Settings.tsx` toggle (IMPL-LTTCE-WSP-00003, status labels
   "Visible"/"Hidden") writing the camelCase key `showWhitespace` through the existing
   `save_settings` IPC path; `settings.rs` field `show_whitespace` with serde default **false**
   (IMPL-LTTCE-WSP-00004); loaded in App.tsx's settings-loading path with the same strict
   `=== true` opt-in comparison used by `wordWrap`.

4. **Tab input** — `Editor.tsx` keymap entry `indentWithTab` plus `indentUnit.of('\t')`
   (IMPL-LTTCE-WSP-00005): browsers otherwise treat Tab as focus navigation, so without this
   binding no tab character can ever be typed (or visualized). CM6's `insertTab` inserts the
   configured *indent unit* — which defaults to two spaces — so the `indentUnit` facet must be
   set to a real tab for Tab to produce `\t`; selection-indent (`indentMore`) and auto-indent
   then use the same tab unit. Shift-Tab → `indentLess`. Accessibility: CM6's built-in
   Esc-then-Tab escape hatch is unaffected — this trade-off is the documented CM6 pattern for
   editors that need real tab input.

5. **Tab size** — setting `tabSize` (Rust field `tab_size`, IMPL-LTTCE-WSP-00008, serde default
   **2**, clamped to `TAB_SIZE_MIN..=TAB_SIZE_MAX` = 2..=8 in `load_settings_internal` because
   settings.json is hand-editable). The Settings panel exposes a numeric input
   (IMPL-LTTCE-WSP-00007) that clamps on input, mirroring the Rust-side clamp. `Editor.tsx`
   holds `EditorState.tabSize.of(n)` in its own compartment (IMPL-LTTCE-WSP-00006) so changes
   apply live. Because the indent unit is one real tab (part 4), indent width ≡ tab display
   width by construction — the two can never diverge, satisfying the "indent-unit and tab-size
   are the same" constraint without a second setting.

6. **Tabify / Untabify** — pure logic in Rust (`src-tauri/src/tabify.rs`,
   IMPL-LTTCE-WSP-00009), following the same backend-for-pure-logic split as table padding:
   `tabify_leading` / `untabify_leading` rewrite ONLY the leading whitespace run of each line
   in a 1-based inclusive line range (`None` = whole document), column-accurate (a tab advances
   to the next multiple of `tab_size`; tabify emits `width/tab_size` tabs + `width%tab_size`
   spaces; untabify emits `width` spaces). Exposed as Tauri commands `tabify_text` /
   `untabify_text` (0/0 line range = whole document), wrapped by the thin frontend service
   `src/services/Tabify.ts`. `Editor.tsx` drives them through
   `convertIndentationFromBackend(toTabs)` — the same snapshot → IPC → guarded-dispatch flow as
   TOC refresh and table padding (concurrent edits drop the stale result; the full-document
   dispatch preserves undo history). Scope: main-selection line range, whole document when the
   selection is empty; a selection ending exactly at a line start excludes that line. Invoked
   from the app menu ("Tabify/Untabify Indentation") and keymap `Mod-Alt-t` / `Mod-Alt-Shift-t`
   (T mnemonic; `Mod-Shift-t` was taken by TOC refresh).

7. **Invisible characters** — `show-whitespace.ts` (IMPL-LTTCE-WSP-0000A), covering
   REQ-LTTCE-WSP-00007. `highlightWhitespace()` knows only U+0020 and U+0009, so the characters
   that actually cause trouble (U+00A0 above all) are invisible even with the feature ON. A
   `MatchDecorator` built from `INVISIBLE_CHAR_CLASS` (`src/lib/invisible-chars.ts`, the same
   module the linter uses — see ARCH-LTTCE-LNT-00005) adds a mark decoration per occurrence,
   `.cm-invisibleChar`, plus `.cm-invisibleChar-zeroWidth` for characters with no advance width.
   `MatchDecorator` scans only the visible range and re-scans incrementally on update, so the
   cost does not grow with document size. Styling uses **only `background-color` and
   `box-shadow`**: neither participates in layout, so the "purely decorative, no metric change"
   requirement (REQ-LTTCE-WSP-00003) holds by construction — this is also the reason a
   zero-width character is marked with a 1px `box-shadow` ring rather than a replacing widget or
   a `border`, both of which would add width. The `title` attribute carries
   `describeInvisibleChar(code)` so hovering a mark names the character. The decorations live in
   the same compartment as the rest of the feature, so the existing Show Whitespace toggle
   governs them unchanged.

   *Scope note (deliberate):* the marks follow the Show Whitespace setting, which is OFF by
   default, so an author who never enables it still sees nothing. That is acceptable because the
   positions where an invisible character actually changes the rendering are covered by the
   always-on linter (ARCH-LTTCE-LNT-00005); this part is the "show me everything" complement, not
   the safety net. Making it always-on was rejected: it would put permanent marks in the editor
   for a setting the user turned off.

### Integration Point — Settings Robustness

<!--ARCH-LTTCE-SET-00001-->
Covers REQ-LTTCE-SET-00001. `parse_settings_lenient` in `settings.rs` (IMPL-LTTCE-SET-00001)
replaces the previous all-or-nothing `from_str(...).unwrap_or_default()`: fast path is an
unchanged whole-struct parse; on failure each top-level key of the raw JSON map is probed in
isolation (`{key: value}` → `Settings`, remaining fields defaulting via serde) and corrupt keys
are dropped before one final parse. The probe is generic over the single derived schema — no
field name, type, or default is duplicated (DRY), so future settings fields inherit the
protection automatically. Numeric range constraints stay in the dedicated clamps: Rust
`TAB_SIZE_MIN..=TAB_SIZE_MAX` on load, mirrored by the frontend's `src/lib/tab-size.ts`
(IMPL-LTTCE-WSP-0000A — single frontend source for min/max/default + `clampTabSize`, imported
by Settings.tsx and App.tsx; the Rust/TS constant pairing is documented at both sites since the
codebases cannot share one constant without codegen).

The **write side** is gated too (IMPL-LTTCE-SET-00002, covers REQ-LTTCE-SET-00002):
`save_settings_internal` (a) hard-fails unless the target path is a `settings.json` directly
inside a `.lattice` directory — reusing the exact `get_vault_root` shape check — so a
compromised WebView cannot turn the command into an arbitrary-path file write; and (b) clamps
`tab_size` before persisting, so the on-disk file never holds an out-of-range value even when
the IPC caller bypasses the Settings UI. Both gates sit in the pure `_internal` function, so
they are unit-testable without an AppHandle.

### Integration Point

`<Editor showWhitespace={m_showWhitespace}>` in App.tsx's main layout; both `<Settings>` render sites
(dedicated settings window and in-window modal) receive the value + setter pair. The compartment is
inert for scroll-sync, cursor flash, and the GFM linter — it only adds CSS classes inside existing
line DOM.

---

## Feature: Preview Copy Fidelity

<!--ARCH-LTTCE-CPY-00001-->
### Overview

Covers REQ-LTTCE-CPY-00001 / 00002. Copying from the preview pane puts the selected DOM subtree on
the clipboard as `text/html`. Two independent facts made `==highlight==` lose its yellow on paste
into MS Word / the new Outlook:

1. **Stylesheets do not travel with the clipboard.** The colour lived in App.css as
   `.markdown-body mark { background-color: … }`, so the copied fragment carried no colour at all.
2. **Word's HTML reader predates HTML5.** It has no default style for `<mark>` and discards unknown
   tags *together with their attributes* — so even an inline style on a `<mark>` would be dropped.

**Decision: fix it at the source, not at the clipboard.** `rehypeHighlightMark`
(IMPL-LTTCE-CPY-00001, `src/lib/rehype-highlight-mark.ts`) emits
`<span class="lattice-mark" style="background-color:…">` instead of `<mark>`. `<span>` is understood
by every HTML reader, and the colour is part of the markup. Chromium — and therefore WebView2 —
serializes the selected DOM subtree as-is, so the highlight survives **every** copy path (Ctrl+C,
the WebView context menu, drag-and-drop) with **no clipboard-event interception anywhere**.

- `App.css` keeps only *layout* for `.lattice-mark` (radius, padding). It deliberately carries no
  `background-color`: a colour there would be invisible in the app (the inline style wins) and
  would not reach the clipboard, i.e. exactly the original bug re-introduced.
- The colour is data, supplied per preview theme from `MARK_COLORS` in App.tsx
  (IMPL-LTTCE-CPY-00002) via the plugin's `{ color }` option, satisfying REQ-LTTCE-CPY-00002.
  Both values are **opaque `#rrggbb`** — no `rgba()`/`hsl()`. The consumer of this string is a
  foreign application's CSS parser (Word, Outlook, Pages, Google Docs), decades older than any
  WebView's; `#rrggbb` is the notation all of them accept. The dark value `#423d12` is the former
  `rgba(255, 215, 0, 0.22)` flattened over the dark preview background `#0d1117`, so it is
  pixel-identical on screen while remaining copy-safe.
- The print stylesheet restates the opaque light value with `print-color-adjust: exact`, since
  paper is always white.

**Rejected alternative — rewriting the clipboard in a `copy` handler.** Three successive variants
were tried and all failed in the release build: a React `onCopy` prop (never fires — the browser
dispatches `copy` at the selection, whose target for a multi-block selection is an ancestor such as
`<body>`, not the pane element); a document-level capture listener scoped by element containment
(drops Ctrl+A and any drag released past the text, both of which leave `anchorNode`/`focusNode` on
`<body>`); and an unscoped variant. The approach is inherently fragile because it depends on event
targeting and on intercepting one specific copy path. Emitting correct markup has none of those
dependencies and needs no runtime code at all.

### Platform Independence

The mechanism is **markup only** — no clipboard API, no event handling, no OS-specific code, and
therefore no platform variant in the sense of `DRY-and-Variants.md`. Every engine Lattice targets
serializes a copied selection's inline styles: Chromium (Windows WebView2, Android System WebView),
WebKit (macOS/iOS WKWebView), WebKitGTK (Linux). This was the decisive argument against the
rejected clipboard-event design: `clipboardData.setData()` semantics differ between Chromium and
WebKit, and on iOS/Android copy is initiated from the native selection callout, which need not
dispatch a JS `copy` event at all — that design could have passed on Windows and silently failed on
iOS.

### Integration Point

`rehypePlugins` in App.tsx's `previewMarkdown` `useMemo`, which now also depends on
`m_previewTheme`. No listeners, no refs, no clipboard APIs; scroll-sync and cursor-flash are
unaffected (cursor-flash inversion composes with the inline background exactly as it did with the
`<mark>` background).

### Verification

`rehype-highlight-mark.test.ts` asserts the hast the plugin builds;
`rehype-highlight-mark.render.test.tsx` asserts the **rendered DOM** — that a real
`<span class="lattice-mark" style="background-color: rgb(255, 224, 0);">` reaches the document and
that no `<mark>` exists anywhere. The rendered-DOM assertion is the meaningful one: what Chromium
serializes into the clipboard is the DOM, so a hast-only test can pass while the user-visible
behaviour is broken.

**Residual manual step.** Whether Word then honours `background-color` on a `<span>` cannot be
asserted from the test suite — no automated harness available here can drive a foreign
application's HTML importer. That single hop remains a manual paste check.

---
## Feature: Select All Scope

<!--ARCH-LTTCE-SEL-00001-->
### Overview

Covers REQ-LTTCE-SEL-00001 / 00002 / 00003 / 00004. The whole application is one DOM tree, so the
WebView[^webview]'s built-in Select All is document-wide by definition — it has no concept of the
edit pane, the preview pane, or the file-path display. The fix is not to fight the platform inside
either pane, but to decide *scope* before the platform gets the chord.

Four cooperating parts, all frontend (the decision depends on focus and view mode, neither of which
exists in Rust):

1. **Decision module** — `src/lib/select-all.ts`. `resolveSelectAllScope(ctx)` maps
   `{ focused element, pane roots, pane visibility }` to `'editor' | 'preview' | 'native' | 'none'`,
   and `selectElementContents(el)` performs the one DOM mutation the preview case needs.
   `isSelectAllChord(e)` isolates the key test. All three are pure of React and of globals, so the
   behaviour is unit-testable without mounting the application — the same split the GFM linter uses
   for `countTableCells`.

   Resolution order is load-bearing: **text field → pane containment → view-mode fallback**. A
   dialog `<input>` wins over the pane that contains it (REQ-LTTCE-SEL-00003); pane containment
   wins over the fallback, so clicking into the preview really does scope the next Ctrl+A to the
   preview even in a dual view; and only when focus is on chrome does the view mode decide, always
   preferring the edit pane when it is on screen.

   CodeMirror's editing surface is a `contenteditable` div, **not** an `<input>`, so it is
   deliberately not matched by the text-field test — the edit pane is recognised by containment.

2. **Key handling** — `App.tsx` (IMPL-LTTCE-SEL-00004), inside the existing window `keydown`
   listener. It stands down when `event.defaultPrevented` is already set: that is CodeMirror's
   signal that its own keymap handled the chord while the edit pane had focus, and CM6 stays
   authoritative for its own surface. The focused element is taken from `event.target` (a browser
   always targets keydown at the focused element, or `<body>`) with `document.activeElement` as the
   fallback for a non-element target.

   The listener is registered once and shares an effect with the print and wheel handlers, so the
   view mode is read through `viewModeRef` — the same ref-mirror pattern already used for the dirty
   flag and the open path (IMPL-LTTCE-FWT-00002), rather than re-registering all of them on every
   view switch.

3. **Pane addressing** — `editorPaneRef` (hit area: anywhere in the edit pane counts as "the editor
   has focus") and `previewBodyRef` (selection target: the rendered Markdown body, deliberately
   *not* the pane, so the pane's scroll chrome stays outside the selection). Refs rather than
   `querySelector` so a class rename cannot silently break Select All.

4. **Editor command** — `EditorHandle.selectAll()` (IMPL-LTTCE-SEL-00003) focuses the view and
   delegates to CM6's own `selectAll` command from `@codemirror/commands`, so multi-cursor state and
   selection history stay correct by construction rather than by a hand-built dispatch. Focusing is
   part of the contract (REQ-LTTCE-SEL-00004).

The preview case needs no clipboard work of its own: a selection over the rendered body is exactly
what the existing copy paths already expect, so `==highlight==` fidelity (ARCH-LTTCE-CPY-00001) and
diagram rasterisation (ARCH-LTTCE-MRC-00001) apply to it unchanged.

---

## Feature: Pasting Pictures

<!--ARCH-LTTCE-IMP-00001-->

### Overview

Covers Chapter IMP of the requirements. A picture pasted into the edit pane reaches the editor by one of two
routes and is then saved and linked by **one** shared path.

| Route | When | How the picture arrives |
| ----- | ---- | ----------------------- |
| Web engine | WebView2 (Windows), WKWebView (macOS) | as an `image/*` item of the paste event's `clipboardData` |
| Host read | WebKitGTK (Linux), whose paste event for a picture is **empty** — no item, no type, no file (measured on 2.52.6) | the frontend sees the empty paste and calls `read_clipboard_image`; the platform reads the clipboard with GTK |

Both end in `insertPastedImage` (`src/components/Editor.tsx`): `save_image` writes the PNG into
`<stem>_assets/` beside the document, and the Markdown link from `imageMarkdown` is put at the selection
(REQ-LTTCE-IMP-00001).

### The empty-paste signal — decided by content, not by platform

The editor never asks which OS it runs on. `isEmptyPaste` (`src/lib/paste-image.ts`) is true for a paste
with no item, no type and no text; only then is the host asked. On Windows and macOS a picture paste has an
item, so the host read never runs there; a truly empty clipboard costs one read that answers `None`.

### Host read — a `Platform` trait method

`Platform::read_clipboard_png` (`src-tauri/src/platform/mod.rs`) answers through a oneshot channel, like
`print_to_pdf`. The default answers `None` — right for Windows and macOS, whose engines hand the picture
over, and for the mobile stubs. `impls/linux.rs` overrides it: on the GTK main thread
(`run_on_main_thread`) it calls `gtk::Clipboard::request_image` — the asynchronous read, so the main loop
keeps serving while the owning application answers — and encodes the `Pixbuf` as PNG. The `gtk` crate was
already a Linux dependency; nothing new. The command `read_clipboard_image` (`lib.rs`) waits at most
`CLIPBOARD_READ_TIMEOUT` (5 s) and returns Base64, the encoding `save_image` takes, through
`clipboard_png_base64`.

---

## Feature: Spreadsheet Paste

<!--ARCH-LTTCE-TBL-00001-->

### Overview

Covers Chapter TBL of the requirements. A paste carrying a spreadsheet TSV grid is intercepted in the edit
pane, converted to a padded GFM pipe table by the Rust backend, and inserted only after the user confirms.
The split follows the same rule as TOC and Table Padding — **all string logic in Rust, a minimal IPC
wrapper plus UI in the frontend** — with one deliberate exception documented below.

### Rust Backend — `tsv_table.rs`

One public entry point:

```
analyze_tabular_paste(text: &str) -> TabularPaste { tabular, rows, columns, markdown }
```

- **Guard clauses first.** Empty payload, no TAB anywhere, or a payload that is already a Markdown table
  (a `|` row followed by an alignment-separator row) ⇒ `tabular: false`, and the frontend pastes verbatim
  (REQ-LTTCE-TBL-00007).
- **Grid scan.** `parse_tsv_grid` is a character-level scanner, not a `split`, because spreadsheets escape
  CSV-style: a cell containing TAB, newline or `"` is wrapped in `"` with internal quotes doubled
  (REQ-LTTCE-TBL-00005). CRLF, LF and lone CR all count as one row break; the trailing row break every
  spreadsheet emits does not produce a phantom row. An unterminated quote keeps its content rather than
  discarding it — losing pasted data is the worse failure.
- **Column floor.** Fewer than two columns ⇒ not tabular. A single copied spreadsheet column is
  indistinguishable from ordinary multi-line text, and a one-column table is never what the user meant.
- **Cell escaping.** `\` → `\\` first, then `|` → `\|`, then any embedded line break → `<br>`
  (REQ-LTTCE-TBL-00004). The backslash must be escaped first, otherwise the backslash inserted in front of
  a pipe would itself be escaped on a second pass and the pipe would come back to life.
- **Padding is delegated,** not reimplemented: the canonical unpadded table is handed to
  `table_format::pad_tables_in_document` (REQ-LTTCE-TBL-00006). One padding implementation, one set of
  alignment and minimum-dash rules, for both the "Pad Tables" command and this one.

**Change to `table_format.rs` required by this feature.** `split_table_row` previously split on every `|`.
Since pasted cells may now legitimately contain `\|`, the splitter treats a backslash and the character it
escapes as one unit, and a trailing `\|` is no longer mistaken for the closing delimiter. Without this, the
first padding pass over a pasted table would shred every row that contained a pipe.

### Frontend Glue

| Layer         | File                                    | Responsibility                                                                                                                                                     |
| ------------- | --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Service       | `src/services/TsvTable.ts`              | Wraps `invoke('analyze_tabular_paste_cmd', { text })`; also exports the synchronous pre-filter `mayBeTabular`.                                                      |
| Paste handler | `src/components/Editor.tsx`             | CodeMirror `domEventHandlers.paste`, after the existing image branch. Pre-filters, prevents default, awaits the verdict, opens the dialog, applies the user's answer. |
| Dialog        | `src/components/PasteTableDialog.tsx`   | The three-outcome confirmation, rendered by the application itself (REQ-LTTCE-TBL-00002).                                                                          |
| Placement     | `src/lib/block-insert.ts`               | `wrapAsBlock` — pure rule deciding whether the insertion needs a leading and/or trailing newline (REQ-LTTCE-TBL-00008).                                             |

**The one piece of detection that is *not* in Rust.** A DOM paste handler must decide synchronously whether
to call `preventDefault()`; it cannot await an IPC round-trip first. So `mayBeTabular` applies the weakest
possible test — "does the payload contain a TAB at all" — which is a deliberate *superset* of the backend's
rule, not a duplicate of it. When the backend then answers `tabular: false`, or the IPC call fails
outright, the handler inserts the raw clipboard text itself, so the user sees an ordinary paste either way.

**Why an in-app dialog rather than a platform one.** Lattice targets Windows, macOS, Linux, Android and
iOS. `window.confirm` blocks the WebView differently across those engines (and is suppressed entirely in
some mobile WebView configurations), and `@tauri-apps/plugin-dialog` has no meaningful presence in the
mobile builds. Markup rendered by the application behaves identically everywhere and — unlike a native
dialog — is drivable from the vitest suite.

### Spreadsheet Paste Flow Diagram

```mermaid
%%{init: {'theme': 'base', 'themeVariables': {
  'signalColor':     '#1a1a1a',
  'signalTextColor': '#1a1a1a',
  'lineColor':       '#1a1a1a',
  'actorLineColor':  '#1a1a1a',
  'fontSize':        '16px'
}}}%%


sequenceDiagram
    participant User
    participant CM as CodeMirror (paste event)
    participant Editor as Editor.tsx
    participant Svc as TsvTable.ts (Service)
    participant Rust as Rust — tsv_table.rs
    participant Dlg as PasteTableDialog.tsx

    User->>CM: Ctrl/Cmd-V (clipboard from Excel)
    CM->>Editor: paste event (text/plain)

    alt payload has no TAB
        Editor->>CM: let CodeMirror paste normally
    else payload has a TAB
        Editor->>CM: preventDefault()
        Editor->>Svc: TsvTable.analyze(text)
        Svc->>Rust: invoke('analyze_tabular_paste_cmd', { text })
        Rust->>Rust: parse grid → escape cells → pad via table_format
        Rust-->>Svc: { tabular, rows, columns, markdown }
        Svc-->>Editor: verdict

        alt not tabular, or IPC failed
            Editor->>CM: insert raw clipboard text
        else tabular
            Editor->>Dlg: open with rows × columns + preview
            Dlg-->>Editor: 'table' | 'plain' | 'cancel'
            alt 'table'
                Editor->>CM: insert padded Markdown table (whole lines)
            else 'plain'
                Editor->>CM: insert raw clipboard text
            else 'cancel'
                Editor->>Editor: no-op — document untouched
            end
        end
    end
```

### Verification

`tsv_table_tests.rs` covers the grid scanner and the escaping against real clipboard shapes (CRLF rows,
quoted multi-line cells, doubled quotes, pipes, trailing backslashes, non-ASCII). `table_format_tests.rs`
gained two cases for the escaped-pipe splitter. On the frontend, `PasteTableDialog.test.tsx` covers the
dialog's markup, keyboard contract and three outcomes; `Editor.paste-table.test.tsx` covers the wiring with
the Tauri command mocked (pre-filter, IPC contract, each outcome, and both fall-backs);
`block-insert.test.ts` covers the line-break rule.

---

## Feature: Copying Rendered Diagrams

<!--ARCH-LTTCE-MRC-00001-->

### Overview

Covers Chapter MRC of the requirements. The picture is produced **at render time** and consumed **at copy
time**, which is the only arrangement that works: a `copy` listener must fill the clipboard before it
returns, and turning an SVG into a PNG goes through the image decoder, which is asynchronous.

```
mermaid render ──▶ svg in the DOM
                        │  idle callback
                        ▼
                 rasterise to PNG ──▶ cached on the container as a data attribute
                                              │
   Ctrl+C in preview ──▶ clone selection ──▶ does the clone carry a cached PNG?
                                              │no ──▶ return; WebView copies as before
                                              │yes
                                              ▼
                                     swap container for <img src=data:…>, set
                                     text/html + text/plain, preventDefault
```

### Producing the image — `lib/svg-raster.ts` + `Mermaid.tsx`

`rasterizeSvg` serialises a clone of the SVG with explicit width/height, decodes it through an `Image`
from a `data:` URL, and draws it on a canvas at 2× over an opaque background. Mermaid's SVG is
self-contained (its CSS is an internal `<style>` element), so the canvas is not tainted and `toDataURL`
succeeds. `Mermaid.tsx` runs this in a `requestIdleCallback` after each render and parks the result, plus
the on-screen dimensions, on the container element — the same node a cloned selection carries, so the copy
path needs no lookup back into the live DOM.

**"Copy Diagrams On Light Background" (REQ-LTTCE-MRC-00005).** With the setting on and the application in
dark theme, the diagram is rendered a *second* time, off-screen, in light colours, and that is what gets
rasterised. Re-backgrounding the dark rendering is not an option: Mermaid draws dark-theme diagrams in
light colours, so white behind them gives white on white.

The light theme is requested with an `%%{init:…}%%` directive prepended to the diagram source rather than
through `mermaid.initialize`. `initialize` is global state, and several diagrams render concurrently —
flipping the theme under them mid-flight would repaint the wrong ones. Mermaid applies directives in
order, which gives the precedence the requirement asks for: our `theme: 'default'` first, the user's
Default-Mermaid-Init over it, and a directive inside the diagram last. The off-screen copy is never laid
out, so it has no box to measure; the on-screen SVG's dimensions are passed to `rasterizeSvg` explicitly.
A failed light render falls back to rasterising what is on screen.

Rasterising in Rust was rejected: it would mean an SVG-renderer crate, a heavy dependency for something the
WebView does natively, and it would then have to reproduce the WebView's font and layout decisions to
render the picture the user actually saw. The standing "pure logic belongs in Rust" preference does not
reach work whose purpose is to capture what the browser rendered.

The background colour comes from `lib/preview-theme.ts`, shared with the preview pane itself — two copies
of those hex values would drift, and the drift would only ever surface in somebody's pasted document.

### Consuming it — `lib/preview-copy.ts` + the listener in `App.tsx`

The listener is on the preview pane. It clones the selection, hands it to `buildCopyHtml`, and does
nothing at all if the answer is `null` — which it is whenever the selection carries no cached PNG,
including a diagram that has not been rasterised yet (REQ-LTTCE-MRC-00004). Interception is deliberately
this narrow so that REQ-LTTCE-CPY-00001 continues to hold, unmodified, for every other selection.

Rewriting works on a clone of the live nodes, so inline styles — the mechanism the highlight guarantee
rests on — survive by construction rather than by re-implementation.

### Verification

`preview-copy.test.ts` covers the transform: detection, substitution, sizing, multiple diagrams, the
not-yet-rasterised case, and inline-style preservation. `App.preview-copy.test.tsx` covers the wiring and
both sides of the boundary — a diagram selection is rewritten, a prose or highlighted selection is not
touched. `Mermaid.test.tsx` covers when the light copy is requested and with which init precedence, and
that a failed light render leaves the screen alone. `settings_tests.rs` covers the flag's default and its
lenient parse.

`svg-raster.ts` is **not** unit-tested: jsdom has no canvas and no SVG rasteriser, so neither the raster
nor its colours can be asserted here. It is kept minimal for that reason, fails closed to `null`, and
needs a manual paste check per platform and per theme.

---

## Feature: Headless CLI Export (HTML and PDF)

<!--ARCH-LTTCE-XPT-00001-->

### Overview

Covers Chapter XPT of the requirements. `lattice --export-html <path> ...` needs the exact HTML an
interactive Copy from the preview pane would produce — diagrams already substituted for their PNG, per
`ARCH-LTTCE-MRC-00001` above. That rendering only exists in the WebView (Mermaid, syntax highlighting,
the `remark`/`rehype` pipeline), so this feature does not reimplement a Markdown→HTML converter in Rust;
it drives the real renderer through an invisible window and hands the result back over IPC.

```
lattice --export-html a.md b.md          lattice --export-pdf a.md b.md
        │
        ▼ (setup_handler, before any visible window is built)
Rust: cli_args::requested_export_format() → export::run_export(paths, format)
        │  for each path, sequentially:
        ▼
  build_window_with_file_ex(path, Some(ExportLaunch))   invisible, unthrottled window,
        │                              __LATTICE_INIT_DATA__.exportFormat = "html" | "pdf"
        │                              __LATTICE_INIT_DATA__.exportSettleMs = render budget − 10 s
        ▼
  App.tsx checkLaunch(): Direct Push loads the file → normal preview render starts
        │                (pdf only: setViewMode(preview) + applyPrintStyle — see below)
        ▼
  waitForPreviewSettled(previewBodyRef,   MutationObserver until every .mermaid has
        │          exportSettleMs)         its PNG, a render error or a raster failure — same signal
        │                                  Mermaid.tsx writes for copy (IMPL-LTTCE-MRC-00001) — and
        │                                  no code block is still loading its highlighting
        │                                  still pending at the budget → export_ready({error}),
        │                                  never a partial document (REQ-LTTCE-XPT-00009)
        ├──────────── html ────────────┐              ├──────────── pdf ────────────┐
        ▼                              │              ▼                             │
  buildExportHtml(previewBodyRef)      │        (nothing to serialise —              │
   same substitution as buildCopyHtml, │         the document itself is the output)  │
   generalised to the whole document   │                                             │
        ▼                              │                                             │
  buildExportDocument(body, file name, │                                             │
   theme): doctype + head + preview    │                                             │
   sheets, KaTeX fonts inline, body in │                                             │
   .markdown-body  (ARCH-XPT-00004)    │                                             │
        ▼                              │              ▼                              │
  invoke('export_ready',{html})        │        invoke('export_ready',{html:null})   │
        ▼ (Rust)                       │              ▼ (Rust)                       │
  std::fs::write(<path>.html)          │        platform::print_to_pdf(window,        │
        │                              │          <path>.pdf) → host WebView         │
        │                              │          paginates and writes               │
        └──────────────┬───────────────┘──────────────┬──────────────────────────────┘
                       ▼
             window.close() → next path
```

### Why a real (invisible) window, not a second renderer

Rejected: parsing Markdown to HTML directly in Rust (or Node) for this mode. It would need its own
Mermaid rasteriser and its own reimplementation of every preview rendering rule (inline highlight styling
per `ARCH-LTTCE-CPY-00001`, syntax highlighting) — a second renderer that could silently drift from what
the interactive preview actually shows, defeating the "as though copy/pasting from the preview pane"
requirement at its source. Driving the same WebView the interactive app uses, just without showing its
window, is slower per file but structurally cannot drift.

### HTML — a self-contained document

<!--ARCH-LTTCE-XPT-00004-->

Covers REQ-LTTCE-XPT-00013 and REQ-LTTCE-XPT-00014. The preview's body is not enough on its own: KaTeX emits every formula as a
MathML copy (`.katex-mathml`) *and* an HTML/SVG layout (`.katex-html`), and it is `katex.min.css` that
hides the first, positions the second and clips the 400em-wide SVG each `\sqrt` bar is drawn with. The
interactive preview has that sheet through `App.tsx`'s import; a file on disk has only what is written
into it. The v0.3.32 export was the bare body, so browsers rendered the MathML natively, then the
unstyled layout spans as a line of text beside it, and every root bar as a page-wide rule.

`src/lib/export-document.ts` (IMPL-LTTCE-XPT-00008) therefore wraps `buildExportHtml`'s output:

- `buildExportDocument(body, title, theme)` — `<!DOCTYPE html>`, a head with `charset`, `viewport`,
  the escaped file name as `<title>` (`printTitleFor`, the same name the print header uses) and one
  `<style>`; the body content placed unchanged inside `<article class="markdown-body" data-theme>`, so
  REQ-LTTCE-XPT-00001's "the preview, as rendered" still holds.
- The `<style>` holds the preview's own stylesheets, imported with Vite's `?raw` — the very files the
  preview loads, in the order `App.tsx` imports them, so they cannot drift across an upgrade:
  `src/preview-theme.css`, KaTeX's sheet, then github-markdown-css; then a few lines of page frame
  (`exportPageCss`: the theme's page background from `PREVIEW_THEME_COLORS`, a centred 980 px column).
  A sheet containing `</style` throws (`joinStylesheets`) rather than ending the element early.
- Its fonts are embedded as `data:` URLs: `import.meta.glob` over `katex/dist/fonts/*.woff2` with
  `?url&inline` (`exhaustive: true`, needed inside `node_modules`), and `inlineKatexFonts` rewrites each
  `@font-face` `src:` list to that one woff2 URL. Only woff2 is embedded — every browser that renders
  KaTeX reads it — and the woff/ttf fallbacks are dropped, since a relative `fonts/…` URL would point
  nowhere beside the exported file. A font the sheet names but the build did not embed throws, which
  fails that file (REQ-LTTCE-XPT-00003) rather than writing one that quietly renders in system fonts.

**One KaTeX release, renderer and sheet alike.** A KaTeX sheet lays out only the HTML of its own release:
0.18 renamed its layout classes (`base` → `katex-base`, `strut`, `sizing`, `root`, `overline`, …). When
Dependabot moved Lattice's own `katex` to 0.18 (PR #39), `rehype-katex`, `micromark-extension-math` and
`mermaid` still declared `^0.16` and kept nested 0.16.47 copies, so the preview rendered 0.16 HTML under
the 0.18 sheet — sub/superscript sizes, root indices and overlines unstyled, in the preview and in every
export — and shipped a KaTeX with a published advisory (GHSA-238p-pmpm-9mq7). `package.json`'s
`overrides` maps every `katex` to `$katex`, the version of the direct dependency, so a bump moves all of
them together; a unit test fails if `package-lock.json` ever holds a second copy again.

**Embed, do not link.** Linking KaTeX from a CDN would cost ~1 KB instead of ~370 KB per file, but the
file would then render correctly only online, and opening it would make the reader's browser contact a
third-party server — for a local-first editor, a privacy leak the user never asked for.

**Loaded on the export path only — and before the settle wait.** The module carries ~370 KB of font
data; `App.tsx` reaches it with a dynamic `import()` in the HTML export branch, so Vite emits it as a
separate chunk and an interactive launch never parses it. The import is awaited *before*
`waitForPreviewSettled`, never between it and `buildExportHtml`: from the moment the preview is seen
settled to the moment it is serialised there must be no `await`. The first version imported it after
the wait; loading the chunk yielded to the event loop, a re-render in that gap reset the diagrams and
the code highlighting, and linux-desktop wrote a file with 0 of 4 diagrams and uncoloured code (CI run
37351395621). The PDF path has a gap of the same kind — `export_ready` is an IPC round trip before
the host prints — which predates this change and has not been seen to fail.

**The preview's look, not the app's (REQ-LTTCE-XPT-00014).** Syntax highlighting is `<span
class="tok-…">` markup (ARCH-LTTCE-PRV-00002) whose colours are CSS rules scoped to
`.markdown-body[data-theme="light"|"dark"]`; the document look comes from github-markdown-css, scoped
to `.markdown-body`. The first self-contained export carried neither — nor the class and theme they
are keyed on, since `buildExportHtml` serialises the preview root's *inner* HTML — so every token was
drawn in the text colour. The theme overrides and the token palette therefore moved out of `App.css`
into `src/preview-theme.css`, imported by `App.tsx` for the pane and embedded by the export: one copy
of the palette, two consumers. `App.css` keeps the app chrome (panes, toolbar, scrollbars, cursor
flash), which must never reach a document. Moving the block was checked against the cascade: every
declaration in it that another `App.css` rule could tie with is `!important` or uniquely specific,
so the pane renders as before.

**The theme is read from the DOM.** `App.tsx` passes `resolveExportTheme(previewRoot.getAttribute
('data-theme'))` — what the preview root actually shows when the export fires, not React state captured
by the init closure (the stale-closure trap). Anything but `dark` resolves to `light`. At the time of
writing the preview theme is always `light`: `m_previewTheme` has no setter in use, so the dark path
is supported and unit-tested but dormant.

**Highlighting must have finished.** Each language's parser loads on demand, so `HighlightedCode`
renders plain text first and the tokens a moment later. The export used to wait only for diagrams, and
the demo's code was highlighted by the time its four diagrams settled — luck of timing; a document
without diagrams settles at once. `HighlightedCode` now marks its `<code>` with
`HIGHLIGHT_PENDING_ATTR` (`data-lattice-highlight-pending`) while the parser for its current tag is
loading, and removes it when the load resolves — with a language, or with `null` for an unknown tag or
a failed load, so it cannot stay forever. `waitForPreviewSettled` (formerly `waitForDiagramsSettled`)
counts these as `codePending` and observes the attribute alongside the diagram ones; the single
render-budget backstop of REQ-LTTCE-XPT-00009 covers both, and `describeUnsettledPreview` turns code
still pending at the backstop into a failure naming the count. Inline highlight styling (`==mark==`)
already travelled inline (ARCH-LTTCE-CPY-00001).

**Why the frontend, not Rust.** Rust writes the file, so wrapping it there looks natural. But the
content is npm package assets: Rust would have to `include_bytes!` each font out of `node_modules`,
add a base64 encoder, and keep a hand-written font list in step with KaTeX's. Vite already resolves,
encodes and versions exactly these files for the preview, and the tests can check the result against
the sheet actually bundled.

### Rust — `export.rs` + `lib.rs`

`build_window_with_file` (the existing Direct Push window builder shared by every startup path — CLI
association, `RunEvent::Opened` on macOS, `open_new_window`) is split into a thin wrapper plus
`build_window_with_file_ex(app, path, export: Option<ExportFormat>)`, which additionally makes the
window invisible (`.visible(false)`) and unthrottled (`.background_throttling(Disabled)`, see *No
timers on the export path* below) and adds `exportFormat: "html" | "pdf"` to the injected payload
when `export` is `Some`. Every existing call site is unaffected — `export` is `None` through the
wrapper.

`ExportFormat` is the single source of truth for everything that differs between the two modes: the
CLI flag, the output extension, and the token the frontend switches on. `cli_args.rs` derives its flag
scan from `ExportFormat::ALL` rather than repeating the strings, so a third format cannot be half-added
(a unit test walks `ALL` and asserts the round trip).

`ExportState` (managed Tauri state) holds at most one pending export: a
`oneshot::Sender<Result<Option<String>, String>>` **plus the label of the one window allowed to
complete it**.

That label is not bookkeeping. Files are exported one at a time, which is *not* on its own enough to
say which window an `export_ready` belongs to: closing a window does not discard a signal its
renderer has already begun sending, so a file that hit `EXPORT_TIMEOUT` can emit `export_ready` after
the *next* file has installed its own sender — handing file N+1 the document of file N, saved under
file N+1's name, while file N+1's genuine completion is dropped as "nothing pending". Silent
wrong-content, not a crash. `export_ready` therefore takes `tauri::Window`, compares `window.label()`
against the pending label (`is_expected_sender`, pure and unit-tested), and discards plus logs
anything else. The label is generated *before* the window is built and handed to
`build_window_with_file_ex`, so the binding exists before the window can say anything. The payload says what the
*frontend* has to report: `Ok(Some(html))` for an HTML export, `Ok(None)` for a PDF export (settled,
nothing to hand over — Rust prints it), `Err(message)` when the frontend could not render at all. That
last arm is new: the HTML path previously signalled failure by handing back an empty string, which Rust
could only log as "produced no HTML"; the reason now survives the IPC hop.

`run_export` awaits each file's sender with a bounded
`tokio::time::timeout` (REQ-LTTCE-XPT-00003): a stuck or slow file is logged and skipped rather than
hanging every file after it, the window is always closed whether the file succeeded or not, and the
process exits with a non-zero status if anything failed.

**The bound is two values, not one (REQ-LTTCE-XPT-00008).** `render_timeout(is_first_export)` returns
`FIRST_RENDER_TIMEOUT` (90 s) for the first file of a run and `RENDER_TIMEOUT` (45 s) for the rest.
Only the first export pays cold-start cost — paging the executable and the WebView frameworks in,
constructing the process's first WebView, parsing the frontend bundle — and on a macOS arm64 CI
runner that was the difference between a 4 s and a 1 s launch, and between missing and meeting the
old 20 s budget on a document whose *warm* render took 17 s. "First" comes from `enumerate()` in the
loop rather than a flag, so the policy needs no mutable state, and `render_timeout` is pure and
unit-tested without a WebView.

Widening these is close to free, which is the point worth keeping in mind if they are ever revisited:
the wait ends on the frontend's `export_ready` signal, never on the clock, so a healthy export
finishes the moment it is ready no matter how large the bound. The bound exists only to decide when a
render is declared wedged. Two consequences are recorded so they are not rediscovered: the timeout
message names the elapsed budget (so "too slow" and "too tight" can be told apart in a CI log), and
`RUN_TIMEOUT` in `examples/export_demo.rs` — the harness's own kill switch — must stay above
`FIRST_RENDER_TIMEOUT + PDF_PRINT_TIMEOUT` plus startup, or the harness kills a run the app would have
completed. It was 120 s and is now 300 s for exactly that reason.

**One bound, owned by Rust, and a timeout is never a success (REQ-LTTCE-XPT-00009).** The frontend's
wait for diagrams (`waitForPreviewSettled`) is itself bounded — a stuck diagram must not hang the
window — and that bound used to be its own hard-coded 8 s. When the render budget above was raised
to 90 s, the 8 s clock silently became the real limit, and because the wait *resolved as though
settled* when it ran out, a cold macOS Intel render that took ~9 s exported at most 2 of its 4 diagrams and
exited 0. Two rules now close that off:

- The settle budget is **derived, not set**: `settle_budget(render_timeout(..))` is the render budget
  less `SETTLE_MARGIN`, handed to the frontend as `__LATTICE_INIT_DATA__.exportSettleMs` via
  `ExportLaunch`. The margin is 10 s because Rust's clock starts when the window is built, while the
  frontend's starts only after it has booted and loaded the file (~3 s cold on a macOS CI runner). Raising the render budget raises it with it. The margin makes the frontend give up
  first, because only the frontend can say *which* diagrams are missing; Rust's own timeout remains
  as the backstop for a renderer that never answers at all.
- The wait **reports** rather than resolves: it returns `{ pending, total }`, and
  `describeUnsettledPreview` turns any `pending > 0` into an error ("3 of 5 diagram(s) had not
  finished rendering after 80s — refusing to export an incomplete document"), which `App.tsx` throws
  into the existing `export_ready({ error })` path. Rust logs it and fails that file exactly as it
  would any other render failure. A diagram that fails to render (a Mermaid syntax error) still
  counts as settled — its error block *is* what the preview shows.

**No timers on the export path (REQ-LTTCE-XPT-00010).** The export window is invisible, and an
invisible window is a hidden page to the WebView: macOS WebKit delays, then suspends, a hidden page's
timers and idle callbacks. The export used to need both — the diagram wait polled every 100 ms, and
`Mermaid.tsx` produced each PNG in an idle callback — so the same build passed in ~9 s one day and
produced nothing in 90 s the next (macos-intel, 2026-09-27), with even the frontend's own 80 s deadline
failing to fire in time. Three changes remove the dependence rather than widen a budget:

- **The window opts out.** `build_window_with_file_ex` adds
  `.background_throttling(BackgroundThrottlingPolicy::Disabled)` to export windows only — WKWebView's
  `inactiveSchedulingPolicy = none`, honoured on macOS 14+. It is a plain builder call with no
  `#[cfg]`: where the host offers no such switch (WebView2, WebKitGTK) it is a no-op. No such stall has
  been seen on the Windows or Linux legs; the other two changes below do not rely on this one.
- **The export drives the PNG instead of waiting for idle time.** `App.tsx` sets `EXPORT_MODE_ATTR` on
  `<html>` *before* loading the document; `Mermaid.tsx` then rasterises as soon as the SVG is in the DOM.
  The interactive app keeps the idle deferral, where not competing with rendering is the point.
- **Every diagram reaches a final state, and the wait sees it at once.** A rasterisation that returns
  nothing now sets `DIAGRAM_PNG_FAILED_ATTR` (before, the diagram looked "still rendering" forever), and
  `waitForPreviewSettled` reacts to attribute and subtree mutations through a `MutationObserver` —
  microtasks, which no page-visibility policy throttles. A raster failure fails the export at once with
  its own message ("1 of 4 diagram(s) could not be converted to an image"), not a budget overrun.

The budgets of REQ-LTTCE-XPT-00008 / 00009 are unchanged. They now bound only a renderer that never
answers — the one case that genuinely needs a clock.

**A Tauri runtime gap, found while verifying this feature.** `AppHandle::exit(code)` (tauri 2.11.5,
`tauri-runtime-wry`) sets `ControlFlow::Exit` on `RequestExit(code)` but never threads `code` through to
`std::process::exit` — the OS-level exit status is always `0` regardless of what was requested, unless
the `.run()` callback does that itself. `run()`'s `exit_with_requested_code` now does exactly that on
`RunEvent::ExitRequested { code: Some(code), .. }` with a nonzero `code`; ordinary shutdown (`code` `0`
or `None`) is untouched. Discovered because `--export-html` on a missing file exited `0` before this fix,
which would have made REQ-LTTCE-XPT-00003's failure signal silently unusable for every caller of
`lattice`'s CLI, not only this feature.

### Frontend — `App.tsx` + `lib/preview-copy.ts`

`checkLaunch`'s existing Direct Push branch (unmodified for the ordinary launch path) gains one
additional step when `initData.exportFormat` is set: wait for the preview to settle, then either
serialise it (`html`) or simply signal that it has settled (`pdf`) — no editor UI is shown or becomes
interactive in either mode.

- `waitForPreviewSettled` (`lib/preview-copy.ts`) watches `.mermaid` containers under the preview
  root with a `MutationObserver` until each one carries `DIAGRAM_PNG_ATTR` (`Mermaid.tsx`'s PNG cache,
  `ARCH-LTTCE-MRC-00001`), has failed to render (`pre.error`), or could not be rasterised
  (`DIAGRAM_PNG_FAILED_ATTR`). A bounded timeout remains only as the backstop for a renderer that never
  answers (see *No timers on the export path* above).
- `buildExportHtml` reuses `substituteDiagrams` — the exact function `buildCopyHtml` uses for a clipboard
  selection — but over the *whole* preview body and unconditionally (`buildCopyHtml` returns `null` for a
  diagram-free selection by design, per `REQ-LTTCE-MRC-00003`; a whole-document export has no such
  opt-in gate).

### PDF — the host WebView is the PDF writer

<!--ARCH-LTTCE-XPT-00002-->

Covers REQ-LTTCE-XPT-00004..00006. The same "do not build a second renderer" argument that shaped the
HTML path decides the PDF path too, and more sharply: pagination, widow/orphan handling, page breaks
inside tables and code blocks, `@page` margin boxes — all of it already exists, correct and tested, in
the engine rendering the preview. A Rust HTML-to-PDF crate would be a second layout engine, and none of
them implement enough modern CSS to reproduce the preview; the export would visibly differ from what
Ctrl-P produces on the same file, which is exactly the drift REQ-LTTCE-XPT-00004 exists to forbid.

So `--export-pdf` reuses the whole HTML pipeline up to "the preview has settled", and then asks the
host WebView to print *that same live document*:

| Platform | API                                               | Result                       |
| :------- | :------------------------------------------------ | :--------------------------- |
| Windows  | `ICoreWebView2_7::PrintToPdf`                     | WebView2 writes the file     |
| Linux    | `WebKitPrintOperation` + GTK `output-uri` / `output-file-format` | WebKitGTK writes the file |
| macOS    | `WKWebView printOperationWithPrintInfo:` + `NSPrintOperation` (save job, no panel) | AppKit writes the file |

The macOS row originally used `createPDFWithConfiguration:completionHandler:`. That is a *snapshot*
API, not a print: one page the size of the (invisible) window, no print stylesheet, no pagination. The
v0.3.28 release shipped exactly that — a single 800 × 568 pt landscape page — and it was replaced by a
real print operation (ARCH-LTTCE-XPT-00003).

**Selection is a manifest concern, as everywhere else in `platform/`.** `print_to_pdf` is a new method
on the existing `Platform` trait in `platform/mod.rs`; `build.rs` already copies exactly one
`impls/<os>.rs` into `$OUT_DIR/platform_impl.rs`, so no source file gains a `#[cfg(target_os)]` and the
off-target code is never compiled. The host crates (`webview2-com` + `windows`, `webkit2gtk` + `gtk` +
`glib`, `objc2` + `objc2-foundation` + `objc2-app-kit` + `objc2-web-kit`) are declared under
per-target dependency tables in `src-tauri/Cargo.toml`, pinned to the versions wry already resolves,
so no second copy of any of them enters the graph. Their versions must follow wry's after every
dependency update: a stale Windows pin does not merely duplicate a crate, it breaks the build.

**No crate is new to the graph.** The snapshot API once needed `objc2-web-kit`'s
`WKPDFConfiguration` feature, recorded here at the time as widening the graph by
`objc2-javascript-core` and `objc2-security`. The print operation needs only AppKit classes wry itself
uses for its own `print()`; `block2` and that feature were dropped, and `cargo update -p lattice` then
locked 0 new packages (2026-09-27). The two crates remain in the graph, through other dependents.

**Linux needs a named printer, and it must be the file one (REQ-LTTCE-XPT-00007).** GTK's
`output-uri` / `output-file-format` settings say *where* the output goes, not *who* produces it. With
no printer named in the settings, GTK resolves the host's default printer through its CUPS backend
first — so a host with no printer fails with "Printer not found" and writes nothing, which is how the
Linux CI leg found this. `impls/linux.rs` therefore restricts the process to GTK's **file** print
backend and names that backend's printer in the settings. Narrowing the backend costs no feature:
`print_to_pdf` is reached only from `export.rs`, which always writes a file, and Lattice has no
print-to-paper feature at all.

Two details are deliberate and were both review findings on the first attempt:

- **The backend is selected on `gtk::Settings`, not through `GTK_PRINT_BACKENDS`.** Setting the
  environment variable would be undefined behaviour — by the time an export runs, tokio workers, the
  `notify` watcher thread and glib's pools are live, and POSIX `setenv` mutates the global `environ`
  with no synchronisation against a concurrent `getenv`. It would also be wrong to *defer* to an
  inherited value: a desktop setting `GTK_PRINT_BACKENDS=cups` would leave the file backend unloaded
  and reintroduce the very failure. The GTK setting is applied unconditionally instead.
- **The printer's name is resolved through gettext, not hard-coded.** GTK translates that name, and
  gtk-rs 0.18 binds no printer enumeration (there is no `gtk::Printer`), so it cannot be read back
  without unsafe FFI into `gtk_enumerate_printers`. Asking `glib::dgettext` for the same msgid in
  GTK's own `gtk30` domain returns exactly the string GTK registered, in any locale, with no unsafe
  code — and with no catalogue installed gettext returns the msgid, which is the C-locale name.
  `LATTICE_GTK_PRINTER` remains as an override.

`Platform::print_to_pdf` carries a **default implementation** that refuses with a bounded, logged
error. That is deliberately what the Android and iOS stubs get: neither has a verified print-to-PDF
path, and REQ-LTTCE-XPT-00006's last sentence requires "this platform cannot" to be a loud failure
rather than a silent success. It also means the mobile stubs did not have to be touched to add the
method.

Every host API here reports completion through a callback, and each has more than one way to finish
(setup error before the callback is registered, success callback, failure callback). `PdfDone` —
one small `Arc<Mutex<Option<Sender>>>` in `platform/mod.rs` — makes "whichever happens first wins, the
rest are ignored" a single shared rule instead of three hand-rolled guards, and bridges the
`oneshot::Sender` (consumed on send) into the `Fn` closures these APIs require. `export.rs` awaits it
under `PDF_PRINT_TIMEOUT`, so a print that never reports still fails that one file rather than the run.

### Page geometry — decided once, in Rust

<!--ARCH-LTTCE-XPT-00003-->

Covers REQ-LTTCE-XPT-00011 and REQ-LTTCE-XPT-00012. Left to themselves the three hosts produced three
different pages from one document: WebView2 defaulted to US Letter, WebKitGTK to A4 with GTK's
near-zero margins (it ignores the CSS `@page` margin entirely), and macOS took a window-sized snapshot.
The page is therefore decided in one place and handed to every host explicitly:

- **`src-tauri/src/paper.rs`** (IMPL-LTTCE-XPT-00007) — pure and host-tested. `PaperSize` (`a4`,
  `a3`, `letter`; A4 the default) is the single table of names and sizes; `PageMargins` is the single
  margin rule — `HEADER_FOOTER_MARGIN_MM` (20, mirroring `PRINT_DEFAULT_MARGINS_MM` in `print-style.ts`) all
  round for a host that draws the running header and footer, otherwise `COMPACT_MARGIN_MM` (10) top,
  right and bottom with `BINDING_MARGIN_MM` (20) on the left; unit conversions give each host its own
  unit.
- **`Platform::draws_page_header_footer`** — the one host fact the margins depend on: `true` for
  WebView2 (Chromium draws the page-margin boxes), the default `false` for WebKitGTK and WKWebView.
  `platform::page_margins()` applies `PageMargins` to it; the backends hand the result to their
  page-setup API and `export.rs` logs it, so the log states the margins actually used. The consumer
  asks a capability; it never branches on the platform.
- **`platform/cli_args.rs`** — `paper_size_in` reads `--paper <name>` / `--paper=<name>`;
  `file_paths_in` skips every valued option's value (`VALUED_OPTIONS`), so a paper name is never taken
  for a file. `setup_handler` validates the paper before anything else in a PDF run, so a bad value
  exits 1 before any window exists.
- **`Platform::print_to_pdf(window, out_path, paper, done)`** — each backend sets paper, portrait and
  margins through its own page-setup API: WebView2 `ICoreWebView2PrintSettings` (inches), GTK
  `GtkPageSetup` + `GtkPrintSettings` (millimetres), AppKit `NSPrintInfo` (points).
- **The CSS half — one `@page` margin, the same value.** A host API margin alone is not enough on
  macOS: while printing, WebKit takes the page margin from the document's CSS `@page` rule and writes
  it back over `NSPrintInfo`'s. Logged on CI run 36527742324: `NSPrintInfo` held 28 / 28 / 28 / 57 pt
  before the print operation ran and 56.69 pt on every side after it — `App.css`'s then
  `margin: 2cm`, which beat a later injected `@page` margin as well (why it won is not established).
  So the document now has **exactly one** page-margin declaration: `App.css`'s `@page` declares none
  (a unit test guards that), and `src/lib/print-style.ts` (`buildPrintStyleCss`) writes the margin
  into the `@page` rule it injects before every print. For `--export-pdf` that is the same
  `platform::page_margins()` value the host API gets, carried to the window as
  `__LATTICE_INIT_DATA__.exportPageMarginsMm` (`ExportLaunch::page_margins_mm_json`, PDF only;
  validated by `resolvePageMargins`). For interactive Ctrl-P, and for a missing or malformed export
  value, it is `PRINT_DEFAULT_MARGINS_MM` (20 mm, mirroring `HEADER_FOOTER_MARGIN_MM`). CSS and host
  API then agree on every host — and should a WebView drop the injected rule, no competing CSS margin
  is left, so the host API's identical value applies. **Unverified:** that the interactive `print()`
  of WKWebView and WebKitGTK fires `beforeprint`; if it does not, an interactive print there gets the
  host's default page margins instead of 2 cm.
- **`beforeprint` during an export keeps the export's margins.** With `App.css`'s margin gone, CI run
  37221149163 still logged 56.69 pt on every side after the macOS run. The only uniform 2 cm left in
  the document was `PRINT_DEFAULT_MARGINS_MM`, which `App.tsx`'s `beforeprint` handler wrote — so
  WebKit on macOS fires `beforeprint` when its print operation starts, and the handler replaced the
  export's style with Ctrl-P's. The export path therefore keeps its resolved margins in
  `exportPageMarginsRef`, and the handler passes them on: whether or not a host fires the event, the
  injected rule carries the export's margins.
- **`written_pdf_result`** (`platform/mod.rs`) — every backend reports success only when the host
  says so *and* a non-empty file exists; a host's "finished" alone is not evidence of a file.
- **`resolved_output_path`** (`export.rs`) — the output path is made absolute once, before any
  backend sees it. GTK's `output-uri` must be a `file://` URI and refuses a relative path, so
  `lattice --export-pdf demo.md` failed on Linux until 2026-09-28.

The same routine is what an interactive "Export to PDF…" command must call, so that a script and a
person exporting the same document get the same page.

**Header and page numbers are Chromium-only.** The running file-name header and "Page X of Y" footer
are CSS page-margin boxes (`@top-center`, `@bottom-center`). Per MDN's compatibility data, Chromium
renders them (since 131); WebKit and Firefox do not. So Windows PDFs carry them and Linux and macOS
PDFs do not — and neither does an interactive print on those platforms. This is recorded as a known
limitation; closing it needs a different mechanism than CSS and has not been decided. Until it is, the
pages that lack them do not keep the 2 cm the header and footer would need: their top, right and bottom
margins are 1 cm (`PageMargins::WITHOUT_HEADER_FOOTER`).

### Frontend — what `beforeprint` would have done

The host print APIs write the file directly, and **an export cannot rely on a `beforeprint` event**:
WebView2's `PrintToPdf` fires none, while WebKit on macOS does (see the margin note above). But some of
Lattice's print rules are runtime values, not static CSS — the `@page @top-center` running header
carries the file name, the body point size is scaled from an 11 pt baseline by the live zoom, and the
`@page` margin is the only one in the document (see above) — and those are injected by `App.tsx`'s
`beforeprint` handler. Left alone, `--export-pdf` would silently
produce headerless, unzoomed pages that an interactive Ctrl-P on the same file does not.

That runtime half therefore moved out of the handler into `lib/print-style.ts`
(`buildPrintStyleCss` / `applyPrintStyle` / `removePrintStyle`), which both callers now use: the
interactive `beforeprint`/`afterprint` pair, and the export path, which calls `applyPrintStyle`
explicitly before signalling settled. One definition, so the two cannot diverge — and, being pure
string/DOM work, it is directly unit-testable, which the inline handler was not.

The export path additionally forces the preview view. The print stylesheet picks which pane reaches
the page from `data-view-mode`, and `edit` — the startup default — would put raw Markdown source on
the paper; an export always means the rendered document, so the mode is forced rather than inherited
from whatever the user's saved settings happen to be.

**It is forced with `flushSync`, and that detail is the whole fix.** `waitForPreviewSettled`
evaluates its predicate before its first `await`, so a document with no diagrams settles *without
ever yielding to the browser*. A plain `setViewMode` only schedules a commit, so on that path
nothing guarantees the DOM carries `data-view-mode="preview"` by the time the signal is sent — the
code was relying on the renderer winning a race against an IPC hop. `flushSync` commits it before
the signal can be sent. A guard then re-reads the committed attribute and fails the file loudly if
it somehow did not take: per REQ-LTTCE-XPT-00006 a wrong-looking PDF reported as success is worse
than a file that failed.

**How far the defect actually reached, measured rather than assumed.** Under jsdom the ordering is
deterministically wrong: reverting `flushSync` makes the regression test read `edit` at the instant
of the signal, every run. On the real Windows host it did *not* manifest — exporting the same
diagram-free file with and without `flushSync` produced PDFs differing in exactly six bytes, all of
them inside the `CreationDate` — because the IPC round trip to Rust plus WebView2's print setup is
far slower than React's scheduler. So this was a latent race on Windows, not observable damage, and
the fix removes the timing dependence rather than repairing broken output. It is recorded this way
deliberately: the other hosts run this same code on different schedulers and have never been
executed at all.

It was found in review, not by the tests, because the only document exercised by hand
(`docs/demo/demo.md`) contains four Mermaid diagrams — so the settle loop always yielded and always
gave React its commit. `App.test.tsx` now samples `data-view-mode` *at the instant of the signal*
rather than afterwards (a `waitFor` assertion passes on a value that only arrives later, which is
exactly how the defect hid), and does it on deliberately diagram-free content.

### Verification

`export.rs`'s pure, Tauri-free logic is unit-tested: `export_output_path` for the extension-swap rule of
REQ-LTTCE-XPT-00002 *and* REQ-LTTCE-XPT-00005 (including that the two formats of one source cannot
collide), `ExportFormat::from_flag` for flag recognition and near-miss rejection, and `write_html` for
the empty/absent-document refusal and the silent-overwrite rule. `cli_args.rs` tests
`export_format_in` over synthetic argv — every flag, no flag, near misses (`--export`, `-export-pdf`,
`--export-pdf=x`, wrong case), and which flag wins when both are given. `is_expected_sender` covers
the stray-signal guard: the expected window accepted, a different window rejected, every window
rejected once the slot is empty, and no prefix or case leniency (so `lattice-1-window` cannot be
completed by `lattice-10-window`). `platform/mod.rs` tests `PdfDone`: first result wins, later ones
ignored, failures forwarded verbatim, no panic when the receiver is already gone — and
`written_pdf_result`: success only with a non-empty file, a stale file never turning a reported
failure into success. `paper.rs` pins every paper's size in each unit against the standards, the
default, case-insensitive names and portrait orientation; `cli_args.rs` tests `paper_size_in` (both
spellings, position, default, unknown and missing values, first-wins) and `file_paths_in` (a paper
value is never a file path).

On the frontend, `print-style.test.ts` covers the extracted print stylesheet (header text, zoom
scaling, CSS-string escaping of a Windows path with quotes in it, the non-finite-zoom guard,
idempotent apply, no-op remove). `App.test.tsx` covers the launch branch itself: an ordinary launch
never signals, `html` hands back a string with no error, `pdf` hands back `null` html with no error
*and* applies the print style *and* forces the preview view mode, that the preview mode is committed
to the DOM **before** the signal is sent on diagram-free content (the regression above — verified to
fail when the fix is reverted), that a diagram-free export still succeeds, and that a failed
hand-back is retried with the reason rather than an empty document. `preview-copy.test.ts` continues to cover
`buildExportHtml` (diagram-free passthrough, substitution, non-mutation of the live root) and
`waitForPreviewSettled` (immediate resolution, the timeout, and resolving once a deferred PNG lands).

**What is not covered, and why.** The end-to-end round trip — invisible window build, IPC hand-back,
file write, process exit code — needs a real WebView and a real process exit, which the Rust unit
harness and the jsdom-based frontend suite cannot provide. For the PDF path this gap is wider than for
HTML, because the part that actually produces the bytes is host code behind an FFI callback:

- The **Windows** backend is verified by hand end to end (2026-09-20, WebView2 on Windows 11): a
  14 KB demo exports to a 17-page `%PDF-1.4` with no window shown; a missing path exits `1` naming
  the file; no paths exits `1`; a mixed batch exports the good file and still exits `1`;
  `--export-html` is unchanged. Note that WebView2 is being asked to print a window built
  `visible(false)` — it works, but that is the behaviour most likely to differ between host versions.

  That hand-run found a real defect the unit tests could not: an unreadable input produced a blank
  PDF and exited `0`. `build_window_with_file_ex` deliberately tolerates an unreadable path (an empty
  window beats no window when a file is deleted between the OS event and the launch) — correct
  interactively, wrong for an export, which must fail. `export.rs` now refuses up front via
  `ensure_readable`, before any window is built, for both formats.
- The **Linux** and **macOS** backends run on every CI desktop leg through the CLI export check
  (`examples/export_demo.rs`, ITST-LTTCE-XPT-00010, since 2026-09-26): the real binary exports
  `docs/demo/demo.md`, and the check asserts exit codes, the `%PDF-` magic and — since 2026-09-27 —
  the page size of the default (A4) and a `--paper a3` export, plus the refusal of an unknown paper.
  The page-size assertion is what exposes a snapshot instead of a page, or a host default paper; a
  page-count assertion (at least 2 pages for the demo) exposes a print clipped to one window-high
  page, which has the right paper size and would otherwise pass. Neither can see a blank page: that
  needs a look at the PDF the CI uploads.
- Before a PDF is printed, `export.rs` deletes any file already at the output path, so a host that
  reports success without writing can never be credited with an earlier run's PDF.
- On 2026-09-27 the paper change was also run by hand: **Windows** (WebView2) and **Linux** (WebKitGTK
  2.52 on Ubuntu 24.04 under WSL) each exported A4, A3 and Letter at the exact size with 2 cm margins,
  and exited `1` with no file for `--paper a5` and a bare `--paper`. The **macOS** print-operation
  backend was type-checked and linted on Windows (a stand-in C compiler satisfies one dependency's
  build script; `cargo check` never links) — its runtime evidence is the CI export check alone.
- The **Android/iOS** default refusal is by construction, not by test.

---

## Feature: Command-Line Usage

<!--ARCH-LTTCE-CLU-00001-->

Covers REQ-LTTCE-CLU-00001 … 00003. One check, at the very start of `run()` (`lib.rs`,
`exit_on_help_or_unknown_option`), before `tauri::Builder` exists — so a wrong command line costs no
window, no WebView process and no log file:

```
run()
  └─ platform::reads_command_line_options()       false on Android/iOS → return
  └─ cli_args::check_options_in(args_os, lossy)    → Run | Help | Unknown(opt)
        Run  → continue: Tauri starts, editor or headless export as before
        else → platform::attach_parent_console()   (no-op except Windows release)
               cli_args::respond_to_options(check, stdout, stderr) → 0 | 2
               std::process::exit
```

**One classification of the command line.** `platform/cli_args.rs` owns what the command line means.
Its private `classify` sorts each argument after the program name into *option* (starts with `-`, or a
help option), *value* (the argument after an option that takes one — `VALUED_OPTIONS` or a macOS
`-NS…`/`-Apple…` override — unless it starts with `-` itself) or *path*. Every scan reads that one result:
`check_options_in` (options), `file_paths_in` (paths), `paper_size_in` (the value after `--paper`) and
`export_format_in` (options). Before review cycle 1 the option check and the path scan had separate
skip-the-value rules, and `--color --paper a3 notes.md` passed the check and then opened `a3` as a file.

**One list of options.** The check and the usage text are built from the parser's constants
(`ExportFormat::ALL`, `VALUED_OPTIONS`, `PAPER_FLAG`, `PaperSize::ALL`, `HELP_OPTIONS`): a new export format
or paper is known to the check and listed in the help without a second edit. A new *kind* of option still
needs its line in `usage_text`, and the unit tests name every user option, so a missing line fails. The
decision (`check_options_in`) and the output (`respond_to_options`, one `write_all` per message to any
`io::Write`) are pure and unit-tested; `lib.rs` only supplies the real arguments, streams and `exit`.

**Platform variants** are `Platform` trait methods with defaults, so no consumer code branches on the OS:

- `reads_command_line_options` — default `false`, the mobile stubs' answer: Android and iOS processes
  carry the runtime's arguments, not the user's. Windows, Linux and macOS return `true`.
- `attach_parent_console` (REQ-LTTCE-CLU-00003) — default no-op, right for every platform that inherits
  its terminal, including a Windows debug build. `impls/windows.rs` overrides it for the windowed
  (`/SUBSYSTEM:WINDOWS`) release build: when stdout or stderr has no handle it calls
  `AttachConsole(ATTACH_PARENT_PROCESS)`, then
  puts back with `SetStdHandle` every handle that was valid before, so a redirected stream keeps its
  file or pipe. Rust's `std::io` looks the standard handle up on each write, so the attach takes effect
  for the writes that follow. It needs only the `Win32_System_Console` feature of the `windows` crate
  already in the manifest.

<!--ARCH-LTTCE-CLU-00002-->
**ARCH-LTTCE-CLU-00002** — covers REQ-LTTCE-CLU-00004. `lattice` on the command line, per package; the program
itself is not involved.

| Package | How | Where |
| --- | --- | --- |
| Linux `.deb` | the binary is `/usr/bin/lattice` | Tauri's deb bundler |
| Windows installer (NSIS, per user) | `$INSTDIR` on the user's `PATH` (`HKCU\Environment`) | `src-tauri/windows/hooks.nsh`, `user-path.ps1` |
| Microsoft Store (MSIX) | app execution alias `lattice.exe` (`uap5:AppExecutionAlias`) | `packaging/msix/Package.appxmanifest` |

- **Windows-only configuration**: `src-tauri/tauri.windows.conf.json`, which Tauri merges into
  `tauri.conf.json` on Windows only, names the hooks (`bundle.windows.nsis.installerHooks`) and adds
  `user-path.ps1` to the resources, so it is installed next to `lattice.exe`. Linux and macOS packages do not
  carry it; the MSIX package (Legattice's `msix`, settings `msix` in `foss/notices-config.json`) does not either.
- **Hooks**: `NSIS_HOOK_POSTINSTALL` runs `user-path.ps1 -Add $INSTDIR`, `NSIS_HOOK_PREUNINSTALL` runs
  `-Remove $INSTDIR` while the script is still there — through `$SYSDIR\WindowsPowerShell\v1.0\powershell.exe`
  by full path, Windows PowerShell 5.1, which every Windows 10/11 has. A non-zero exit is written to the
  installer's log and does not fail it.
- **Why PowerShell, not NSIS**: Tauri's NSIS has 1024-character strings; a `PATH` read into one is cut, and
  writing it back would destroy the rest. `user-path.ps1` reads and writes the value whole and raw
  (`DoNotExpandEnvironmentNames`), keeps its type (`REG_EXPAND_SZ` stays expandable), compares entries after
  expanding variables and trimming quotes, blanks and a trailing `\`, without regard to case — so
  `%LOCALAPPDATA%\lattice` and the same folder spelled out are one entry — adds nothing that is there already,
  removes every spelling of its folder and nothing else, and deletes a `Path` value it emptied (there was none
  before the install). After a change it broadcasts `WM_SETTINGCHANGE` ("Environment"), so terminals started
  from Explorer afterwards see it; one already open does not.
- **Store alias**: Windows places `lattice.exe` in `%LOCALAPPDATA%\Microsoft\WindowsApps`, which is on every
  user's `PATH`; the user can switch it off under App execution aliases.

Tests: `src-tauri/windows/user-path.test.mjs` (Windows only; Windows PowerShell 5.1, on a registry key of its
own); CI step 394 on both Windows legs (STST); CI step 395 on both Linux legs (STST: the leg's `.deb` installed
with `apt-get`, a login shell with an empty environment finds `/usr/bin/lattice` and `lattice --help` exits 0,
removing the package takes it off again); the MSIX manifest is validated by `makeappx` on every Windows build
that packs it.

---

## Feature: File Watching and External Reload

<!--ARCH-LTTCE-FWT-00001-->

### Overview

Covers Chapter FWT of the requirements. A filesystem notification has to survive three gates before it is
allowed to replace the open document. The gates are deliberately layered: each one alone closes the common
case, and each one alone is insufficient.

```
notify event ──▶ [1] Rust: content hash ≠ tracked hash?   ──no──▶ dropped, never emitted
                          │yes
                          ▼
                 [2] App: same file, not dirty, still not dirty
                     after the read, text ≠ what the editor holds?  ──no──▶ ignored
                          │yes
                          ▼
                 [3] Editor: docEpoch bumped?              ──no──▶ document untouched
                          │yes
                          ▼
                 document replaced, caret kept, undo history reset
```

### Gate 1 — Rust, `watch_file` + `file_state::disk_matches_tracked_hash`

`FileTrackerState` already stores the SHA-512 of the physical bytes for every file Lattice has read or
written; `read_text_file` and `do_writefile` both keep it current. The watcher callback re-hashes the file
and compares. Equal ⇒ the notification is the echo of our own write and is not emitted at all.

The callback outlives the `watch_file` command that installed it, so it holds a `FileTrackerState::share()`
handle (an `Arc` clone of the registry) rather than borrowing `tauri::State`. Every uncertain answer —
untracked path, unreadable file, lock timeout — fails **open**, i.e. the event is emitted: the filter may
lose an echo, never a real edit.

### Gate 2 — Frontend, the `file-changed` listener in `App.tsx`

Registered **once**, for the window's lifetime. Everything variable (`m_isDirty`, `m_currentFilePath`) is
read through a ref at fire time. The previous design re-registered the listener on each dirty transition,
which was the defect's direct cause: `listen()` resolves asynchronously, so the *old* callback — created
while the document was clean — was frequently still the live one when the event arrived.

The dirty check is repeated **after** the `read_text_file` await, and the result is compared against the
editor's current text before anything is applied.

### Gate 3 — `Editor`, the `docEpoch` prop

`App` owns a monotonic counter bumped by `applyLoadedDocument`, the single funnel for "this text came from
disk" — it covers all four loads (launch with a file, open, session restore, external reload), not just
the external one. The editor rebuilds its `EditorState` when — and only when — that counter changes. The
trigger used to be a comparison between the `initialDoc` prop and the live document, which made every
stale render of that prop capable of destroying the session. Note that the counter deliberately does not
say *why* the text was loaded: deciding whether a notification deserves a load is gates 1 and 2, and gate
3 refuses to act on anything that is not an explicit request.

Rebuilding resets the dirty baseline and places the caret by comparing `currentFilePath` against the path
the current document was loaded from: same file ⇒ keep the offset (clamped to the new length), different
file ⇒ offset 0. A path change arriving *without* an epoch bump is a Save As — the same document under a
new name — and updates the recorded path without moving the caret.

### Verification

`file_state_integration_tests.rs` covers the hash filter against real files (own write, own read, external
edit, untracked path, deleted file, shared handle). `App.file-watch.test.tsx` covers the listener gates
including the two races — dirty *after* registration and dirty *during* the read.
`Editor.external-load.test.tsx` covers the epoch gate, the undo history, and the caret rules (same file,
different file, rename, clamping).

---

## Feature: Daily Note

<!--ARCH-LTTCE-DLN-00001-->

### Overview

Covers Chapter DLN of the requirements. One Tauri command, `open_daily_note`, makes sure today's note exists
and returns its path; the frontend then opens that path through the ordinary `loadDocument` path, so a
daily note is in every respect an ordinary file (file watching, conflict copies, line endings, MRU). The
split follows the project rule — **all naming, title and file logic in Rust, a thin `invoke` plus UI in the
frontend** — with one documented exception for the Settings input filter.

```
menu entry ─┐
            ├─▶ App.handleOpenDailyNote ──invoke──▶ open_daily_note(path, prefix, cwTitle)
🗒 button ──┘        (IMPL-LTTCE-DLN-00005)          │  prefix: DailyNotePrefix — validated while the
                                                     │  IPC arguments are deserialized
                                                     ▼
                                      create_or_open_daily_note(dir, prefix, cwTitle, today)
                                        create_dir_all(dir)
                                        open(<prefix>-YYYY-MM-DD-ddd.md, create_new)
                                          ├─ created        → write title line → path
                                          └─ AlreadyExists  → is a file? → path (untouched)
                                                     │
            App.loadDocument(path) ◀─────────────────┘
```

### Rust — `daily_note.rs`

- **`DailyNotePrefix`** is a newtype whose only constructors validate (0–3 ASCII letters or digits;
  `Default` = `DLN`). It deserializes through the same check (`#[serde(try_from = "String")]`), so the rule
  is enforced at every entry point without being repeated: in `settings.json` the lenient loader
  (ARCH-LTTCE-SET-00001) drops just that field back to its default; in an `open_daily_note` or
  `save_settings` call from the WebView, Tauri refuses the arguments before the command body runs. Because
  the prefix becomes part of a file name, this is also what keeps `/`, `\` and `..` away from `Path::join`.
- **Name and title are pure functions of a `NaiveDate`** (`daily_note_base_name`, `daily_note_title`) and
  are tested against fixed dates. The weekday comes from chrono's `%a`, which is never localised. The
  calendar week is chrono's `iso_week()`, and the title uses *its* `year()` — the ISO week-numbering
  year — not the calendar year (see the rationale under REQ-LTTCE-DLN-00004).
- **Create-or-open is one atomic call.** `OpenOptions::create_new` maps to `O_CREAT | O_EXCL` /
  `CREATE_NEW`: the existence test and the creation cannot be separated by another writer, so a second
  window pressing the button at the same moment gets `AlreadyExists` and opens the note instead of
  truncating it. Only the caller that created the file writes the title. A *directory* bearing the note's
  name is reported as an error rather than "opened".
- **The title is written without a line ending.** File line endings in Lattice are decided in one place:
  `file_state` keeps whatever endings a file has and gives a file without any the platform's native ones on
  its first save. A single unterminated line leaves that decision there — no `\n` hard-coded here and no
  platform branch.
- **Only `open_daily_note` reads the clock** (`chrono::Local`, i.e. the user's local date).

`open_daily_note` replaces the former `file_state::create_daily_note_file` (empty `YYYYMMDD-ddd.md`, with a
`-1`, `-2`, … suffix loop for unreadable files). That command had no other caller and was removed; notes
created by it are left on disk untouched.

### Settings — `settings.rs`

`Settings` gains `daily_note_prefix: DailyNotePrefix` and `use_calendar_week_title: bool`, both
`#[serde(default)]`. Absent keys therefore mean `DLN` / OFF, while an explicit `""` survives as "no prefix".
No settings-specific code was needed for validation — the field's type carries it.

**Where the folder comes from** (REQ-LTTCE-DLN-00008, -00009; IMPL-LTTCE-DLN-00006). The frontend never
resolves the Daily Notes Path itself; it receives it resolved from `load_settings`:

```
load_settings_internal(settings_path, home)                 save_settings_internal(settings_path, s, home)
  get_vault_root(settings_path, home) ─▶ notes root           get_vault_root(...) ─▶ notes root
    <home>/.lattice/settings.json → <home>/lattice-notes        condense_daily_notes_path:
    <vault>/.lattice/settings.json → <vault>                       starts with notes root → "{notesRoot}…"
  expand_daily_notes_path:                                       else stored as entered
    "" → <notes root>/daily
    "{notesRoot}" replaced by the notes root
```

`<home>` is the base path of `calc_base_path_internal` — the user's home folder on desktop, the app's data
folder on mobile (Chapter VLT). The notes root of the home vault is a sub-folder so that daily notes never
land loose in the home folder itself. The token keeps a vault relocatable: copied or moved, its stored path
still points inside it. `condense` matches the notes root as a string prefix, so a sibling such as
`<vault>2/x` is stored as `{notesRoot}2/x`; it expands back to the same path, so nothing observable changes
until the vault is moved.

### Frontend Glue

| Layer    | File                          | Responsibility                                                                                     |
| -------- | ----------------------------- | -------------------------------------------------------------------------------------------------- |
| Command  | `src/App.tsx`                 | `handleOpenDailyNote`: one handler for the menu entry and the toolbar button; passes the loaded settings to `open_daily_note`, then `loadDocument(path)`; alerts on failure, and — instead of doing nothing — when no Daily Notes Path is known yet (REQ-LTTCE-DLN-00007). |
| Settings | `src/components/Settings.tsx` | "Daily Notes" section: path, prefix input, calendar-week-title toggle; persisted with the whole settings object. |
| Contract | `src/lib/daily-note.ts`       | Icon, prefix default/length, the keystroke filter, and the defensive read-back of a loaded prefix.  |

**The one piece of the rule that is not in Rust.** The prefix input must decide on every keystroke,
synchronously, what the field shows; it cannot await an IPC round trip. `sanitizeDailyNotePrefixInput`
therefore mirrors the character class and the length (a documented pairing, like `lib/tab-size.ts`). It is
not the gate: a value it let through by mistake would still be refused by `DailyNotePrefix` in Rust.

### Verification

`daily_note_tests.rs` covers the prefix rule, the name, the title (mid-year, two-digit weeks, week 1
starting in December, week 53 in January) and create-or-open against real folders (new note, reopened note,
user content byte for byte, empty existing note, other days, folder/file in the way, eight concurrent
callers). `settings_tests.rs` covers defaults, the kept empty prefix, the lenient fallback and the
write-side refusal. `tests/wiring.rs` sends real IPC requests to `open_daily_note` through
`tauri::test::get_ipc_response` — camelCase argument names, the refusal of an invalid prefix *for that
reason*, and a create → edit → reopen cycle — and round-trips both settings through the command shims.
On the frontend, `lib/daily-note.test.ts` covers the filter, `Settings.test.tsx` the two controls, and
`App.coverage.test.tsx` both entry points, the button's position and icon, the arguments sent and the error
path.

---

## Feature: Vault Selection

<!--ARCH-LTTCE-VLT-00001-->
**ARCH-LTTCE-VLT-00001** — covers REQ-LTTCE-VLT-00001.

Every window resolves its vault once, at launch, in `checkLaunch` (`src/App.tsx`) through
`enforceVaultPath`, which asks the backend's `find_vault_settings_file` (`vault_path.rs`): walk up from the
document to the nearest `.lattice`, else the home vault. The resolved `settings.json` path is React state;
setting it loads the settings (`loadSettings`), which is what every settings-dependent command reads.

```text
backend: build_window_with_file_ex ── injects __LATTICE_INIT_DATA__ { path, content } into EVERY window
                                      (path = "" when there is no document)
frontend checkLaunch:
  payload with a path  → load the document  → enforceVaultPath(path)  ─┐
  no path (or none)    → session file after a WebView reload, if any,  ├─▶ find_vault_settings_file
                         else enforceVaultPath("")  ("no document")    ─┘          │
                                                                   settings.json path → loadSettings
```

**The trap this closes.** The backend injects the payload into every window, so on desktop the "no payload"
branch was unreachable, and the payload branch resolved a vault only for a non-empty path. A window opened
without a document therefore never resolved one: no settings, an empty Daily Notes Path, a 🗒 button that
did nothing until a document or Settings resolved a vault as a side effect. The branch test is on the path,
not on the payload's presence. App tests use the real payload shape (`path: ""`), since the payload-free
shape the older tests used never occurs on desktop.

<!--ARCH-LTTCE-VLT-00002-->
**ARCH-LTTCE-VLT-00002** — covers REQ-LTTCE-VLT-00002, REQ-LTTCE-VLT-00003.

The last vault is decided in the backend, at the one place every vault lookup passes through, so the
frontend needs no change:

```text
find_vault_settings_file(doc) / initialize_vault_settings(doc)        (lib.rs, thin shims)
   │  memory = last_vault_memory(app): the state file — None for a headless export
   ▼
find_vault_and_settle / initialize_vault_and_settle                    (no AppHandle: unit-tested)
   │  vault_path walk-up → found  (nearest vault, or for doc = "" the working directory's, else home)
   ▼
settle_vault → last_vault::choose_vault(doc, found, home_vault_settings(home), state_file)
   • found made absolute (the working directory's vault arrives as ".lattice/settings.json")
   • doc == "" and found is home  → recall(state_file) if it is still a vault, else home (logged)
   • chosen is not home           → remember(state_file, chosen)   (write only when it changed)
   "is home" = same file (canonicalised), not byte equality: drive-letter case, "..", "\\?\"
```

| Part | File | Role |
| ---- | ---- | ---- |
| Rule | `src-tauri/src/last_vault.rs` | `recall` / `remember` / `choose_vault` — pure path logic, UTST in a `TempDir` |
| Where | `lib.rs` `last_vault_state_file` | `app_local_data_dir()/last-vault.json`: `%LOCALAPPDATA%\<id>` (Windows), `~/Library/Application Support/<id>` (macOS), `$XDG_DATA_HOME/<id>` (Linux), the app's private data (Android, iOS) |
| Home | `vault_path::home_vault_settings` | the single definition of "the home vault", shared with `fallback_vault` |

**Decisions.** *Local, not roaming*: the remembered value is an absolute path, valid on one machine only, so
it does not belong in a roaming profile (`app_config_dir` is `%APPDATA%` on Windows). *Validated on read*:
`recall` accepts only an absolute, existing `…/.lattice/settings.json`, because Settings later writes to that
path. *Atomic write*: temporary file + rename, the temporary name unique per write (process id + a
counter — all windows share one process), so two windows or a crash never leave half a file. *Headless
export* takes no part (`memory_location`): a scripted conversion is not the user working in a vault. *Never
fatal*: without a state-file location the lookup's own result stands. *Mobile*: the code runs, but a
document there mostly arrives as an opaque `content://` URI with no vault above it, so nothing is remembered
yet — true vault support on mobile is separate work.

**E2E isolation.** `e2e::isolated_home()` — `LATTICE_E2E_HOME`, honoured only by `--features e2e_test`
builds and compiled away otherwise — replaces the home folder and the state-file folder, so the harness's
launches without a document never touch the developer's real home vault or last-vault file. The WebView's own
profile (localStorage: Open Recent) is isolated separately, by `WEBVIEW2_USER_DATA_FOLDER` (ARCH-LTTCE-RCT-00001).

## Feature: Editor Window Geometry

<!--ARCH-LTTCE-WIN-00001-->
**ARCH-LTTCE-WIN-00001** — covers REQ-LTTCE-WIN-00001. Every desktop editor window is built by
`configure_desktop_window` (`src-tauri/src/lib.rs`): inner size from the one constant `EDITOR_WINDOW_SIZE`
(850 × 600 logical pixels), position from `calculate_cascade_coordinates`, so successive windows step
diagonally. Tauri applies the size in logical pixels; the OS adds its frame and applies display scaling.
The Settings window has its own size (600 × 400) and is not an editor window.

<!--ARCH-LTTCE-WIN-00002-->
**ARCH-LTTCE-WIN-00002** — covers REQ-LTTCE-WIN-00002. The dropdown of `Menu` (`src/components/Menu.tsx`)
is sized by CSS alone: `width` `MENU_WIDTH` (`75vw`, three quarters of the WebView's width, which is the
window's content area) and `min-width` `MENU_MIN_WIDTH_PX` (250 px), with `box-sizing: border-box`. No
resize listener: the browser recomputes `vw` when the window changes size, also while the menu is open. The
dropdown stays anchored at the right edge of the Menu button.

<!--ARCH-LTTCE-WIN-00003-->
**ARCH-LTTCE-WIN-00003** — covers REQ-LTTCE-WIN-00003. The start view of a window.

| Part | Where | What it does |
| --- | --- | --- |
| Stored values | `src-tauri/src/settings.rs` (IMPL-LTTCE-WIN-00003) | `startViewWithFile` / `startViewWithoutFile`, of the enum `ViewMode` (`edit`, `preview`, `dual`, `dual-swap`, `dual-top`, `dual-bottom`); defaults Preview / Edit. An unknown string is not a `ViewMode`: on load it costs only its own setting (REQ-LTTCE-SET-00001), on save the whole write is refused. |
| The six modes | `src/lib/view-mode.ts` (IMPL-LTTCE-WIN-00004) | The values (also `data-view-mode`), the labels, `toViewMode` (anything else → a fallback) and `startViewMode(settings, openedWithFile)`. One list for the toolbar dropdown and Settings; paired with the Rust enum by a test on each side. |
| The dropdowns | `src/components/Settings.tsx` (IMPL-LTTCE-WIN-00005) | Section "Start View", two `ViewModeSelect`s; a choice is saved at once. |
| Applying it | `src/App.tsx` (IMPL-LTTCE-WIN-00006) | `startViewPendingRef` |

**Applying it once.** Settings belong to a vault, and the vault is only known once the launch has resolved the
document, so the start view cannot be decided at mount. `checkLaunch` records how the window opened —
`startViewPendingRef` = true (a document, also one restored after a WebView reload) or false (none) — *before*
it resolves the vault. Resolving it changes the vault path, which loads the settings; `loadSettings` then
applies `startViewMode(settings, openedWithFile)` and clears the ref. A failed load applies the defaults, and
so does a launch that resolves no vault at all. Because the ref is cleared, a later load — another vault's
document, the Settings window closing — does not change the view. A choice in the toolbar dropdown clears the
ref too, so a view the user picks before the settings arrive stays. An export window never sets the ref and
keeps the view the export sets (ARCH-LTTCE-XPT-00001). The Settings window itself runs the same code; its view
is never shown.

Tests: `settings_tests.rs` (defaults, every mode round-trips, an invalid value costs only itself, refused on
save, written and read back); `src/lib/view-mode.test.ts`; `Settings.test.tsx` ("Start View"); `App.test.tsx`
("App — start view": both settings and defaults, unreadable and invalid settings, applied once, the user's
choice wins, export untouched); STST `examples/e2e_harness.rs` scenario `start_view` (a document with default
settings opens in Preview, one with `dual-top` in Dual-top, no document with `dual` in Dual).

## Feature: Recent Files

<!--ARCH-LTTCE-RCT-00001-->
**ARCH-LTTCE-RCT-00001** — covers REQ-LTTCE-RCT-00001, -00002 and -00003. The list lives in the frontend, in
`localStorage` under `MRU_STORAGE_KEY` (`lattice-mru-list`), at most `MRU_MAX` (20) entries (`App.tsx`):
`addToMRU` after a successful load or save, `removeFromMRU`, both through `updateMRU` (trim and persist in
one place). The menu entry calls `openRecent(path)`, which first asks the backend command
`recent_file_state` (`src-tauri/src/recent_files.rs`, IMPL-LTTCE-RCT-00001) — one `std::fs::metadata` call:

| `std::fs::metadata(path)` | State | Frontend |
|---|---|---|
| a file | `file` | `loadDocument` |
| a folder, or `NotFound` | `notFound` | `confirm` naming the path: OK → `removeFromMRU`; never opened |
| any other error | `unavailable` | `loadDocument`, entry kept |

The decision uses the error *kind*, never the OS message text (localised). If the command itself fails, the
frontend opens as before. `NotFound` is never treated as proof: an unplugged stick, an unmounted volume
(`/Volumes/X`, `/media/<user>/X`, where the root `/` still exists) and a Windows path beyond `MAX_PATH` report
it too, so the user decides. A first design dropped such entries automatically when the path's drive or root
existed; review cycle 1 showed that wrong on macOS and Linux, and it cost an offline network share two timeouts.

Each entry's label is the full path (`App.tsx` passes it unchanged); `Menu` renders a sub-item label as it is,
with `overflow-wrap: anywhere`, so a path wider than the menu (ARCH-LTTCE-WIN-00002) wraps instead of being cut.

**Test isolation of the WebView profile.** The app under test has the installed app's identifier, so WebView2
used the developer's own profile (`%LOCALAPPDATA%\<identifier>\EBWebView`) — every full test run added the
daily-note fixture paths to their real Open Recent. Every launcher of the app under test (`e2e_harness`,
`export_demo`, `app_screenshot`) now sets `WEBVIEW2_USER_DATA_FOLDER` (`e2e::WEBVIEW2_USER_DATA_ENV`) to a
folder of its own; WebView2 honours it over the folder Tauri passes. Ignored off Windows.

## Feature: Third-Party Licence Compliance (FOSS line)

```text
 every CI run                            every desktop build leg            tag vX.Y.Z
┌───────────────────────────────────┐   ┌──────────────────────────────┐   ┌──────────────────────────────┐
│ job foss-compliance (ubuntu)       │   │ 350 tauri build: bundle      │   │ publish-release-site         │
│  cargo fetch --locked, npm ci      │   │   .resources = LICENSE +     │   │  needs release-gate          │
│  138 notices --check (drift)──FAIL │   │   THIRD-PARTY-NOTICES.md     │   │  903.1 release files (965)   │
│   (Legattice, checked out at 101)  │   │ 355 MSIX: same resource map  │   │   into staging/ → attested,  │
│  140 gate                   ──FAIL │   │                              │   │                              │
│                                    │   │                              │   │        SHA256SUMS, release   │
│  144 vitest scripts/foss + release │   │ 390 assert-bundled.sh: unpack│   │  905 release page links them │
│  145 audit (on tags)      ──FAIL   │   │   every package, cmp files   │   └──────────────────────────────┘
└───────────────────────────────────┘   │ 392 AppImage SBOM → release- │
                                        │   gate 965 (release-files)   │
                                        │ (100/101: built WITHOUT      │
                                        │  scripts/foss + foss; 389    │
                                        │  adds scripts/foss for 390)  │
                                        └──────────────────────────────┘
```

<!--ARCH-LTTCE-FOS-00004-->
**ARCH-LTTCE-FOS-00004** — covers REQ-LTTCE-FOS-00004. The gate is Legattice's `gate` command (Legattice
LGT-REQ-19, BL-12 step 2), called directly by path, like every Legattice command: `npm run foss:check`
(`node ../legattice/src/scan/cli.mjs gate --product .`) locally, `foss-compliance` step 140 on CI with its
checkout of Legattice. Lattice keeps no wrapper around Legattice's command line (BL-12, 2026-12-11). It fails on a component or AppImage package outside
the policy, on a notice addition that cannot be applied (on a `v*` tag, `--block`, also on one for a version no
longer shipped), and on a package list newer than the notices, each reported apart in the job summary. The gate
reads the **shipped** graph from `foss/notices.json`, which Legattice's `notices` command
writes beside the notices (ARCH-LTTCE-FOS-00002) — every component with its licence already evaluated
against `foss/policy.json`:

- Rust: `cargo metadata --locked --filter-platform <triple>` for each target that
  `foss/notices-config.json` lists (the 8 published ones). From the app crate, normal edges into
  non-proc-macro crates are *linked*; build-dependencies, proc-macros and everything below them are
  *build-time*; dev-dependencies are not followed. Packages without a `source` are Lattice's own code.
- npm: the production closure of `package.json` `dependencies`, resolved over `package-lock.json` the way
  Node resolves; it matches npm's own production flags exactly.
- `foss/extra-components.json`: what no package manager reports (Rust standard library, the AppImage
  runtime parts).

Lattice keeps no copy of that inventory code: it was moved to Legattice, which serves every product the same
way, and Lattice calls it by path (`npm run foss:notices`, i.e. `node ../legattice/src/scan/cli.mjs notices
--product .`; on CI its checkout `legattice-tool`) — it neither installs nor imports it. Since BL-12 step 1 that includes the policy for the Debian packages of the
AppImage (ARCH-LTTCE-FOS-00006): Lattice lists them for Legattice (settings `systemPackages`), and keeps no
copy of the policy or SPDX code. Legattice evaluates each component's SPDX expression (`OR`, `AND`, `WITH`,
parentheses, legacy `/`) against `foss/policy.json`: *allowed*, *obligation* (MPL-2.0 — and a file carrying
MPL Exhibit B fails, it may not be combined with AGPL code), *denied* (third-party GPL/AGPL would remove the
commercial option), anything else *review* = fail unless excepted with an expiry date. For `A OR B` the
best category wins, then a licence whose text the package ships, then the policy's preference order.
Clarifications name one component version and the SHA-256 of the file that proves the licence.

The job `foss-compliance` (`.github/workflows/foss-compliance.yml`) runs on every CI run — as `foss-compliance`
in parallel with the build legs when `use_legattice` is false, as `foss-compliance-release` after `foss-scan`
when it is true — `buildAndTest.yml` calls it as a reusable workflow; `release-gate` needs it (and `publish-release-site` needs `release-gate`), so a
violation blocks the release without delaying the builds. It checks Legattice out at call time (step 101,
action `checkout-legattice`: `blessia-blessini/legattice`, `v1`, no credentials) and runs `notices --check` **before** the gate
(step 138), since the gate reads `foss/notices.json` and would otherwise judge an old inventory. Locally,
the full `build-test` run executes the gate over the committed `foss/notices.json` (skipped on CI, where
the job does it once, and skipped with a note without a Legattice clone beside Lattice); the notices check
needs cargo and the npm packages as well and runs on CI only. The job also runs the unit tests of
`scripts/foss/` and `scripts/release/` (step 144) — the latter for the copy check of `escapeInline`, which needs the
Legattice checkout only this job has.

*Pull requests.* The same file also triggers on every pull request into `dev`, Dependabot's included: the
Dependabot security update of KaTeX (PR #39) was merged without any check and left the notices stale on
`dev`. It also triggers on every **push** to `dev`: pull requests are for outside contributors, and the
maintainer's own work reaches `dev` by direct pushes, which the pull-request trigger never sees. That run cannot
stop the push — it reports right after it, as a red check on the commit. It writes no SBOMs: a build writes
them after its legs, in `release-gate` (step 965, below). On a pull request the job only reads — its token has `contents: read`,
and `npm ci --ignore-scripts` keeps a new dependency version's own scripts from running. Gate, notices
check, unit tests and audit run even when an earlier one failed, so one run reports them all; only the gate
waits for up-to-date notices. A failing
Legattice `gate` or `notices --check` writes to the GitHub job summary itself (only when
`GITHUB_STEP_SUMMARY` is set): the failing components, or the stale files with the commands to regenerate
them. The fix stays a commit by a person: committing on Dependabot's branch from CI would need a write
token on dependency-update runs and would author commits in the maintainer's name.

*Build tooling stays out of the product, and CI proves it.* Every build leg checks out the repository
**without** `scripts/foss/` and `foss/` (sparse checkout, step 100 — their blobs are not even fetched), and
step 101 fails the leg if either folder is present. So the app is built and its whole test suite passes
without them; the only FOSS output the product carries is the committed `THIRD-PARTY-NOTICES.md`, a
resource. Step 389 adds `scripts/foss/` back to the same checkout after build and tests, for step 390.

*Why not cargo-deny / cargo-about*: one policy for both ecosystems in one file, the exact per-target
graph, and nothing new to install. The SPDX evaluator and the npm resolution are owned by Legattice and
unit-tested there. The deep scan of the actual sources (ORT, ScanCode) is Legattice's scan, in CI only
(ARCH-LTTCE-FOS-00008).

<!--ARCH-LTTCE-FOS-00002-->
**ARCH-LTTCE-FOS-00002** — covers REQ-LTTCE-FOS-00002.

```text
foss/notices-config.json   product, licence, intro, targets, inputs (Legattice docs/notices.md)
foss/appimage-packages.json  the AppImage's Ubuntu packages, settings "systemPackages" (ARCH-LTTCE-FOS-00006)
   └─ node <legattice>/src/scan/cli.mjs notices --product <lattice> [--check]
        ├─► THIRD-PARTY-NOTICES.md   the notices users read
        └─► foss/notices.json        the same, as data: components, evaluations, text keys, texts
             ├─ Legattice gate           (ARCH-LTTCE-FOS-00004)
             ├─ Legattice sbom, release-files (ARCH-LTTCE-FOS-00002)
             ├─ Legattice audit          (ARCH-LTTCE-FOS-00007)
             ├─ Legattice appimage       (ARCH-LTTCE-FOS-00006)
        └─► src/lib/export-notices.generated.txt  Legattice, settings "embedded" (ARCH-LTTCE-FOS-00005)
```

Legattice renders the notices (a pure function: no clock, no paths, sorted, LF), the union over all targets.
Per component it picks the text: per-copy licences (MIT, BSD, ISC, Zlib, Unicode) carry the holder inside
the text, so the component's **own** licence file is used; a package shipping none gets the SPDX standard
text and a copyright line from its metadata, marked as such. Standard licences (Apache-2.0, MPL-2.0, CC0,
Unlicense, BSL) appear once; Apache `NOTICE` files are reproduced verbatim. A component used under a
copyleft licence gets a link to the source of that exact version (the registry archive, or `sourceArchive`
in `foss/extra-components.json`). A "Licences by type" table opens the file: the type of each licence comes
from `types` in `foss/policy.json`, which must classify every admitted licence; copyleft licences come
first and their components are named. Every distinct text is printed once, keyed by its content hash, so
adding a component does not renumber the others.

The generated files are **committed**: Tauri refuses to build when a listed resource is missing, a
dependency bump shows up as a reviewable diff, and `notices --check` (CI) fails with the regeneration
commands when one is stale. Legattice's `release-files` (and its `sbom`, for a local run) writes one CycloneDX 1.6 document per target from
`foss/notices.json` (Legattice's docs/notices.md, 6): a licence a ledger decision added is in it as the concluded
expression (declared AND added), the declared one and the topics as properties. Its serial number is derived
from the content, so it is reproducible too. Every build — not only a release — has Legattice's `release-files`
(Legattice's docs/notices.md, 6.1) put them, the AppImage SBOMs of step 392 included (`--include`), into
**one archive** `lattice_<version>_sbom.zip` beside a copy of the committed `THIRD-PARTY-NOTICES.md`: job
`release-gate`, steps 963–966, after its verdict (962), artifact `RELEASE-FILES`. So a branch build already
shows that the release files can be made. A release attaches both (step 903.1, which fails when the archive's
version — `package.json`'s — does not match the tag), listed as one row on the release page (905). Legattice
writes the archive with a fixed date, so the same commit gives the same bytes.

<!--ARCH-LTTCE-FOS-00001-->
**ARCH-LTTCE-FOS-00001** — covers REQ-LTTCE-FOS-00001. `tauri.conf.json` → `bundle.resources` maps
`../LICENSE` and `../THIRD-PARTY-NOTICES.md` to the root of the resource folder (a map, not a list: a list
would place `../` sources under `_up_/`). The Store package is made by Legattice's `msix` command
from the settings `msix` in `foss/notices-config.json`; they put the same files next to the exe — Tauri's
resource folder on Windows — and `scripts/foss/msix-settings.test.mjs` fails when an entry of the map is
missing there, so the Store package cannot ship a different set (Legattice also always adds the notices). Step 390
of every desktop build leg runs `scripts/foss/assert-bundled.sh` on the packages users download: NSIS by a
silent install into a temporary folder, MSIX by unzipping, deb by `dpkg-deb -x`, AppImage by
`--appimage-extract`, dmg by a read-only `hdiutil attach`; both files must be byte-identical to the
repository's.

<!--ARCH-LTTCE-FOS-00003-->
**ARCH-LTTCE-FOS-00003** — covers REQ-LTTCE-FOS-00003.

```text
Settings footer "Open-source licences"  → services/Licences.ts → invoke('open_licences_window')
licences.rs  open_licences_window: resource_dir()/THIRD-PARTY-NOTICES.md (error if absent)
   └─ lib.rs open_document_window(path, read_only = true)   (open_new_window = same, read_only = false)
        └─ Direct Push payload { content, hash, path, readOnly: true }
App.tsx   m_readOnlyPath = path  →  <Editor readOnly={current path == m_readOnlyPath}>
Editor    readOnlyExtensions: EditorState.readOnly + changeFilter(() => false); paste swallowed
file_state.rs write_text_file → licences::refuse_write_into_resources(path, resource_dir)
```

Read-only is tied to the **path**, not the window: opening another file there gives an editable document
again. The change filter, not a check at each call site, stops the editor's own programmatic edits (TOC,
table padding, tabify, task toggles). The backend guard is independent of the frontend: it canonicalises
the nearest existing ancestor of the target, so `..` spellings and not-yet-existing sub-folders cannot
escape it.

<!--ARCH-LTTCE-FOS-00005-->
**ARCH-LTTCE-FOS-00005** — covers REQ-LTTCE-FOS-00005.

```text
foss/notices-config.json "embedded"   lockKey per copied package (node_modules/katex, node_modules/github-markdown-css),
                                      header/footer lines, forbidden "*/" and "</style"
   └─ Legattice notices: match by name + locked version, texts of notices.json
        └─ src/lib/export-notices.generated.txt
             └─ export-document.ts  ?raw import → cssNoticeComment → first item of the export's <style>
```

The notice text is produced by Legattice's `notices` run (Legattice LGT-REQ-20, BL-12 step 3; its
docs/notices.md 2.5), from the same data as `THIRD-PARTY-NOTICES.md` — same copyright lines, same licence
texts — and `notices --check` holds all three to the committed copies, so a KaTeX bump that leaves the
export notice stale fails the `foss-compliance` job like any other drift. Lattice keeps only the list and
the frame (first and last lines) in its settings. Matching
by the version `package-lock.json` installs at the listed key, not by name alone, picks the copy the export
really imports when two versions are installed. The generated file sits in `src/lib/`, not in `foss/`: build legs check
out without the FOSS tooling (step 100), and the export needs only the text.

It is placed as a `/*! … */` comment so a minifier keeps it; Legattice refuses the strings the settings
forbid (`*/`, `</style`), `cssNoticeComment` refuses a `*/` too, and `joinStylesheets` keeps refusing
`</style`. A unit test parses the imports
of `export-document.ts` and fails when it copies material from a package not listed in
"embedded" of `foss/notices-config.json`, so a new embedded sheet cannot ship without its notice. The CLI export check
(`export_demo.rs` `check_notices`) asserts the notices on the file the real binary writes, on every
desktop CI leg.

<!--ARCH-LTTCE-FOS-00006-->
**ARCH-LTTCE-FOS-00006** — covers REQ-LTTCE-FOS-00006. The check of a built AppImage is Legattice's `appimage`
command (its docs/notices.md, 8; moved there by BL-12 on 2026-12-11, with the SBOM it writes): Lattice supplies
the data — `foss/appimage-packages.json`, the bundler parts in `foss/extra-components.json` — and calls it in
step 391 on each Linux leg, from a checkout of Legattice (391a). The function names below are Legattice's.

```text
 Linux leg (linux-desktop, linux-arm-desktop)                         every CI run (foss-compliance)
 340 scripts/appimage-exclude.sh                                     gate: foss/appimage-packages.json
     remove the TIFF loader (rebuild loader cache), empty typelibs      evaluated as 'shared-library';
 341 scripts/appimage-stage-licences.sh                                 (Legattice, settings systemPackages);
     copyright files of the owners of loader, GIO-module and schema     extra-components (runtime, AppRun) as
     folders; /usr/share/common-licenses → <stage>/tauri.conf.json      'separate-program'
 350 tauri build --config <stage>/tauri.conf.json                     notices: section "Linux AppImage
                                                                        system libraries" + written offer
     → linuxdeploy-plugin-gtk copies loaders, modules, schemas + libs; Tauri adds <stage>
 391 --appimage-extract → Legattice appimage --appimage <file> --unpacked <dir>
     runtime (ELF before the squashfs) → type2-runtime commit = the reviewed one?
     usr/share/doc/*/copyright  → reviewed? sha256 unchanged? policy? common-licenses texts it names carried?
     every other file           → Lattice's own ("own") / generated (globs) / bundler part (extra-components)?
                                  else dpkg -S (usr/lib: by name in lib dirs; else exact path; this
                                  arch only; follow file links) → owner has a copyright folder?
     dpkg-query versions        → lattice-<label>-appimage.cdx.json (pkg:deb purls, Legattice's SBOM writer)
 392 upload FOSS-APPIMAGE-<platform>  → release-gate 964/965 (release-files) → 903.1 release assets
```

*The reviewed list.* `foss/appimage-packages.json` holds, per Ubuntu package, the SPDX licence of the
library it ships — read from the paragraph of its Debian copyright file that covers the library, which often
differs from `Files: *` (util-linux, elfutils, colord, libidn2, keyutils say GPL for the tarball, LGPL for
the library; the `note` field says so) — and the SHA-256 of that copyright file. The hash replaces a
version pin: package versions move with every runner image update, the licence statement rarely does, and
when it does the gate reopens the review. x64 and arm64 carry identical copyright files; `platforms`
records the one x64-only package (libatomic1).

*Policy scope.* `foss/policy.json` → `sharedLibrary` admits the LGPL family and MPL-1.1 (obligation), and
`GPL-3.0-or-later WITH GCC-exception-3.1` as a whole leaf, **only** for components of linkage
`shared-library`. A crate is linked into the executable and an npm
package into the bundle, where the LGPL would require a relinkable form of Lattice's own build — so for
them the LGPL stays *review*; Legattice's tests hold that line. D-Bus (GPL-2.0-or-later OR AFL-2.1) has no single
option that fits both outbound licences and passes by a dated exception with version `*`, which
Legattice's policy validation admits for ecosystem `debian` only. Since BL-12 step 1 Legattice applies this policy to the
list (settings `systemPackages` in `foss/notices-config.json`) and writes the section with the written offer;
Legattice's gate and its AppImage check read its result per package from `foss/notices.json`.

*Owner resolution.* linuxdeploy copies libraries by name and dereferences symlinks, so a file such as
`libgobject-2.0.so` in the AppImage corresponds to a symlink the -dev package owns. `resolveOwners` follows
each system path to its real file (`followFileLinks`: file links only — dpkg records some files under
`/lib`, itself a link to `/usr/lib` on merged-/usr systems) and credits that file's owner.

*Why remove the TIFF loader instead of excepting libjbig*: linuxdeploy-plugin-gtk copies the build
machine's whole loader folder and offers no exclusion; Lattice never decodes TIFF through GTK (WebKit
decodes the images a document shows). Removing it on the throwaway CI runner takes libtiff, libjbig,
liblerc and libdeflate out of the AppImage. The script refuses to run outside CI without `--yes`, since it
changes the machine's GTK installation.

*Licence files linuxdeploy leaves behind.* linuxdeploy copies the copyright file of each library it deploys
as a dependency, but linuxdeploy-plugin-gtk copies the gdk-pixbuf loader and GIO module folders whole, and
packages that own only modules there (librsvg2-common, glib-networking, dconf-gsettings-backend) arrive
without one — the gate's first CI run found exactly these. And 81 of the 111 copyright files of v0.3.37 give
the LGPL, GPL or MPL text only as a pointer to `/usr/share/common-licenses`, which no AppImage carried.
`appimage-stage-licences.sh` copies, from the runner, the copyright file of every owner of those module
folders (`dpkg -S`) and the whole common-licenses folder (264 KB, links dereferenced), and writes a Tauri
config mapping both into the AppImage (`bundle.linux.appimage.files`, absolute paths); the Linux legs pass it
with `--config` in their matrix `args`, so local builds are unaffected. linuxdeploy skips a file that already
exists, so the overlap (`libgdk-pixbuf-2.0-0`) is harmless and identical. The gate checks the outcome, not the
script: every owner has its folder, and every `/usr/share/common-licenses/<name>` a carried copyright file
names exists in the AppImage (`referencedLicenceTexts`).

*Every file, not every library.* The first form of the gate looked only at `usr/lib/**/*.so*`; review
cycle 1 asked for the whole AppImage, and walking it found three more kinds of third-party content:
- **Data files** — GSettings schemas (gsettings-desktop-schemas, libgtk-3-common, one DTD from
  libglib2.0-dev) and 41 GObject-introspection typelibs from 17 `gir1.2-*` packages, all without copyright
  files. The schemas stay (GTK reads them) and their owners' copyright files are staged. The typelibs serve
  language bindings Lattice, a Rust program, never uses; `appimage-exclude.sh` empties their folder on the
  runner (the plugin copies it unconditionally, so the folder itself must stay).
- **Bundler parts** — `AppRun.wrapped` is AppImageKit's AppRun (MIT), downloaded by Tauri;
  `apprun-hooks/linuxdeploy-plugin-gtk.sh` comes from the GTK plugin (MIT). Both are listed in
  `foss/extra-components.json` with the paths they occupy (`appImage.files`).
- **The runtime** — the ELF program in front of the squashfs, from AppImage/type2-runtime (MIT), statically
  linked with libfuse (LGPL-2.1-only), squashfuse, musl, zstd, zlib and mimalloc. The runtime prints a licence
  list of its own, but it omits mimalloc, so the gate pins the type2-runtime **commit** the runtime names
  (`readRuntimeCommit`), whose build recipe (`src/runtime/Makefile` `LIBS`,
  `scripts/common/install-dependencies.sh`) was reviewed — a new commit reopens the review, as a changed
  copyright file does. These parts carry linkage `separate-program`: programs of their own that Lattice
  does not link with, under their own policy section `separateProgram`. libfuse's LGPL is met there by the
  runtime's public source, from which it can be rebuilt with a modified libfuse.

Each file is sorted by `classifyShippedFile` into licence file, Lattice's own (`own` globs), written by
the build (`generated` globs: AppRun, module caches, compiled schemas), bundler part, or package file. A
package file is looked up by `resolveOwners`: under `usr/lib/` by name in the system's library directories
(linuxdeploy flattens them), elsewhere at its exact system path; owners of another architecture are dropped
(`parseDpkgSearch` with the Debian architecture), so a multiarch copy cannot vouch for a file.

<!--ARCH-LTTCE-FOS-00007-->
**ARCH-LTTCE-FOS-00007** — covers REQ-LTTCE-FOS-00007. Legattice's `audit [--block]` (its docs/notices.md, 7)
runs the two tools on the lock files of `foss/notices-config.json` and sorts their findings; step 145 of
`foss-compliance.yml` calls it, so it runs on every pull request into `dev`, every push to `dev` and in every build:

```text
 Legattice audit (no report given: it runs the tools)            shipped = foss/notices.json, all 8 targets
   npm audit --json --package-lock-only   ─┐                    ◄── foss/advisory-exceptions.json
   cargo audit --json --file <Cargo.lock> ─┴─► reports           │  (settings "advisoryExceptions")
   (10 minutes per tool; a tool that cannot run:                 │  blocking | excepted | development | informational
    its error line, and no report → "not audited")              └─► console, ::warning / ::error annotations, job summary
 exit: no --block → 0;  --block (tag v*) → 1 on a blocking finding or a missing report or a usage error
```

- **npm**: the whole lock file, development packages included. One finding per installed copy (`nodes`,
  version from `package-lock.json`) and advisory (the GHSA id from its URL). An entry whose `via` names only
  other packages is vulnerable through them and is reported there.
- **Rust**: `vulnerabilities.list` are vulnerabilities; `warnings` — unmaintained, unsound, yanked, notice —
  are *informational* and never block.
- **Shipped** is the licence inventory of `foss/notices.json`, built over the exact per-target graphs: a finding
  whose `ecosystem:name@version` is not in it (a dev-dependency, a crate of no published target) is
  *development* and never blocks. One definition of "shipped" for the notices, the SBOMs and the audit,
  instead of each tool's own idea of production — `cargo audit` has none.
- **Exceptions** name an advisory for one package, with a reason and an expiry date, like the licence
  policy's exceptions: a crate's by its RUSTSEC id or an alias (GHSA, CVE), an npm package's by its GHSA id
  only — npm audit reports no aliases, so validation refuses any other id there. No version: the advisory's
  own range decides, and a fixed version simply stops matching. An entry that excepts no shipped finding —
  fixed, or for a development package, where it changes nothing — is reported as unused.
- **Mode**: the step passes `--block` when `github.ref` starts with `refs/tags/v`, the condition of
  `publish-release-site`, which needs this job. Without it every would-block finding is a `::warning`
  annotation (visible on the pull request although the check stays green) and all findings go to the job
  summary.
- **cargo-audit** comes from its GitHub release binary, pinned by version and SHA-256 in Legattice, which
  installs it (`audit --install-tools`): no compile, no third-party action, no install lines in Lattice. A failed install is left to the audit, whose "not audited" warns on a pull
  request and blocks a release. The audit needs the network (advisory database, crates.io index), so it is
  not part of `build-test`; locally `npm run foss:audit` works with cargo-audit on `PATH`.

*Why cargo-audit, not cargo-deny*: cargo-deny's other checks (licences, sources) duplicate the gate; the
RustSec project's own reader is one binary. *Why npm audit*: it ships with Node; nothing new to install.

<!--ARCH-LTTCE-FOS-00008-->
**ARCH-LTTCE-FOS-00008** — covers REQ-LTTCE-FOS-00008. The deep scan runs outside Lattice, in Legattice
(ORT + ScanCode over the package sources, about 10–30 minutes); a person decides each finding in its
ledger. The decisions that add a licence to a component are exported by the scan as
`notice-additions.json` (format: Legattice `docs/notices.md`) and committed here as
`foss/notice-additions.json` — the same pattern as the other reviewed inputs of `foss/`, and Lattice's
own checks never wait for the slow scan. Applying them is part of Legattice's `notices` command
(ARCH-LTTCE-FOS-00002); Lattice reads the outcome from `foss/notices.json`.

```text
 Legattice scan + ledger ─► notice-additions.json ─► foss/notice-additions.json (committed, reviewed)
                                                         │
 Legattice notices ─► inventory ─► attach additions ◄────┘   per addition: component by ecosystem:name@version,
                              │                              each file by SHA-1 in the package, lines quoted
                              ├─► THIRD-PARTY-NOTICES.md: "Also in its code" per component, texts in "Licence texts"
                              └─► foss/notices.json: additions per component, problems, unused additions
                                     ├─► Legattice gate: problems fail; unused additions warn, fail with --block (v* tag)
                                     └─► export notices (Legattice, "embedded"): the additions its topics name
```

- **Trust, not re-scan**: Lattice does not re-run ScanCode. It checks that each file it quotes is byte for byte
  the one the decision was made on (SHA-1 from the scan: integrity against drift, not a defence against an
  adversary who can edit the repository) and that each added licence fits `foss/policy.json`; either failing
  fails Legattice's `gate` and `notices`. File paths must be relative, forward-slash, without `.`/`..` segments, drives or
  backslashes — one rule on every OS — and a file is read only if its real path (links resolved) stays inside
  the package. A topic named in "embedded" without an addition fails `notices` (Legattice), before the gate.
- **Quoting**: ranges of one file at most 10 lines apart are quoted as one span (a licence block reported in
  pieces), ranges further apart separately, so no stretch of unrelated code lands in the notices; a span over
  200 lines, a binary file (a NUL byte), a line over 400 characters (minified code, source maps) or a range
  past the end is listed as not quoted — the whole file, or `file:start-end` for the spans of a partly quoted
  one. Non-UTF-8 files are read as Windows-1252 with its own table for 0x80–0x9F (Node's
  decoder treats that label as Latin-1). Identical excerpts are printed once, like licence texts.
- **Texts**: each added licence links its standard text (Legattice's) where there is one; a licence
  with neither a standard text nor a quoted excerpt fails, naming the file to add. A licence counts once per
  component in "Licences by type", declared or added; each text names its licence ids and users once.
- **Versions**: an addition for a component version no longer shipped (a dependency update) is a warning —
  console, job summary and `::warning` annotation — so Dependabot pull requests keep passing, and a failure on a
  release: step 140 passes `--block` on `v*` tags, like the audit (ARCH-LTTCE-FOS-00007). The notices of that
  component are missing until a new scan renews the decision.
- **Exports**: "embedded" in `foss/notices-config.json` names per component the ledger topics that concern the copied material
  (`topics`) — KaTeX's fonts (OFL-1.1), not KaTeX's code — because which files an export copies is not
  something the scan knows.

<!--ARCH-LTTCE-FOS-00009-->
**ARCH-LTTCE-FOS-00009** — covers REQ-LTTCE-FOS-00009. **CI design of a build, its licence check and the
release gate**, all in `buildAndTest.yml`.

*Triggers.* `push` of tags `v*.*.*` and `workflow_dispatch`; no branch trigger (the `*build*` one and the
branch-name platform choice of the setup job are gone). The form has `platform`, `use_legattice` and
`force_deep_scan` (booleans, default false).

*Decision, once.* The setup job runs `scripts/release/release.mjs release-plan` (`release-plan.mjs`); every later job follows its
outputs:

- **`kind`**: `release` (a tag matching `^v[0-9]+\.[0-9]+\.[0-9]+$`), `candidate` (any other tag) or `build`
  (by hand on a branch). Only `release` publishes; tags also build the MSIX bundle.
- **`use_legattice`**: `true` for every tag, else the form's `use_legattice` (`USE_LEGATTICE` in the step's
  environment, empty on a push). A tag overriding a false or missing box writes the bold note into the job
  summary.
- **`deep`**: the form's `force_deep_scan` when `use_legattice` is true; ticked without it, `false` and a warning.
- **Stops (exit 2)**, before any other job starts: `use_legattice` true while `LEGATTICE_URL` is empty; or
  `LEGATTICE_URL` set to anything but `LEGATTICE_URL` in `release-plan.mjs` (case, trailing `/` or `.git`
  ignored), which must match the fixed `uses:` line of `foss-scan` — GitHub takes no expression there, so the
  variable can only confirm that one Legattice. GitHub itself fails every run at its start while that repository
  is deleted, renamed or private.

*Sequence.* The build and the scan run side by side; the gate waits for both.

```text
               ┌─► build-and-test (10 legs, committed notices) ─► package-msix-bundle (tags) ──────┐
               │                                                                                    │
               ├─► foss-compliance  (lightweight; use_legattice false) ────────────────────────────┤
 setup ────────┤                                                                                    ▼
 (kind,        └─► foss-scan: broker ─► 11 shards ─► merge ──► foss-compliance-release ──────► release-gate
  use_legattice,   (Legattice; use_legattice true;  (store      (the scan's notices,                │
  deep)             optimal, or deep when deep)      kept)       compared: changed?)                │
                                                                         │          release, not blocked
                                                                         │                          ▼
                                                                         │                 publish-release-site
                                                                         └─► notices-to-dev (scan succeeded,
                                                                             changed: pull request into dev,
                                                                             or into the built branch)
```

- **`build-and-test`** needs only `setup`: it always builds with the committed notices (no step 102 any
  more), so it never waits for the scan. Step 390 checks the installers against those committed files.
- **`foss-scan`** (`if: use_legattice`) calls `blessia-blessini/legattice/.github/workflows/scan.yml@v1` on
  `github.sha` with `shards: '11'` — GitHub runs 20 jobs at once for a public repository on the free plan; the shards start
  after the broker (~3 min), when the iOS leg is done and 9 of the 10 build legs still run: 9 + 11 = 20, so none
  waits for a slot (at 12, one did); broker and merge run before and after the shards. `block_at: low` for a
  `release` and a `candidate`, `none` for a build by hand: on a tag build its merge job fails while any topic is
  open, reopened or pending removal; on a branch build the topics are only listed. The release gate's fix text
  (`SCAN_FIX` in `release-plan.mjs`) then says where the topics are (the merge job's summary) and the ready drafts
  (the `ort-…-results` artifact), and points to the cheat sheet for the steps: sign in the ledger, push the ledger
  repository's `main`, re-run. `fresh: deep` (new Legattice input) makes the broker skip the
  store and say "asked for by this run". `permissions: contents: read, actions: read` (the store, `ort-store`).
  The merge job keeps the store before it lists the topics, so a release blocked on topics still leaves it.
  **Merge order for a new input or secret:** GitHub refuses to call a workflow with an input or secret it does
  not declare, so one added to Legattice's `scan.yml` must be in Legattice at `v1` (the tag moved to a commit that has it) before Lattice passes it (as
  with `fresh`, 2026-11-12, and the ledger secrets, 2026-12-06) — otherwise **every** run of `buildAndTest.yml`
  fails at its start, also one that does not use Legattice: the call is checked when the run starts, before
  `foss-scan`'s condition.
  **Private ledger** (2026-12-06): the ledger (`ledger/`) and `ort.yml` live in a private ledger repository of
  their own, no longer in Legattice. `foss-scan` passes `repository_config: ort.yml`, `ledger: ledger` and two
  secrets, `ledger_repository` and `ledger_key` (from Lattice's `LEGATTICE_LEDGER_REPOSITORY` and
  `LEGATTICE_LEDGER_KEY`): the repository's name, so no public file names it and the log masks it, and a
  read-only SSH deploy key (Legattice's `.github/actions/ledger` checks it out). Legattice's outputs leave out
  each decision's `rationale` and `decidedBy` (its `publicView`), so nothing the build publishes — the merge
  summary, `FOSS-TOPICS.md`, the drafts, `notice-additions.json` and the notices made from it — carries them;
  `foss/notice-additions.json` holds only outcome, licence and date. The notices name the ledger commit
  (`source.ledger`; older files: `source.legattice`, which then held the ledger). Undecided topics' drafts are
  completed from the ledger with Legattice's local one-step `drafts` command, where the ledger is.
- **`foss-compliance-release`** (`if: use_legattice`; needs `foss-scan` to succeed, so after a failed scan it
  is skipped and nothing is compared): `foss-compliance.yml` with `fresh_additions` first checks the committed
  notices against the committed additions and the shipped components (`notices --check`, step 135b — stale
  notices fail the job), then compares the scan's additions with the committed file (`compare-additions`, step
  135c, Legattice's command of that name) as output `changed`, puts them in place (135d), regenerates both notices files and uploads them
  (`release-notices`). The comparison is by content: `source` (which scan, which ledger commit) is
  ignored. The notices text itself is not diffed, because it names that ledger commit, which changes with every
  ledger push (seen 2026-11-12, run 43324816118). A difference does not fail the job.
- **`release-gate`** (new; `if: !cancelled()`; needs every job above) decides and writes into the job summary,
  one line per reason, each with what to correct (`release.mjs release-gate`, `gateReasons` in
  `release-plan.mjs`): a build leg or the MSIX bundle failed (see that job); the licence check failed —
  `foss-compliance`, or `foss-compliance-release` (licence policy, vulnerability audit, notices);
  `foss-scan` did not succeed — topics without a decision (decide them in the ledger, then "Re-run
  failed jobs") or a scan failure (see the scan's job); `changed` is true (merge the notices pull request; for a
  release, then a new tag). For a `release` any reason **fails** the job; for a `candidate` or `build` it only reports and
  succeeds. With any reason the summary ends with **"What to do now — cheat sheet"** (`gateCheatSheet`, from the
  runner's `GITHUB_RUN_ID`, `GITHUB_REPOSITORY`, `GITHUB_SHA`): the terminal, the folder and the exact commands —
  for topics to decide Legattice's one-step `drafts` command from the workspace folder, the ledger commit, `gh run
  rerun <run> --failed`; for changed notices `gh pr view foss-notices-<commit>`; for a failed job `gh run view
  <run> --log-failed`; for a failed licence check also where to look for stale notices: Legattice's error
  annotation at the top of the run's page lists the commands that make them again (the product's `regenerate`
  setting, `foss/notices-config.json`), after which a new build is needed — a re-run builds the same commit. Values it cannot verify are never guessed: then it is left out. Legattice's merge-job
  summary carries the same scan steps (its own cheat sheet, 2026-12-06).
- **`publish-release-site`** (`kind == 'release'`) needs `release-gate` to succeed, and attaches
  `FOSS-TOPICS.md` and `notice-additions.json` next to the notices and SBOMs.
- **`notices-to-dev`** (every kind; `use_legattice`, `changed == 'true'`; needs `foss-compliance-release`, so only
  after a successful scan — a failed scan opens no pull request, it only reports; not the publication) commits the
  scan's files that differ (Legattice's `notices-pull-request`, docs/notices.md 4.6) on branch
  `foss-notices-<short commit id>` and opens a pull request into `dev` for a tag, or
  into the branch that was built for a build by hand (a pull request into `dev` from another branch would carry
  that branch's other commits too). `GITHUB_TOKEN`, `contents`/`pull-requests: write`; needs the repository
  setting allowing Actions to create pull requests; without it the job fails and its summary gives the `gh`
  commands to allow it and to open the pull request by hand. A pull request of the same branch in any state, or an already
  pushed branch, is reused, so a re-run never opens a second one; a new commit gets its own. Merging is the
  maintainer's approval; for a release, a new tag then builds with the right notices and passes the gate.
- **Re-run after deciding topics**: "Re-run failed jobs" repeats the failed merge job of `foss-scan` (it reads
  the ledger from the ledger repository's `main` as it is then) and everything that depends on it —
  `foss-compliance-release`, `notices-to-dev`, `release-gate`, `publish-release-site`; the build legs are not
  rebuilt.
- **`@v1`, Legattice's major version** (since Legattice 1.0.0, 2026-12-11; before, `@main` as an accepted risk,
  decided 2026-10-29). Two places name it and change together: `scan.yml@v1` (job `foss-scan`; a `uses:` of a
  reusable workflow cannot take its ref from elsewhere) and the local action `.github/actions/checkout-legattice`,
  which every Legattice checkout uses — `foss-compliance.yml` (step 101), the Linux build legs (step 391a), the
  Windows legs (MSIX, step 389.1), `package-msix-bundle` (step 357.15), `release-gate` (step 963) and
  `notices-to-dev` (step 953). `v1` moves with every
  compatible Legattice release, so a fix reaches Lattice without a Lattice commit, but a breaking change needs
  a `v2` and a Lattice commit to take it. `scan.yml` checks its own code out at the called commit
  (`job.workflow_sha`), the ledger still from the ledger repository's `main` (decisions made between a stop and
  its re-run). The scan records the Legattice commit it used.

*Time.* The legs take 20–28 minutes. A deep scan takes about 30–35 minutes (broker 3.5, slowest shard about 25,
merge 3, measured on v0.3.56/57 with 16 shards; somewhat more with 12); an optimal one is estimated at 10–15
(not measured yet). The gate waits for the slower of the two.

## Feature: APT[^apt] Repository on the Release Site

<!--ARCH-LTTCE-APT-00001-->
**ARCH-LTTCE-APT-00001** — covers REQ-LTTCE-APT-00001. A static, signed APT repository in `apt/` of the
release site (`lattice-docs-releases`, served as `https://lattice-md.app/apt`), built by one bash script
from tools every Ubuntu runner has (`dpkg-deb`, `dpkg-scanpackages`, `apt-ftparchive`, `gpg`, `gpgv`):

```text
apt/lattice-md.gpg, .asc            public key (binary for apt, text for people)
apt/lattice-md-keyring.deb          keyring package under a fixed name: the user's one download
apt/pool/main/l/lattice/            lattice_<v>_amd64.deb, lattice_<v>_arm64.deb  (this release only)
apt/pool/main/l/lattice-md-keyring/ lattice-md-keyring_<version>_all.deb
apt/dists/stable/                   Release, Release.gpg, InRelease;  main/binary-{amd64,arm64}/Packages(.gz)
```

- **`scripts/apt/apt-repo.sh`** builds the whole tree in a hidden folder inside the target, verifies
  `InRelease` and `Release.gpg` with `gpgv` against the exported public key, and only then replaces `pool/`
  and `dists/`: a failure (wrong passphrase, missing package) leaves the published repository as it was.
  The pool holds only the packages given — apt needs only the newest; older ones stay on GitHub Releases.
- **Keyring package**: `/usr/share/keyrings/lattice-md.gpg` and the deb822 source entry
  `/etc/apt/sources.list.d/lattice-md.sources` (a conffile; `Signed-By` limits the key to this
  repository). Its version is the date of the newest signature of its keys, so renewing
  (`gpg --quick-set-expire`) makes a higher version, and the same key always builds the same bytes
  (`SOURCE_DATE_EPOCH`, fixed mtimes). The update is accepted because the key already trusted signs the
  index that lists its hash. The script refuses to publish changed package content without a higher version
  than the package already on the site, since apt would never install it.
- **Replacing the key, in one release**: `GPG_PRIVATE_KEY` holds both secret keys with the same passphrase,
  `GPG_SIGNING_KEY_ID` names the new key and the repository variable `GPG_PREVIOUS_KEY_ID` the old one. The
  script then signs the index with both and ships both in the keyring package, so a client with only the old
  key accepts the index (a signature from a key it does not know does not count against it) and receives the
  new key with `apt upgrade`. To retire the old key later: renew the new key, which raises the version,
  update `GPG_PRIVATE_KEY` and clear `GPG_PREVIOUS_KEY_ID`. For either step the new key's newest signature
  must be newer than every earlier one, so renew it first if it is older; otherwise the script stops the release.
  Until the old key is retired every client trusts it, new installs included. That suits a planned change. After
  a leak, the very next release must retire it: until users install that release, whoever holds the old key and
  can serve them a forged repository can still sign for them, and apt does not check revocation certificates.
- **`lattice-md`** is `Provides:` of the `lattice` package (`bundle.linux.deb.provides` in
  `tauri.conf.json`); Tauri names the package after `productName`, shared by every installer, so the
  package itself keeps that name.
- **CI**: step **393** of both Linux legs runs `scripts/apt/apt-repo-test.sh` on the leg's own `.deb`
  with a throwaway key — the real `apt-get`/`apt-cache`, without root, confined to private state
  directories and the source entry from the keyring package. Step **903.7** of `publish-release-site`
  (exact `vX.Y.Z` tags only) builds `release-site/apt/` from the release's two `.deb`s, before step 904,
  so a failure publishes nothing; step **905** puts `scripts/apt/install-with-apt.md` on the release page,
  before the download table, and commits `apt/` with it (`git add -A`, so removed packages go too).
  903.7 runs only while `GPG_SIGNING_ENABLED` is `'true'`; it signs with the key step 903.6b imports from
  `GPG_PRIVATE_KEY` / `GPG_PASSPHRASE`, chosen by `GPG_SIGNING_KEY_ID` — the key that signs
  `SHA256SUMS.txt`. The passphrase reaches gpg on a file descriptor, never on a command line.
- **Cost**: the site's history grows by ~16 MB per stable release (two `.deb`s), as it already does by the
  mirrored Windows installers.
- **Rejected**: the official Debian/Ubuntu archives (packaging every npm and Rust dependency, a sponsor:
  months); a Snap (a store account, a sandbox that restricts an editor's file access, another bundle to
  audit); linking `Filename:` to GitHub Releases (apt resolves it relative to the repository); the old
  `apt-key add` (it trusts the key for every repository).

## Architectural Decisions

### ADR-01: External Image Fetches Blocked by Default

**Context.** The preview pane renders Markdown via `ReactMarkdown`, which converts `![alt](url)` into an `<img src="url">`. When `url` is `http://` or `https://`, the WebView fetches the image automatically — leaking the user's IP address, User-Agent, and the fact that they are viewing a specific document to the third-party host. For a local-first editor that targets engineering and PKM workflows, this is a non-trivial privacy and supply-chain concern (a compromised
image host could also be used as a side-channel beacon).

**Decision.** Block external image fetches by default. The setting `blockExternalImages` (persisted in `settings.json`, defaults to `true`) controls the behaviour. When enabled, any `<img>` whose `src` starts with `http://` or `https://` is replaced in the preview by a visible *"🚫 External image blocked"* placeholder containing a click-through `<a href>` link to the same URL — the user can choose to follow the link in a real browser without the editor itself making the request.

**Alternatives considered.**
- *Tauri CSP `img-src` restriction* — enforced at WebView level, zero custom code.
  Rejected because CSP is static at build time and cannot be toggled per user
  preference. Reserved as a potential future hardening layer (defence in depth).
- *Proxy all external images through the Rust backend* — would allow caching and
  stripping of tracking parameters. Rejected for v1 as added complexity without
  clearly better privacy than simply refusing to fetch.

**Trade-offs.** README files and other documents that legitimately depend on external badges/screenshots will render with placeholders by default; the user must explicitly opt in to allow external fetches. This is the intended privacy-by-default posture.

**Scope.** Applies only to the preview pane. The editor (CodeMirror) renders the markdown source as text and never fetches images. Local relative-path images continue to work normally — they are loaded via the `read_file_base64` Tauri command, not via HTTP.

**Files involved.**
- `src-tauri/src/settings.rs` — `block_external_images` field, default `true`
- `src/components/Settings.tsx` — toggle UI
- `src/App.tsx` — `img` renderer in `previewComponents` enforces the gate

---

[^apt]: APT — Advanced Package Tool. The package manager of Debian and Ubuntu.

[^gfm]: GFM — GitHub Flavored Markdown. The Markdown dialect specified by GitHub, extending CommonMark
    with tables, task lists, strikethrough, and autolinks. <https://github.github.com/gfm/>

[^cm6]: CM6 — CodeMirror 6. The sixth major version of the CodeMirror browser-based code-editor library.
    <https://codemirror.net>

[^atx]: ATX heading style — headings prefixed with `#` characters (e.g. `## Heading`). Named after
    Aaron Swartz's *atx* plain-text formatting tool (2002).

[^svg]: SVG — Scalable Vector Graphics. An XML-based vector image format supported natively by browsers. It is a very common file extension.
