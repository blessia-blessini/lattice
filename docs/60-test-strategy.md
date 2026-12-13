# Automatic Testing Strategy

## Overview
For a Tauri application (React + Rust), a robust testing strategy relies on the "Test Pyramid":
1.  **Unit Tests (Frontend & Backend)**: Fast, isolated tests for individual functions and components.
2.  **Integration Tests**: Verifying that the frontend correctly calls backend commands.
3.  **End-to-End (E2E) Tests**: Testing the compiled application workflow.

## Recommended Tool Stack

### 1. Frontend: Vitest + React Testing Library
Since you are using Vite, **Vitest** is the natural choice. It is fast, compatible with Vite configuration, and shares the same API as Jest.

-   **Goal**: Test React components (`Editor`, `Settings`) and utility logic (e.g., Markdown image path resolution).
-   **Challenge**: Tauri APIs (`@tauri-apps/api`) do not work in a Node.js test environment.
-   **Solution**: Mock the Tauri API. We will create a `__mocks__` setup to simulate Tauri commands like `invoke` and `fs`.

### 2. Backend: Rust `cargo test`
Rust has a built-in test runner that is excellent. You should use it to test your commands and library logic.

-   **Goal**: Ensure file reading, hashing, and writing logic is safe.
-   **Command**: `cargo test` (runs unit tests in `src-tauri`).

### 3. End-to-End: Playwright (Desktop Web)
True Desktop E2E is complex to set up. For "scripting" and speed, we recommend **Mocked E2E**:
-   Run the web frontend in a browser (via Playwright).
-   Mock the Tauri Backend responses.
-   This allows you to test the UI flow (clicking buttons, typing text) without compiling the Rust app every time.

## Cross-Platform Validation (Android/iOS)
**Crucial Note**: The automated tests above run on your **Host Machine (Windows)**.
-   **Core Logic**: Verified on all platforms (React & Rust logic is largely shared).
-   **Platform Specifics**: Native file pickers, mobile touch events, and OS-specific behavior (e.g., Android Permissions) are **NOT** covered by Windows automation.

**Strategy for Mobile**:
Instead of expensive automated mobile farms, use **Manual Verification** on Simulators for the final mile:
1.  Run `tauri android dev` to launch the Emulator.
2.  Manually verify the "Settings" window (which has unique code for mobile).
3.  Trust the Unit Tests for the calculation/logic layers.
---

## Implemented Test Pipeline (`build-test.ps1` / `build-test.sh`)

The following is the actual pipeline as implemented, which supersedes the
"Action Plan" phases above.

### Step 1 — Backend Unit Tests
```
cargo llvm-cov --no-report --lib
```
Runs all inline `#[cfg(test)]` modules inside the Rust library (unit-test
layer). The `--no-report` flag collects raw coverage profile data without
generating any output yet, so it can be merged with the integration-test run
in the next step.

This step also covers the **CLI startup dispatch logic** via:
- `src/test_hooks.rs` — `WindowOpener` trait + `RecordingOpener` mock,
  compiled only under `cfg(test)`, invisible to all production callers.
- `src/cli_desktop_tests.rs` — four unit tests included via `#[path]` in
  `lib.rs`.  Pure logic tests (no Tauri runtime, no OS resources).

The inline `#[cfg(test)]` approach was chosen because:
- The tests are pure dispatch logic — no window creation needed.
- Inline tests share the library's private scope via `use super::*` /
  `crate::` — no public shim or feature flag required.
- `src/test_hooks.rs` is the "test-only interface": a trait file that the
  compiler strips from every production build.

### Step 1b — Integration Tests
```
cargo llvm-cov --no-report --test wiring
```
Runs `src-tauri/tests/wiring.rs` as a separate Cargo `[[test]]` binary.
This is a true integration test: it constructs a live `tauri::App<MockRuntime>`
AppHandle and calls the `load_settings` / `save_settings` Tauri command shims
end-to-end — the same code path the frontend invokes at runtime.

Each test suite runs **exactly once**. There is no duplication between steps
1 and 1b.

#### Why integration tests live in `tests/` and not inline
`tauri::test::MockRuntime` requires a Windows activation-context manifest for
Common Controls v6 (`TaskDialogIndirect` in `comctl32.dll` v6).
`build.rs` embeds that manifest into test binaries via
`cargo:rustc-link-arg-tests` — a Cargo directive that applies only to explicit
`[[test]]` targets, not to inline `#[cfg(test)]` modules compiled as part of
the `[lib]` target. Moving the wiring tests to `tests/wiring.rs` (a proper
Cargo integration-test target) is therefore not a style choice but a technical
requirement for MockRuntime to work on Windows without any new crate
dependency.

### Step 1c — E2E Desktop Harness

**Windows-only.** This step runs exclusively on the Windows CI runner. The
harness drives the instrumented GUI binary reliably under Windows, whereas the
headless paths on Linux (xvfb/WebKitGTK) and macOS (WKWebView XPC) were flaky.
`build-test.sh` gates the whole block on `uname -s` and skips it (with a log
line) on non-Windows hosts; coverage on those platforms simply excludes the
E2E profraw data.

Two sub-steps:

```
# 1c-build  (frontend assets must already be embedded via npm run build)
RUSTFLAGS="--cfg e2e_test" cargo llvm-cov build --bin lattice --no-report

# 1c-run  (xvfb-run wrapper on Linux CI)
cargo run --example e2e_harness
```

`examples/e2e_harness.rs` launches the pre-built instrumented binary once per
scenario, waits for the outcome signal, then triggers a clean exit by writing
`e2e_shutdown.txt`.  The app polls for this file every 500 ms and calls
`app_handle.exit(0)` — the portable equivalent of WM_QUIT / NSApp terminate /
GTK quit.  Each launch writes its own profraw file; all are merged into the
combined HTML report in step 4.

#### WebView cold-start warm-up
Before the timed scenarios, the harness does one throwaway launch (`warm_up`)
with a generous 30 s budget. On a fresh CI runner the *first* WebView2 launch is
slow — it creates the per-user WebView2 data folder and runs first-run
initialisation — which on GitHub Actions `windows-latest` exceeded the 15 s
per-scenario budget and failed `cli_no_args` while every later scenario passed.
Priming the runtime once lets each scenario keep its tight 15 s budget (so a
genuine hang still fails fast). The warm-up is non-fatal: if it never signals,
the scenarios still run and report the true result. Local runs are always warm
and were unaffected.

#### Why a pre-built binary instead of `npm run tauri dev`
The previous approach spawned a Vite dev server per run — slow (8 min timeout)
and fragile.  The new approach embeds frontend assets once, builds the binary
once, and launches it directly per scenario (< 5 s startup, no npm at runtime).

#### Scenarios

| Scenario | What is covered | Signal |
|---|---|---|
| `cli_no_args` | `cli_desktop_open_windows_on_startup` — zero-path branch | process alive 5 s |
| `cli_single_path` | startup with one file argument | process alive 5 s |
| `cli_multi_path` | startup with two file arguments | process alive 5 s |
| `conflict_detection` | conflict detection and resolution | `conflict_success.txt` |
| `daily_note_defaults` | 🗒 toolbar button clicked twice in the real WebView, default settings: `DLN-YYYY-MM-DD-ddd.md` created with exactly its title, shown in the window; the second click leaves content, mtime and folder unchanged (STST, Chapter DLN) | `e2e_daily_note_click_<n>_done.txt` |
| `daily_note_cw_no_prefix` | the same with an empty prefix and the calendar-week title (`YYYY-MM-DD-ddd.md`, `# Daily Note: YYYY CWWW ddd`) | `e2e_daily_note_click_<n>_done.txt` |
| `last_vault` | three launches sharing one isolated home: a document in vault `notes` is remembered; a launch **without** a document opens today's note in `notes/daily` at once; with that vault removed, the next one uses the home vault (STST, Chapter VLT) | `last-vault.json` + `e2e_daily_note_click_<n>_done.txt` |
| `copy_diagram` | a document with one Mermaid diagram opens in Preview; the driver reports where its "Copy Mermaid Code", "Copy SVG" and "Copy PNG image" buttons are, the harness clicks each with the **real mouse** (Windows' `user32` through PowerShell — a script's `click()` is no user gesture, and the WebView then refuses the copy), and after each click the **system clipboard** is read back through Windows PowerShell's built-in clipboard class (no new dependency): the Mermaid source, a standalone SVG, and an image of exactly the diagram's PNG size (STST, REQ-LTTCE-PRV-00004 / 00006 / 00007). It moves the mouse pointer, brings the app window to the front and overwrites the clipboard of the machine it runs on — so moving the mouse during a local run can make it miss a button. Timing: see "One clock" below | `e2e_copy_diagram_click_<n>_done.txt` + the clipboard |

**Isolated home.** Every harness launch sets `LATTICE_E2E_HOME` to a folder under
`src-tauri/target/e2e-home/`. E2E builds (`--features e2e_test`, and only those — `e2e::isolated_home`)
use it as the home folder and for the last-vault memory, so a launch without a document never reads or
writes the developer's real home vault or `last-vault.json`. The harness, the CLI export check and the
screenshot check also set `WEBVIEW2_USER_DATA_FOLDER` (`e2e::WEBVIEW2_USER_DATA_ENV`) to a `webview2` folder
of their own: the app under test shares the installed app's identifier, and until 2026-10-30 every run wrote its
fixture paths into the developer's real Open Recent list. Checked by comparing the real profile's files before
and after a run (unchanged), not by an automated test.

The daily-note scenarios need the app to *act*, not just start, so they have a frontend half:
`src/services/StaticRuntime/DailyNoteE2EDriver.ts`, reachable only through `StaticRuntime.dev.ts`
(release bundles use `StaticRuntime.prod.ts`). The harness talks to it through directories it
creates in the repo root — `e2e_daily_note/` before launch, `e2e_daily_note_click_<n>/` per
click — which the driver polls with the side-effect-free `is_dir` command; the driver answers with
a done file holding the click count and the window title. Each run uses its own fixture vault under
`src-tauri/target/e2e-daily-note/`, found by the vault walk-up before any real vault. The expected
file name and title come from `lattice_lib::daily_note`, whose exact formats the unit tests pin;
the scenario proves the wiring from button to disk. Like the whole harness, these run on Windows
only, so Linux and macOS evidence for Chapter DLN stays at UTST/ITST and Vitest.

**One clock.** The harness (`e2e_harness.rs`) and the drivers (`*E2EDriver.ts`) both wait for
each other, so the harness is the only clock that fails a scenario: every driver waits longer than
the harness can take. In `copy_diagram`, every Windows PowerShell call of the harness is limited to
`POWERSHELL_LIMIT` (90 s — a fresh process compiling the `user32` helper with `Add-Type` took more
than 30 s on a cold `windows-latest` runner), and between two click signals the harness makes up to
`HARNESS_CALLS_PER_CLICK` (3) of them: read the clipboard of the last click, clear it, click. The
driver's `signalTimeoutMs` (300 s) exceeds their product; until 2026-12-13 it was 30 s and lost to
that cold compile on CI. Both sides write down for themselves the file and folder paths on which they
wait for each other (signal folders, done and report files), and these limits — Rust and TypeScript
cannot import each other — so `src/services/StaticRuntime/E2EProtocol.test.ts` reads `e2e_harness.rs`
and checks that the paths are the same on both sides and that the pairing holds.

### App screenshot — `examples/app_screenshot.rs` (documentation, not a test)

Step 1e of `build-test.sh` / `build-test.ps1`, on every desktop leg. It starts the same release
binary the CLI export check below uses (the `.app` inside the `.dmg` on macOS), opens a copy of
`docs/demo/demo.md`, waits for the main window, gives the preview 10 s to render, captures **that
window only** to `screenshot-<platform>.png`, and kills the app. In CI the PNG is written next to the
exported demo documents (`LATTICE_EXPORT_OUT`), so step 375 uploads it in the same
`DEMO-EXPORT-<platform>` artifact and the release page shows one screenshot per desktop under
"Lattice on each desktop".

Capturing is per OS, one contract (`capture_main_window(pid, png)`) in
`examples/support/capture_{windows,macos,linux}.rs`: `PrintWindow(PW_RENDERFULLCONTENT)` cropped to
the DWM frame bounds on Windows — the window renders itself, so whatever covers it on the runner (the
runner console, the first-run privacy dialog — both seen in run 39152079347 with a screen copy) does
not end up in the picture; `CGWindowListCopyWindowInfo` + the system `screencapture -l` on macOS (needs the Screen
Recording permission); Xlib `XGetImage` of the root window under `xvfb-run` on Linux, the window found
by `_NET_WM_PID`. The crates are the ones already in the tree on each target (`windows`,
`core-graphics`/`core-foundation`, `x11-dl`), declared as dev-dependencies only.

It **never fails the build**: a screenshot documents, it does not verify. Any problem — no release
binary, no window within 60 s, a capture error, a single-colour image — becomes a `::warning::`
annotation, the file is removed, and the leg stays green. The locating and staging helpers are
shared with the export check through `examples/support/release_app.rs`.

### Paste-image check — `examples/paste_image_e2e.rs` (STST for REQ-LTTCE-IMP-00001 / 00002 and REQ-LTTCE-PRV-00007, Linux only)

Step 1f of `build-test.sh`, on the Linux legs. WebKitGTK hands the page an **empty** paste event when
the clipboard holds a picture, so on Linux a pasted picture only arrives through Lattice's own
clipboard read (`Platform::read_clipboard_png`). This check proves that path end to end, as a user
would, with **no test hook in the app** — it drives the same release binary as the export check — and
with it the diagram's "Copy PNG image" button, whose clipboard write WebKit allows only inside a real
user gesture:

1. stages `src-tauri/target/e2e-paste-image/` — a vault whose `.lattice/settings.json` opens documents
   in the Dual view, one document `paste.md` that starts with a Mermaid diagram, and an empty home;
2. puts a 37×23 picture on the CLIPBOARD selection, owned by the check's own process through GTK (the
   `gtk` crate is already a Linux dependency) on a thread that keeps GTK's main loop answering — the
   same thread later reads the clipboard back (`GtkClipboard`; GTK accepts one thread only);
3. launches the app with its own `HOME` / `XDG_*` folders, finds its window by `_NET_WM_PID`
   (`support/capture_linux.rs`, shared with the screenshot), clicks into the editor and presses
   **Ctrl+V**, then **Ctrl+S**, through the X server's XTest extension (`support/paste_linux.rs`;
   libXtst loaded at runtime through `x11-dl`) — real input events, not synthetic DOM events — and
   requires the saved document to end with one `![Image](paste_assets/img_<n>.png)` link to a PNG of
   exactly 37×23;
4. moves the pointer over the diagram and clicks its **"Copy PNG image"** button, and requires the
   clipboard to hold a picture of another size within 10 s — the app's, since the check held the only
   other one. The button's position is computed from the window's top-right corner and the copy-bar
   CSS (`App.css`); a miss leaves a screenshot of the window in the fixture;
5. pastes and saves again, and requires a second link to a PNG of exactly the copied picture's size.

A failure fails the build. A missing release binary is a skip locally and a failure when
`LATTICE_EXPORT_REQUIRED=1` (CI), as for the export check. Windows and macOS skip the step: their web
engines hand the picture to the page, and the Vitest tests cover that route
(`Editor.paste-image.test.tsx`, `paste-image.test.ts`). The check's own matching rule is unit-tested
(`cargo test --example paste_image_e2e`, run first).

### CLI export check — `examples/export_demo.rs` (ITST-LTTCE-XPT-00010)

Covers the headless export modes (`--export-html` / `--export-pdf`) end to end: the round trip
that produces a file — invisible window, IPC hand-back, host print, process exit code. Their pure
logic is unit-tested on both sides (`export.rs`, `cli_args.rs`, `platform/mod.rs`,
`print-style.test.ts`, `App.test.tsx` — see `src-tauri/src/export.trace-cov.md`); only running the
binary proves those parts are actually wired together.

Each PDF is also measured, not just parsed: its pages are rendered (the `hayro` crate, a
dev-dependency of the check only) and the printed margins must match the ones the build asked the
host for, within 3 pt. A wrong margin therefore fails the CI leg of the platform that printed it,
rather than waiting for someone to look at the published PDFs.

This is a **separate example, not an E2E harness scenario**, and the distinction is the point.
The harness drives a visible, long-lived GUI through signal files, which is why `build-test.sh`
gates it to Windows. An export is the opposite shape — it opens an invisible window, writes a file
and exits by itself — so there is nothing to drive headlessly and it runs on **every desktop leg
of the CI matrix**. That is what finally executes the Linux and macOS `print_to_pdf` backends,
which were previously compile-verified only.

| Scenario | Asserts |
|:---------|:--------|
| `export-html` | exit `0`; `demo.html` beside the input; contains the H1 text, `data-source-line` (the rendered preview, not raw source), `<table`, `class="katex"`, and one rasterised PNG per Mermaid block; is a whole document (`<!DOCTYPE html>`) carrying KaTeX's stylesheet and its fonts as `data:` URLs, with no relative `fonts/` URL (REQ-LTTCE-XPT-00013); the body in a themed `.markdown-body` article with github-markdown-css, the code-token palette and highlighted tokens, none still pending (REQ-LTTCE-XPT-00014); the `<style>` opens with the third-party notices comment, which names the copyright holders of KaTeX and github-markdown-css and carries the licence text (REQ-LTTCE-FOS-00005, `check_notices`) |
| `export-pdf (default paper)` | exit `0`; `demo.pdf` beside the input; starts with the `%PDF-` magic number, is not a stub, its page is A4 portrait (`/MediaBox`, ±1.5 pt), and it has at least 2 pages — the demo is paginated, not clipped to one page |
| `export-pdf --paper a3` | the same on a separate staged copy, with an A3 portrait page — a non-default paper, end to end |
| `export-pdf --paper letter (relative path)` | the same on its own staged copy, with a US Letter portrait page — and the file given by its bare name, relative to the directory the CLI runs in, as a user types it (Linux refused relative output paths until 2026-09-28) |
| `export-pdf --paper a5 (unknown)` | exit `1` and no PDF written (REQ-LTTCE-XPT-00011) |
| `missing-input` | an unreadable path exits `1` and writes no output file (the `ensure_readable` defect) |
| `usage: --help`, `-h`, `/?` | STST-LTTCE-CLU-00001: exit `0`; stdout = `usage_text()`; stderr empty; no window |
| `usage: unknown option --bogus` | STST-LTTCE-CLU-00001: exit `2`; stderr = error + `usage_text()`; stdout empty |

Run by `build-test.ps1` / `build-test.sh` as step **1d**, and by CI inside step 370.2. With
`--out <dir> --label <platform>` it also copies the passing documents out — the HTML and one PDF per
paper: `demo-<platform>.pdf` (A4), `demo-<platform>.a3.pdf`, `demo-<platform>.letter.pdf`. CI step 375
uploads them as `DEMO-EXPORT-<platform>` and step 905 publishes every platform's set on the release
page — the A4 PDF embedded, the other papers linked — so each desktop build's own rendering of
`demo.md` is visible side by side, on every paper.

Margins are not asserted by the check: they would need the text positions inside the page, which the
raw-byte scan cannot see without a PDF library. They are checked by rendering the published PDFs
(REQ-LTTCE-XPT-00012), and their values are unit-tested in `paper.rs`, their hand-over to the
frontend in `export.rs` and their `@page` rule in `print-style.test.ts`.

Two traps this check is built around, both found by running it:

- **A binary that does not recognise the flag never exits.** Before 2026-11-06 an unknown option was
  dropped silently, and the binary opened an ordinary editor window and waited for a human. Since
  REQ-LTTCE-CLU-00001 it exits `2` at once — but a binary older than that check still opens a window,
  and the check may be pointed at one (`LATTICE_EXPORT_BIN`), so it keeps killing and failing the run
  after a timeout rather than hanging the suite.
- **Only `npm run tauri build` produces a testable release binary.** A plain
  `cargo build --release` omits Tauri's `custom-protocol` feature, so the embedded assets are never
  served, no frontend JS runs, and every export times out with no other symptom.

#### `is_e2e_tst_build()` — compile-time constant
`src/e2e.rs` provides a `const fn` that returns `false` in every production
build (dead-code eliminated by the compiler) and `true` when compiled with
`RUSTFLAGS="--cfg e2e_test"`.  There is no runtime switch; a production binary
cannot be made to behave as an E2E build regardless of environment variables.

#### `LATTICE_E2E_TEST=1` — frontend E2E gate
The `conflict_detection` scenario requires the frontend to write `conflict_success.txt`
so the harness can detect that the full Rust→TS stack processed the external-edit event.
This only works if `setupTestModeListeners` is active in the embedded production assets.

`vite.config.ts` gates the `StaticRuntime` alias on two conditions:
```
npm run build                   → StaticRuntime.prod.ts  (no-op)
LATTICE_E2E_TEST=1 npm run build → StaticRuntime.dev.ts  (listeners active)
```
The build scripts (`build-test.ps1` / `build-test.sh`) set `LATTICE_E2E_TEST=1` around
the `npm run build` call for the E2E binary and clear it immediately after, so normal
production builds remain unaffected.

The compile-time constant `IS_E2E_TST_BUILD` (declared in `src/vite-env.d.ts`) mirrors
the Rust-side `is_e2e_tst_build()` and is available for guards in TypeScript code; the
bundler dead-code-eliminates any `if (IS_E2E_TST_BUILD)` blocks in non-E2E builds.

**End-to-end chain for `conflict_detection`:**
1. Harness writes initial `conflict_test.md`, launches the E2E binary with it as CLI arg.
2. App opens the file; `FileSystem.watchFile(path)` registers a Rust `notify` watcher.
3. Harness waits 6 s for WebView + React + watcher to initialise.
4. Harness overwrites `conflict_test.md` on disk (external edit).
5. Rust `notify` watcher fires → `app_handle.emit("file-changed", path)`.
6. `StaticRuntime.dev.ts::setupTestModeListeners` catches the event →
   `invoke("write_text_file", { path: "conflict_success.txt", … })`.
7. Harness polls for `conflict_success.txt` (up to 30 s) → PASS on detection.

#### Mobile placeholders
`examples/e2e_android.rs` and `examples/e2e_ios.rs` exit 0 (SKIPPED) with the
planned design documented in their module-level comments.  Android will use ADB
broadcast intents; iOS will use `xcrun simctl terminate`.

Step 1c is gated to the Windows runner (see above); the Linux `xvfb-run`
wrapper and macOS `.app`-bundle path in `build-test.sh` are retained for
reference but are not exercised in CI.

### Step 2b — Frontend Coverage
```
npm run test:coverage
```
Vitest runs all React/TypeScript tests (components, hooks, rehype plugins,
StaticRuntime mock) and produces a separate frontend coverage report.

### Step 2c — FOSS licence gate (local runs only)
```
node ../legattice/src/scan/cli.mjs gate --product .   # Legattice's gate: every shipped component of foss/notices.json vs foss/policy.json
```
REQ-LTTCE-FOS-00004. About a second: Legattice's `gate` command reads the committed `foss/notices.json`.
Skipped, with a note, when there is no Legattice clone beside Lattice (`../legattice`). Skipped when
`GITHUB_ACTIONS=true`: on CI the job `foss-compliance` runs it once instead of once per leg. Whether the
notices match the lock files (Legattice's `notices --check`, REQ-LTTCE-FOS-00002) is checked on CI only, in
that job (step 138): it runs Legattice, which the job checks out (step 101), about 45 s (`cargo metadata`
for 8 targets); it covers the export notices too (Legattice, settings "embedded"). The unit
tests of `scripts/foss/` (`*.test.mjs`) run with the frontend suite in step 2b locally; on CI the build legs
check out without `scripts/foss/` and `foss/` (proving the product does not depend on them, steps 100/101),
so the `foss-compliance` job runs those tests instead (step 144). The unit tests of `scripts/release/`
(`release-mentions.test.mjs`, CSTR-LTTCE-BLD-00002; `release-plan.test.mjs` and `release.test.mjs` for the
release plan and gate, REQ-LTTCE-FOS-00009) are checked out everywhere and run with the frontend suite, locally
and on every build leg; step 144 runs them once more with the Legattice checkout, so the copy check of
`escapeInline` (`release.test.mjs`) runs instead of being skipped. Stale notices are fixed with `npm run foss:notices`, with a
Legattice clone beside the Lattice clone (`../legattice`). The same job (`foss-compliance.yml`) runs on every pull request into
`dev`, Dependabot's included, and on every push to `dev`; on failure its job summary lists the failing
components or the stale files and the commands that regenerate them.

**On CI, step 145 of `foss-compliance`** (Legattice's `audit`, REQ-LTTCE-FOS-00007) runs `npm audit` and
`cargo audit` and sorts their findings against the shipped components: on a pull request, a push to `dev` and in a branch build it only reports (job
summary, `::warning` annotations); on a `v*` tag it fails on a vulnerable shipped component without an
exception in `foss/advisory-exceptions.json`, and so blocks the release. It needs the network and
cargo-audit, so `build-test` does not run it; `npm run foss:audit` does, with cargo-audit on `PATH`. Its
unit and CLI tests are Legattice's (`test/notices/audit.test.mjs`, `audit-tools.test.mjs`).

**On CI, step 390 of each desktop leg** (`scripts/foss/assert-bundled.sh`, REQ-LTTCE-FOS-00001) unpacks
every package users download — NSIS by a silent install into a temp folder, MSIX, deb, AppImage, dmg — and
requires `LICENSE` and `THIRD-PARTY-NOTICES.md` byte-identical to the repository's. It runs after the
tests, so the installed copy never meets the E2E harness. Step 389 first adds `scripts/foss/` to that
leg's sparse checkout.

**On CI, step 391 of both Linux legs** (Legattice's `appimage`, REQ-LTTCE-FOS-00006) unpacks the AppImage
just built and accounts for every file in it: Lattice's own, written by the build, a bundler part named in
`foss/extra-components.json`, or owned (runner's `dpkg -S`) by a package reviewed in
`foss/appimage-packages.json` whose copyright file — unchanged — and the licence texts it names are inside.
The runtime must be the reviewed type2-runtime commit. Its SBOM is uploaded by step 392. The check's logic is
unit-tested in Legattice (`test/notices/appimage.test.mjs`, dpkg replaced); Lattice's data it reads is tested
in `scripts/foss/foss-data.test.mjs`; only the runner's real dpkg and AppImage are left to this step.

### Step 3 — Linter
```
cargo clippy -- -D warnings
```
Treats every Clippy warning as a build error. Runs after tests so a linter
failure does not mask test failures.

### Step 4 — Combined Coverage Report
```
cargo llvm-cov report --html   # → HTML file in target/llvm-cov/html/
cargo llvm-cov report          # → text summary table printed to console
```
Both calls read the accumulated profraw data from steps 1, 1b, and 1c —
tests are **not re-run**.  The HTML file gives a browsable per-file breakdown;
the text table gives the instant per-crate summary visible in the build log.

### Pipeline summary

```
Step 1    cargo llvm-cov --no-report --lib                   → unit tests, data saved
Step 1b   cargo llvm-cov --no-report --test wiring           → integration tests, data merged
Step 1b2  cargo llvm-cov --no-report --test file_open_tests  → file-open tests, data merged
Step 1c   RUSTFLAGS="--cfg e2e_test"                         → build instrumented binary
          cargo llvm-cov build --bin lattice --no-report
          cargo run --example e2e_harness                    → E2E scenarios (Windows only), profraw merged
Step 1d   cargo run --example export_demo                    → CLI export check (every desktop leg)
Step 1e   cargo run --example app_screenshot                 → screenshot (documentation, never fails)
Step 1f   cargo run --example paste_image_e2e                → paste-image check (Linux only)
Step 2b   npm run test:coverage                              → frontend coverage (separate)
Step 2c   node ../legattice/src/scan/cli.mjs gate --product . → FOSS gate (local only)
Step 3    cargo clippy -- -D warnings                        → linter
Step 4    cargo llvm-cov report --html                       → combined HTML from 1+1b+1b2+1c
          cargo llvm-cov report                              → text summary to console
```
